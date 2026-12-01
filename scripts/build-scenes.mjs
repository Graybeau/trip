/**
 * 从 `src/data/routes/*.json` 提取首页首屏用的景点索引。
 *
 * 首页不直接 import 路线 JSON（单条 60—90KB，全部进首屏会拖慢加载），
 * 这里只挑出「带图景点」的必要字段，生成 `src/data/scenes.json`。
 * 标题 / 类别 / 说明 / 图片 / 所属日全部取自路线数据，不另外手写文案。
 * 改完路线 JSON 后执行 `npm run scenes`（dev / build 前也会自动跑）。
 */
import { createHash } from 'node:crypto'
import { access, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const routesDir = path.join(root, 'src/data/routes')
const outFile = path.join(root, 'src/data/scenes.json')
const marqueeOutFile = path.join(root, 'src/data/spot-marquee.json')
const spotsImgDir = path.join(root, 'public/assets/img/spots')
/** 每条路线最多展示几屏，避免首屏轮播过长 */
const MAX_PER_ROUTE = 5
const LOCALES = ['en', 'zh-TW']
/**
 * 首屏轮播顺序：A 线必须在 B 线之前。
 * 不能只按文件名排序——`cangdong-12d-b.json` 的字典序在 `cangdong-12d.json` 之前，
 * 会让反向线抢占首屏，并且先占掉图片，导致 A 线的画面被换掉。
 */
const ROUTE_ORDER = ['cangdong-12d', 'cangdong-12d-b', 'cuomei-2d', 'zangnan-6d', 'zhufeng-9d', 'himalaya-border-8d', 'himalaya-border-10d-b']
/**
 * 同一产品的 A/B 变体不重复贡献首屏风景。
 * 边境线 B 线 D1—D6 与 A 线逐字共用同一批实拍，纳入后只会让同一张湖 / 雪山照片出现两次，
 * 并可能挤掉 A 线原本的选景；首页产品卡也已合并为一张（卡内切 A/B）。
 * 藏东 B 线是反向走法、素材完全不同，因此仍在 ROUTE_ORDER 内参与选景。
 */
const SCENE_EXCLUDED_ROUTES = new Set(['himalaya-border-10d-b'])

const rankFile = name => {
  const index = ROUTE_ORDER.indexOf(name.replace(/\.json$/, ''))
  return index === -1 ? ROUTE_ORDER.length : index
}

// 只取主文件（cangdong-12d.json）；.en.json / .zh-TW.json 是同一条路线的其它语言版本
const allRouteFiles = (await readdir(routesDir))
  .filter(file => file.endsWith('.json') && !file.slice(0, -5).includes('.'))
  .sort((a, b) => rankFile(a) - rankFile(b) || a.localeCompare(b))
const files = allRouteFiles.filter(file => !SCENE_EXCLUDED_ROUTES.has(file.slice(0, -5)))

const readJson = async file => {
  try { return JSON.parse(await readFile(path.join(routesDir, file), 'utf8')) }
  catch { return null }
}

/** 按天把路线切成 N 段，每段挑一张图最大的景点。 */
function pickScenes(days) {
  const candidates = []
  days.forEach((day, dayIndex) => {
    ;(day.highlights ?? []).forEach((highlight, highlightIndex) => {
      if (highlight.kind !== 'sight' || !highlight.image?.src) return
      candidates.push({ day, dayIndex, highlight, highlightIndex, area: (highlight.image.width ?? 0) * (highlight.image.height ?? 0) })
    })
  })
  if (!candidates.length) return []

  const segments = Math.min(MAX_PER_ROUTE, days.length)
  const size = days.length / segments
  const buckets = []
  for (let index = 0; index < segments; index++) {
    const from = Math.floor(index * size)
    const to = Math.max(from + 1, Math.floor((index + 1) * size))
    const bucket = candidates
      .filter(item => item.dayIndex >= from && item.dayIndex < to)
      .sort((a, b) => b.area - a.area)
    if (bucket.length) buckets.push(bucket)
  }
  return buckets
}

/** 同一张图被前一条路线用掉时，换该段的次选，避免首屏出现重复画面。 */
const usedImages = new Set()
const scenes = []
for (const file of files) {
  const detail = await readJson(file)
  if (!detail?.days?.length) continue
  const localized = {}
  for (const locale of LOCALES) localized[locale] = await readJson(`${detail.info.slug}.${locale}.json`)

  for (const bucket of pickScenes(detail.days)) {
    const choice = bucket.find(item => !usedImages.has(item.highlight.image.src)) ?? bucket[0]
    usedImages.add(choice.highlight.image.src)
    const { image, title, category, description } = choice.highlight

    const i18n = {}
    for (const locale of LOCALES) {
      const translated = localized[locale]?.days?.[choice.dayIndex]?.highlights?.[choice.highlightIndex]
      if (!translated?.title) continue
      i18n[locale] = {
        title: translated.title,
        category: translated.category ?? category,
        description: translated.description ?? description,
      }
    }

    scenes.push({
      slug: detail.info.slug,
      dayId: choice.day.id,
      dayLabel: choice.day.label,
      title,
      category,
      description,
      image: {
        src: image.src,
        alt: image.alt,
        width: image.width,
        height: image.height,
        author: image.author,
        source: image.source,
        license: image.license,
        licenseUrl: image.licenseUrl,
        ...(image.position ? { position: image.position } : {}),
      },
      ...(Object.keys(i18n).length ? { i18n } : {}),
    })
  }
}

await writeFile(outFile, `${JSON.stringify(scenes, null, 2)}\n`, 'utf8')
console.log(`scenes.json：${scenes.length} 处景点（来自 ${files.length} 条路线）`)

/** 现有全部路线中的所有去重景点 + 本地封面缩略图，供首页胶囊墙渲染。 */
const resolveSpotThumb = async src => {
  const hash = createHash('sha1').update(src).digest('hex').slice(0, 10)
  const localFile = `${hash}.webp`
  try {
    await access(path.join(spotsImgDir, localFile))
    return `/assets/img/spots/${localFile}`
  } catch {
    return src
  }
}

const spotTitles = new Set()
const spotMarquee = []
for (const file of allRouteFiles) {
  const detail = await readJson(file)
  if (!detail?.days?.length) continue
  const localized = {}
  for (const locale of LOCALES) localized[locale] = await readJson(`${detail.info.slug}.${locale}.json`)

  for (const [dayIndex, day] of detail.days.entries()) {
    for (const [highlightIndex, highlight] of (day.highlights ?? []).entries()) {
      if ((highlight.kind !== 'sight' && highlight.kind !== 'activity') || !highlight.image?.src) continue
      if (spotTitles.has(highlight.title)) continue
      spotTitles.add(highlight.title)

      const i18n = {}
      for (const locale of LOCALES) {
        const translated = localized[locale]?.days?.[dayIndex]?.highlights?.[highlightIndex]
        if (!translated?.title) continue
        i18n[locale] = {
          title: translated.title,
          category: translated.category ?? highlight.category ?? '',
        }
      }

      spotMarquee.push({
        slug: detail.info.slug,
        dayId: day.id,
        dayLabel: day.label,
        title: highlight.title,
        category: highlight.category ?? '',
        thumb: await resolveSpotThumb(highlight.image.src),
        alt: highlight.image.alt,
        ...(Object.keys(i18n).length ? { i18n } : {}),
      })
    }
  }
}

await writeFile(marqueeOutFile, `${JSON.stringify(spotMarquee, null, 2)}\n`, 'utf8')
console.log(`spot-marquee.json：${spotMarquee.length} 处去重景点（覆盖 ${allRouteFiles.length} 条路线）`)
