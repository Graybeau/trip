import { reactive, watch } from 'vue'
import { currentLocale, t, type AppLocale } from '@/i18n'
import { assignDeep, cloneContent, mergeOverlay } from '@/i18n/content'
import { localizeHomeContent, routeCards, type HeroPresentation, type TripSummary } from './home'
import scenes from './scenes.json'

/**
 * 首屏风景 = 真实路线里的带图景点。
 * `scenes.json` 由 `scripts/build-scenes.mjs` 从 `routes/*.json` 提取（标题 / 类别 / 说明 / 图片 / 所属日），
 * 首页只加载这份精简索引，不把整条路线的 JSON 打进首屏。
 */
export interface ScenerySlide {
  id: string
  route: TripSummary
  dayId: string
  dayLabel: string
  thumbnail: string
  presentation: HeroPresentation
}

type SceneEntry = (typeof scenes)[number]
type SceneI18n = Record<string, { title: string; category: string; description: string }>
const routeBySlug = new Map(routeCards.map(route => [route.slug, route]))
const sceneById = new Map<string, SceneEntry>()

function toSlide(scene: SceneEntry, index: number): ScenerySlide | null {
  const route = routeBySlug.get(scene.slug)
  if (!route) return null
  const { image } = scene
  const id = `${scene.slug}-${scene.dayId}-${index}`
  sceneById.set(id, scene)
  return {
    id,
    route,
    dayId: scene.dayId,
    dayLabel: scene.dayLabel,
    thumbnail: image.src,
    presentation: {
      titleLines: [scene.title, scene.category],
      region: route.hero?.region ?? '',
      lede: scene.description,
      facts: [route.title, `${scene.dayLabel} · ${route.days} 天`],
      cover: {
        src: image.src,
        width: image.width,
        height: image.height,
        alt: image.alt,
        caption: `${scene.title} · ${route.shortLabel}`,
        position: (image as { position?: string }).position ?? 'center 45%',
        credit: {
          author: image.author,
          sourceUrl: image.source,
          license: image.license,
          licenseUrl: image.licenseUrl,
        },
      },
    },
  }
}

const staticSlides = scenes
  .map((scene, index) => toSlide(scene, index))
  .filter((slide): slide is ScenerySlide => Boolean(slide))

/** 简中源骨架（按 id 分键），供 i18n overlay 深合并。 */
export const sceneryContentSource = {
  slides: Object.fromEntries(staticSlides.map(slide => [slide.id, { presentation: slide.presentation }])) as Record<string, { presentation: HeroPresentation }>,
}

/**
 * overlay 只覆盖文案字段；图片 / 归属路线沿用源骨架。
 * region 与 facts 里带路线名与「天」，必须在切换语言时一起换掉——它们来自 home 的路线摘要，
 * 而 toSlide 只在模块初始化时执行一次，直接读 route.hero.region 会永远停在简中。
 */
function buildOverlay(locale: AppLocale): { slides: Record<string, { presentation: Partial<HeroPresentation> }> } {
  const slides: Record<string, { presentation: Partial<HeroPresentation> }> = {}
  const localized = localizeHomeContent(locale) as { routes: Record<string, TripSummary> }
  for (const slide of staticSlides) {
    const route = localized.routes?.[slide.route.slug] ?? slide.route
    const region = route.hero?.region ?? slide.presentation.region
    const facts = [route.title, `${slide.dayLabel} · ${route.days} ${locale === 'en' ? 'days' : '天'}`]
    const translated = (sceneById.get(slide.id) as (SceneEntry & { i18n?: SceneI18n }) | undefined)?.i18n?.[locale]
    if (!translated) {
      slides[slide.id] = { presentation: { region, facts } }
      continue
    }
    slides[slide.id] = {
      presentation: {
        titleLines: [translated.title, translated.category],
        lede: translated.description,
        region,
        facts,
        cover: {
          ...slide.presentation.cover,
          alt: translated.title,
          caption: `${translated.title} · ${route.shortLabel}`,
        },
      },
    }
  }
  return { slides }
}

const SCENERY_OVERLAYS: Partial<Record<AppLocale, unknown>> = {
  en: buildOverlay('en'),
  'zh-TW': buildOverlay('zh-TW'),
}

export function localizeSceneryContent(locale: AppLocale) {
  return mergeOverlay(sceneryContentSource, SCENERY_OVERLAYS[locale])
}
const sceneryState = reactive(cloneContent(sceneryContentSource))
watch(currentLocale, locale => assignDeep(sceneryState, localizeSceneryContent(locale)), { immediate: true, flush: 'sync' })

/** route 指向 home.ts 的响应式摘要；presentation 指向当前语言的响应式副本 */
export const scenerySlides: ScenerySlide[] = staticSlides.map(slide => ({ ...slide, presentation: sceneryState.slides[slide.id]!.presentation }))

/** 首屏轮播 UI 文案：getter 随当前语言取词 */
export const sceneryUi = {
  get stageLabel() { return t('home.carouselStage') },
  get previous() { return t('home.previousScene') },
  get next() { return t('home.nextScene') },
  collection: 'A JOURNEY BEYOND',
  get imageProcessing() { return t('home.imageProcessing') },
}
