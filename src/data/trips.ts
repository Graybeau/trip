import { currentLocale, DEFAULT_LOCALE, type AppLocale } from '@/i18n'
import { mergeOverlay } from '@/i18n/content'
import { assertRouteStatus, routeCards, routeCardSources, routePromotions, type TripSummary } from './home'
import { validatePromotions } from './promotion'
import type { TripDetail } from './types'

/** 每条路线一个 JSON（简体中文源，唯一事实来源），文件名即 slug；不可返回其它路线作为兜底。 */
const tripLoaders: Record<string, () => Promise<TripDetail>> = {
  'cangdong-12d': () => import('./routes/cangdong-12d.json').then(module => module.default as unknown as TripDetail),
  // B 线：同一条川藏中线反向走，成都集合、拉萨散团
  'cangdong-12d-b': () => import('./routes/cangdong-12d-b.json').then(module => module.default as unknown as TripDetail),
  'cuomei-2d': () => import('./routes/cuomei-2d.json').then(module => module.default as unknown as TripDetail),
  'zangnan-6d': () => import('./routes/zangnan-6d.json').then(module => module.default as unknown as TripDetail),
  // 珠峰环线：拉萨起止 9 天，沿喜马拉雅走到珠峰脚下
  'zhufeng-9d': () => import('./routes/zhufeng-9d.json').then(module => module.default as unknown as TripDetail),
  // 喜马拉雅边境线：拉萨起止 8 天，经山南、亚东、定结走到珠峰南麓
  'himalaya-border-8d': () => import('./routes/himalaya-border-8d.json').then(module => module.default as unknown as TripDetail),
  // 边境线 B 线：前 6 天同 A 线，D7 起经萨嘎、吉隆沟到定日，10 天 9 晚
  'himalaya-border-10d-b': () => import('./routes/himalaya-border-10d-b.json').then(module => module.default as unknown as TripDetail),
}

/**
 * i18n 二期：文字 overlay `routes/<slug>.<locale>.json`，同结构只含可翻译字段；按需加载、与源数据分块。
 * en 为人工翻译，zh-TW 由 scripts/gen-zh-tw.mjs 用 OpenCC（简→繁·台湾用词）从源预生成。
 */
const overlayLoaders = import.meta.glob<{ default: unknown }>('./routes/*.{en,zh-TW}.json')

async function loadOverlay(slug: string, locale: AppLocale): Promise<unknown> {
  if (locale === DEFAULT_LOCALE) return undefined
  const loader = overlayLoaders[`./routes/${slug}.${locale}.json`]
  if (!loader) return undefined
  try {
    return (await loader()).default
  } catch {
    // overlay 缺失 / 加载失败只影响译文，整条路线回退简体中文
    return undefined
  }
}

/** 当前语言的路线摘要（首页卡片用） */
export function getTripSummary(slug: string): TripSummary | undefined {
  return routeCards.find(item => item.slug === slug)
}

/** 简中源摘要：与路线 JSON 源数据做一致性校验，不受界面语言影响 */
function getTripSummarySource(slug: string): TripSummary | undefined {
  return routeCardSources.find(item => item.slug === slug)
}

/** 数据接入时检查基础约束，避免卡片天数与实际行程不一致。 */
export function validateTrip(detail: TripDetail): void {
  const { info, days } = detail
  const fail = (message: string): never => { throw new Error(`路线 ${info.slug}：${message}`) }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(info.slug)) fail('路线标识无效')
  if (!Number.isInteger(info.days) || info.days < 1 || info.days !== days.length) fail('天数与每日行程不一致')
  if (!Number.isInteger(info.nights) || info.nights < 0) fail('住宿晚数无效')
  if (!Number.isFinite(info.price) || info.price < 0) fail('价格无效')
  if (!info.start || !info.end) fail('起止城市缺失')
  if (new Set(days.map(day => day.id)).size !== days.length) fail('存在重复日期标识')
  for (const day of days) {
    if (!day.id || !day.label || !day.stops.length || !day.desc) fail('每日行程缺少必要内容')
    if (!Array.isArray(day.highlights) || !day.ending) fail(`${day.label} 缺少独立时间线数据`)
    if (day.highlights.some(item => !item.title || !item.kind)) fail(`${day.label} 亮点数据不完整`)
  }
  // 限时活动：活动价低于原价、时间带时区且起止有序；info.price 始终是原价
  validatePromotions(detail.promotions, info.price, fail)
}

const detailCache = new Map<string, TripDetail>()
const inflightCache = new Map<string, Promise<TripDetail | null>>()

function tripCacheKey(slug: string, locale: AppLocale) {
  return `${locale}:${slug}`
}

/** 读取已预热并校验过的路线详情缓存（仅用于无闪烁转场同步初始化）。 */
export function getCachedTrip(slug: string, locale: AppLocale = currentLocale.value): TripDetail | null {
  return detailCache.get(tripCacheKey(slug, locale)) ?? null
}

/**
 * 加载路线：先用简中源做全部校验，再按 locale 合并文字 overlay（缺字段回退简中）。默认取当前界面语言。
 *
 * 只读打包在产物里的本地 JSON，不请求 /api/routes（本地后端没起时 vite proxy 会一直报 ECONNREFUSED）。
 * `src/api/trip.ts` 的 fetchRouteDetail 与 `server/` 保留，后续要接后端时在这里再接回即可。
 */
export async function loadTrip(slug: string, locale: AppLocale = currentLocale.value): Promise<TripDetail | null> {
  const key = tripCacheKey(slug, locale)
  const cached = detailCache.get(key)
  if (cached) return cached

  const inflight = inflightCache.get(key)
  if (inflight) return inflight

  const task = (async (): Promise<TripDetail | null> => {
    const summary = getTripSummarySource(slug)
    if (!summary || !Object.hasOwn(tripLoaders, slug)) return null
    assertRouteStatus(summary)
    const detail = await tripLoaders[slug]!()
    validateTrip(detail)
    if (detail.info.slug !== slug) throw new Error(`路线 ${slug} 加载了其它路线的数据`)
    for (const field of ['days', 'nights', 'price', 'start', 'end'] as const) {
      if (summary[field] !== detail.info[field]) throw new Error(`路线 ${slug} 的摘要与详情 ${field} 不一致`)
    }
    // 首页路线卡的特价团期与详情页必须是同一份（同源于路线 JSON），否则两边展示价会不一致
    if (JSON.stringify(routePromotions(slug) ?? []) !== JSON.stringify(detail.promotions ?? [])) throw new Error(`路线 ${slug} 的摘要与详情 promotions 不一致`)
    // P0-1：首页与详情页对「是否有真实咨询渠道」必须一致，否则会一边显示「预约」一边只能复制
    if ((summary.consultHref?.trim() ?? '') !== (detail.presentation.consultHref?.trim() ?? '')) throw new Error(`路线 ${slug} 的摘要与详情 consultHref 不一致`)
    const overlay = await loadOverlay(slug, locale)
    // 无 overlay 时也返回副本，调用方改动不会污染模块缓存里的源数据
    const merged = mergeOverlay(detail, overlay)
    detailCache.set(key, merged)
    return merged
  })()

  inflightCache.set(key, task)
  try {
    return await task
  } finally {
    if (inflightCache.get(key) === task) inflightCache.delete(key)
  }
}

/** 预加载指定路线 JSON 与译文 overlay。 */
export function preloadTrip(slug: string, locale: AppLocale = currentLocale.value): Promise<TripDetail | null> {
  return loadTrip(slug, locale).catch(() => null)
}
