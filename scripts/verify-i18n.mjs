/**
 * i18n 二期校验：内容 overlay 与简体中文源对齐 + 切换语言后内容真的切换。
 * 运行：npm run test:i18n
 *
 * 结构（错误即失败）：
 *   - 每个单元 × 每种语言都有 overlay 文件；overlay 路径必须存在于源、类型一致、数组长度一致；
 *   - overlay 只能出现可翻译字段（不能改链接 / 数字 / 枚举 / consultHref）；源里的可翻译字段不得缺译；
 *   - en 译文不得含汉字；HTML 标签（FAQ 的 <b>）与源一致；
 *   - en 首页卡片的起终点与 en 详情一致；shortLabel 互不重复。
 * 运行时：setLocale('en' | 'zh-TW') 后 loadTrip / 首页 / 风景 / 长图的标题非空且已切换；TripView SSR 渲染出译文；
 *   切回 zh-CN 后与源完全一致。
 * zh-TW 与 OpenCC 重新转换结果不一致只警告（允许手工微调用词），用 npm run i18n:zh-tw 重新生成。
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'
import { loadUnits, OVERLAY_LOCALES, ROOT, ROUTE_SLUGS } from './i18n/units.mjs'
import { toZhTW } from './i18n/opencc.mjs'

const HAN = /\p{Script=Han}/u
const tags = text => (text.match(/<\/?[a-z][^>]*>/gi) ?? []).join('')
const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value)

const errors = []
const warnings = []
const fail = message => errors.push(message)

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { isTranslatable } = await server.ssrLoadModule('/src/i18n/content.ts')

  /** 以源为骨架比对 overlay：返回 { translated, total } */
  function compare(source, overlay, ctx, key, path, stats) {
    const where = `${ctx} ${path || '(root)'}`
    if (typeof source === 'string') {
      if (!isTranslatable(key, source)) {
        if (overlay !== undefined && overlay !== null) fail(`${where}：不可翻译字段不应出现在 overlay（${JSON.stringify(overlay).slice(0, 40)}）`)
        return
      }
      stats.total++
      if (typeof overlay !== 'string' || !overlay.trim()) return fail(`${where}：缺少译文`)
      stats.translated++
      if (ctx.endsWith('[en]') && HAN.test(overlay)) fail(`${where}：英文译文含汉字「${overlay.slice(0, 40)}」`)
      if (tags(source) !== tags(overlay)) fail(`${where}：HTML 标签与源不一致（${tags(source)} ≠ ${tags(overlay)}）`)
      if (ctx.endsWith('[zh-TW]') && overlay !== toZhTW(source)) warnings.push(`${where}：与 OpenCC 输出不同（手工调整？）`)
      return
    }
    if (Array.isArray(source)) {
      if (overlay === undefined || overlay === null) {
        // 整个数组都没有可翻译内容时 overlay 可省略
        const probe = { total: 0, translated: 0 }
        source.forEach((item, index) => compare(item, undefined, ctx, key, `${path}[${index}]`, probe))
        stats.total += probe.total
        return
      }
      if (!Array.isArray(overlay)) return fail(`${where}：应为数组`)
      if (overlay.length !== source.length) fail(`${where}：数组长度 ${overlay.length} ≠ 源 ${source.length}`)
      source.forEach((item, index) => compare(item, overlay[index], ctx, key, `${path}[${index}]`, stats))
      return
    }
    if (isObject(source)) {
      if (overlay !== undefined && overlay !== null && !isObject(overlay)) return fail(`${where}：应为对象`)
      const layer = overlay ?? {}
      for (const extra of Object.keys(layer)) if (!Object.hasOwn(source, extra)) fail(`${ctx} ${path ? `${path}.` : ''}${extra}：源中不存在该路径`)
      for (const [childKey, value] of Object.entries(source)) compare(value, layer[childKey], ctx, childKey, path ? `${path}.${childKey}` : childKey, stats)
      return
    }
    if (overlay !== undefined && overlay !== null && !(isObject(overlay) && !Object.keys(overlay).length)) fail(`${where}：非字符串字段不应出现在 overlay`)
  }

  // ---------- 1. 结构对齐 ----------
  const units = await loadUnits(server)
  for (const unit of units) {
    for (const locale of OVERLAY_LOCALES) {
      let overlay
      try {
        overlay = JSON.parse(await readFile(`${ROOT}${unit.file(locale)}`, 'utf8'))
      } catch (error) {
        fail(`${unit.name}[${locale}]：无法读取 ${unit.file(locale)}（${error.message}）`)
        continue
      }
      const stats = { total: 0, translated: 0 }
      compare(unit.source, overlay, `${unit.name}[${locale}]`, undefined, '', stats)
      console.log(`${unit.name} [${locale}]：${stats.translated}/${stats.total} 条`)
    }
  }

  // ---------- 2. 运行时切换 ----------
  const { setLocale, currentLocale, DEFAULT_LOCALE } = await server.ssrLoadModule('/src/i18n/index.ts')
  const { loadTrip } = await server.ssrLoadModule('/src/data/trips.ts')
  const { routeCards, heroClaim, homeContentSource, assertShortLabel } = await server.ssrLoadModule('/src/data/home.ts')
  const { scenerySlides, sceneryContentSource } = await server.ssrLoadModule('/src/data/scenery.ts')
  const { getLongform, longformContentSource } = await server.ssrLoadModule('/src/data/longform.ts')
  const { default: TripView } = await server.ssrLoadModule('/src/views/TripView.vue')
  const renderPage = async detail => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: { template: '<div />' } }] })
    await router.push('/')
    const app = createSSRApp(TripView, { detail })
    app.use(router)
    app.directive('reveal', {})
    return renderToString(app)
  }
  const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

  assert.equal(currentLocale.value, DEFAULT_LOCALE)
  const zhTitles = {}
  for (const slug of ROUTE_SLUGS) zhTitles[slug] = (await loadTrip(slug)).info.title
  const zhCardTitles = routeCards.map(card => card.title)

  for (const locale of OVERLAY_LOCALES) {
    setLocale(locale)
    assert.equal(currentLocale.value, locale)
    const shortLabels = new Set()
    for (const card of routeCards) {
      assert.ok(card.title.trim() && card.desc.trim(), `${locale} 首页卡片 ${card.slug} 标题 / 描述非空`)
      assert.notEqual(card.title, homeContentSource.routes[card.slug].title, `${locale} 首页卡片 ${card.slug} 标题应已切换`)
      if (locale === 'en') assert.ok(!HAN.test(card.title + card.desc + card.shortLabel + card.hero.titleLines.join('') + card.hero.lede), `en 首页卡片 ${card.slug} 不应含汉字`)
      if (locale === 'zh-TW') assertShortLabel(card)
      assert.ok(!shortLabels.has(card.shortLabel), `${locale} shortLabel 重复：${card.shortLabel}`)
      shortLabels.add(card.shortLabel)
    }
    assert.ok(heroClaim.eyebrow.trim())

    for (const slug of ROUTE_SLUGS) {
      const detail = await loadTrip(slug, locale)
      assert.ok(detail, `${locale} ${slug} 可加载`)
      assert.ok(detail.info.title.trim(), `${locale} ${slug} 标题非空`)
      assert.notEqual(detail.info.title, zhTitles[slug], `${locale} ${slug} 标题应已切换`)
      for (const day of detail.days) assert.ok(day.label.trim() && day.desc.trim(), `${locale} ${slug} ${day.id} 非空`)
      // 默认参数取当前语言
      assert.equal((await loadTrip(slug)).info.title, detail.info.title)
      const card = routeCards.find(item => item.slug === slug)
      if (card) {
        for (const field of ['start', 'end']) if (card[field] !== detail.info[field]) fail(`${locale} ${slug}：首页 ${field}「${card[field]}」≠ 详情「${detail.info[field]}」`)
      }
      const html = await renderPage(detail)
      assert.ok(html.includes(escapeHtml(detail.days[0].desc)) || html.includes(detail.days[0].desc), `${locale} ${slug} TripView 渲染出译文`)
      if (locale === 'en') {
        assert.ok(html.includes(escapeHtml(detail.presentation.routeTitle)) || html.includes(detail.presentation.routeTitle), `en ${slug} 渲染路线标题`)
        // 详情页纯文本中不应残留源数据汉字（署名 / 状态等不翻译字段除外，只抽样 day 区块）
        const daysHtml = html.match(/<section[^>]*id="days"[\s\S]*?<\/section>/)?.[0] ?? ''
        const leaked = daysHtml.replace(/<[^>]+>/g, ' ').match(/[\p{Script=Han}][\p{Script=Han}\s·，。]*/gu) ?? []
        if (leaked.length) warnings.push(`en ${slug} 行程区块残留汉字：${[...new Set(leaked)].slice(0, 5).join(' / ')}`)
      }
    }

    for (const slide of scenerySlides) {
      const p = slide.presentation
      assert.ok(p.titleLines.join('').trim() && p.lede.trim(), `${locale} 风景 ${slide.id} 非空`)
      if (locale === 'en') assert.ok(!HAN.test(p.titleLines.join('') + p.lede + p.region), `en 风景 ${slide.id} 不应含汉字`)
    }
    assert.ok(scenerySlides.some(slide => slide.presentation.lede !== (sceneryContentSource.slides[slide.id]?.presentation.lede ?? slide.presentation.lede)) || locale !== 'en', 'en 风景文案应已切换')

    for (const slug of Object.keys(longformContentSource)) {
      const longform = getLongform(slug)
      assert.ok(longform?.title.trim(), `${locale} 长图 ${slug} 标题非空`)
      assert.notEqual(longform.title, longformContentSource[slug].title, `${locale} 长图 ${slug} 标题应已切换`)
    }
    console.log(`${locale}：切换后路线详情 / 首页卡片 / 风景 / 长图标题非空且已切换，TripView 渲染通过`)
  }

  // ---------- 3. 切回默认简中：与源完全一致 ----------
  setLocale(DEFAULT_LOCALE)
  for (const slug of ROUTE_SLUGS) {
    const source = JSON.parse(await readFile(`${ROOT}src/data/routes/${slug}.json`, 'utf8'))
    assert.deepEqual(JSON.parse(JSON.stringify(await loadTrip(slug))), source, `zh-CN ${slug} 应与源一致`)
  }
  assert.deepEqual(routeCards.map(card => card.title), zhCardTitles)
  for (const card of routeCards) assert.deepEqual(JSON.parse(JSON.stringify(card)), JSON.parse(JSON.stringify(homeContentSource.routes[card.slug])), `zh-CN 首页 ${card.slug} 应与源一致`)
  for (const slide of scenerySlides) {
    const source = sceneryContentSource.slides[slide.id]
    if (source) assert.deepEqual(JSON.parse(JSON.stringify(slide.presentation)), JSON.parse(JSON.stringify(source.presentation)), `zh-CN 风景 ${slide.id} 应与源一致`)
  }
  for (const slug of Object.keys(longformContentSource)) assert.deepEqual(getLongform(slug), longformContentSource[slug])
  console.log('zh-CN：切回后路线 / 首页 / 风景 / 长图与简中源完全一致')
} finally {
  await server.close()
}

for (const warning of warnings) console.warn(`警告：${warning}`)
if (errors.length) {
  for (const error of errors) console.error(`错误：${error}`)
  console.error(`verify-i18n 失败：${errors.length} 个错误`)
  process.exit(1)
}
console.log(`verify-i18n 通过${warnings.length ? `（${warnings.length} 条警告）` : ''}`)
