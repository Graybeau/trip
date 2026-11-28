/**
 * 特价团期的纯函数：解析时间、判断阶段、取当前生效价。
 * 不读系统时间，调用方传入 now（毫秒），便于测试与响应式时钟复用。
 *
 * 语义：departureStart / departureEnd 是「出发日期（团期）」窗口，不是下单时间。
 * 特价从 publishAt（缺省 = 即日起）开始展示，一直到团期结束（departureEnd，不含）；团期结束后自动恢复原价。
 */
import type { TripPromotion } from './types'

/** scheduled：尚未公开（publishAt 之前，不展示）；active：展示特价；ended：团期已结束 */
export type PromotionPhase = 'scheduled' | 'active' | 'ended'

/** 必须带时区偏移（Z 或 ±hh:mm），避免按访客本地时区解析出不同的团期 */
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/

export function parsePromotionTime(value: string): number {
  if (typeof value !== 'string' || !ISO_WITH_OFFSET.test(value)) return Number.NaN
  return Date.parse(value)
}

/** 展示区间 [publishAt ?? -∞, departureEnd)：公开时刻起展示特价，团期结束时刻起失效 */
export function promotionPhase(promotion: TripPromotion, now: number): PromotionPhase {
  if (promotion.publishAt !== undefined && now < parsePromotionTime(promotion.publishAt)) return 'scheduled'
  if (now < parsePromotionTime(promotion.departureEnd)) return 'active'
  return 'ended'
}

/**
 * 早鸟价是否仍在提前报名窗口内：距集合日（首个出发日）≥ N 天才算早鸟价。
 * 不足 N 天时早鸟价失效——价格恢复原价、早鸟标识隐藏，但团期本身仍有效（卡片照常显示）。
 * 未配置 earlyBirdCutoffDays 的团期（如限时特价）不受此规则限制。
 */
export function isEarlyBirdWindow(item: TripPromotion, now: number): boolean {
  if (item.earlyBirdCutoffDays === undefined) return true
  const cutoff = parsePromotionTime(item.departureStart) - item.earlyBirdCutoffDays * 24 * 60 * 60 * 1000
  return now < cutoff
}

/** 当前展示特价的团期（须在早鸟提前报名窗口内；多个同时有效时取最低价） */
export function activePromotion(promotions: readonly TripPromotion[] | undefined, now: number): TripPromotion | undefined {
  return (promotions ?? [])
    .filter(item => promotionPhase(item, now) === 'active' && isEarlyBirdWindow(item, now))
    .sort((a, b) => a.price - b.price)[0]
}

/** 活动卡展示哪一个：即当前有效的特价团期；未公开或团期全部结束返回 undefined（自动隐藏） */
export function displayedPromotion(promotions: readonly TripPromotion[] | undefined, now: number): TripPromotion | undefined {
  return activePromotion(promotions, now)
}

/** 展示价：特价团期有效（公开后至团期结束）为特价，否则原价 */
export function effectivePrice(basePrice: number, promotions: readonly TripPromotion[] | undefined, now: number): number {
  return activePromotion(promotions, now)?.price ?? basePrice
}

/** 展示价三件套：首页路线卡与详情页共用。active 时 price 为特价、originalPrice 为划线原价；否则 price 即原价 */
export interface PromotionPricing {
  price: number
  originalPrice?: number
  active?: TripPromotion
}
export function promotionPricing(basePrice: number, promotions: readonly TripPromotion[] | undefined, now: number): PromotionPricing {
  const active = activePromotion(promotions, now)
  return active ? { price: active.price, originalPrice: basePrice, active } : { price: basePrice }
}

/** 下一个会改变展示状态的时刻（公开 / 早鸟价截止 / 团期结束）；没有则 undefined。用于在边界时刻精确刷新 */
export function nextPromotionBoundary(promotions: readonly TripPromotion[] | undefined, now: number): number | undefined {
  const times = (promotions ?? [])
    .flatMap(item => [
      item.publishAt === undefined ? Number.NaN : parsePromotionTime(item.publishAt),
      item.earlyBirdCutoffDays === undefined ? Number.NaN : parsePromotionTime(item.departureStart) - item.earlyBirdCutoffDays * 24 * 60 * 60 * 1000,
      parsePromotionTime(item.departureEnd),
    ])
    .filter(time => Number.isFinite(time) && time > now)
  return times.length ? Math.min(...times) : undefined
}

/** 数据接入校验：特价必须是低于原价的正整数，团期时间带时区且起止有序，公开时间早于团期结束，标识不重复 */
export function validatePromotions(promotions: unknown, basePrice: number, fail: (message: string) => never): void {
  if (promotions === undefined) return
  if (!Array.isArray(promotions)) fail('promotions 必须是数组')
  const list = promotions as TripPromotion[]
  const ids = new Set<string>()
  for (const item of list) {
    const name = `特价团期 ${item?.id || '(无标识)'}`
    if (!item || typeof item !== 'object') fail('特价团期数据无效')
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id ?? '')) fail(`${name}：标识无效`)
    if (ids.has(item.id)) fail(`${name}：标识重复`)
    ids.add(item.id)
    if (!item.label?.trim() || !item.title?.trim() || !item.desc?.trim()) fail(`${name}：角标 / 标题 / 说明缺失`)
    if (!Number.isInteger(item.price) || item.price <= 0) fail(`${name}：特价无效`)
    if (!(basePrice > 0)) fail(`${name}：未定价路线不能设置特价`)
    if (item.price >= basePrice) fail(`${name}：特价必须低于原价 ${basePrice}`)
    const start = parsePromotionTime(item.departureStart)
    const end = parsePromotionTime(item.departureEnd)
    if (!Number.isFinite(start) || !Number.isFinite(end)) fail(`${name}：团期出发起止日期须为带时区偏移的 ISO 8601`)
    if (start >= end) fail(`${name}：团期开始出发日期必须早于团期结束`)
    if (item.publishAt !== undefined) {
      const publish = parsePromotionTime(item.publishAt)
      if (!Number.isFinite(publish)) fail(`${name}：公开展示时间须为带时区偏移的 ISO 8601`)
      if (publish >= end) fail(`${name}：公开展示时间必须早于团期结束`)
    }
    try {
      new Intl.DateTimeFormat('en', { timeZone: item.timeZone }).format(0)
    } catch {
      fail(`${name}：时区 ${String(item.timeZone)} 无效`)
    }
    if (item.seatsPerCar !== undefined && (!Number.isInteger(item.seatsPerCar) || item.seatsPerCar < 1 || item.seatsPerCar > 9)) fail(`${name}：每车人数无效`)
    if (item.terms !== undefined && (!Array.isArray(item.terms) || item.terms.some(term => typeof term !== 'string' || !term.trim()))) fail(`${name}：团期规则无效`)
  }
}
