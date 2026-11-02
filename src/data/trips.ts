import { assertRouteStatus, routeCards, type TripSummary } from './home'
import type { TripDetail } from './types'

/** 每条路线一个 JSON，文件名即 slug；不可返回其它路线作为兜底。 */
const tripLoaders: Record<string, () => Promise<TripDetail>> = {
  'cangdong-12d': () => import('./routes/cangdong-12d.json').then(module => module.default as unknown as TripDetail),
  'cuomei-2d': () => import('./routes/cuomei-2d.json').then(module => module.default as unknown as TripDetail),
}

export function getTripSummary(slug: string): TripSummary | undefined {
  return routeCards.find(item => item.slug === slug)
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
}

export async function loadTrip(slug: string): Promise<TripDetail | null> {
  const summary = getTripSummary(slug)
  if (!summary || !Object.hasOwn(tripLoaders, slug)) return null
  assertRouteStatus(summary)
  const detail = await tripLoaders[slug]!()
  validateTrip(detail)
  if (detail.info.slug !== slug) throw new Error(`路线 ${slug} 加载了其它路线的数据`)
  for (const field of ['days', 'nights', 'price', 'start', 'end'] as const) {
    if (summary[field] !== detail.info[field]) throw new Error(`路线 ${slug} 的摘要与详情 ${field} 不一致`)
  }
  // P0-1：首页与详情页对「是否有真实咨询渠道」必须一致，否则会一边显示「预约」一边只能复制
  if ((summary.consultHref?.trim() ?? '') !== (detail.presentation.consultHref?.trim() ?? '')) throw new Error(`路线 ${slug} 的摘要与详情 consultHref 不一致`)
  return detail
}
