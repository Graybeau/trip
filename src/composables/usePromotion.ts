import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { routeCards, routePromotions, type TripSummary } from '@/data/home'
import { activePromotion, displayedPromotion, effectivePrice, nextPromotionBoundary, promotionPhase, promotionPricing, type PromotionPricing } from '@/data/promotion'
import type { TripPromotion } from '@/data/types'
import { currentLocale, t } from '@/i18n'
import { useTripData } from './useTripData'

/**
 * 全局响应式时钟：所有活动相关组件共用一份。
 * 客户端每 30 秒、标签页重新可见时、以及下一个活动边界时刻各刷新一次，跨过有效期时价格与活动卡自动切换。
 */
const tick = ref(Date.now())
/** 测试 / 预览用：固定当前时间（毫秒）；传 null 恢复真实时间 */
const override = ref<number | null>(null)
export const promotionNow = computed(() => override.value ?? tick.value)

export function setPromotionNow(value: number | Date | string | null) {
  override.value = value === null ? null : new Date(value).getTime()
}

let users = 0
let interval: ReturnType<typeof setInterval> | undefined
const refresh = () => { tick.value = Date.now() }
const onVisible = () => { if (document.visibilityState === 'visible') refresh() }

function startClock() {
  if (users++ > 0) return
  refresh()
  interval = setInterval(refresh, 30_000)
  document.addEventListener('visibilitychange', onVisible)
}
function stopClock() {
  if (--users > 0) return
  clearInterval(interval)
  interval = undefined
  document.removeEventListener('visibilitychange', onVisible)
}

/** setTimeout 上限约 24.8 天，超出时分段等待 */
const MAX_TIMEOUT = 2_147_000_000

/**
 * 启动共享时钟，并在给定团期列表的下一个边界时刻（公开 / 团期结束）精确刷新。
 * 详情页（单条路线）与首页（全部路线卡）都走这里，跨过有效期时价格同时切换。
 */
function usePromotionClock(promotions: () => readonly TripPromotion[] | undefined) {
  let boundaryTimer: ReturnType<typeof setTimeout> | undefined
  function scheduleBoundary() {
    clearTimeout(boundaryTimer)
    const next = nextPromotionBoundary(promotions(), tick.value)
    if (next === undefined) return
    boundaryTimer = setTimeout(() => { refresh(); scheduleBoundary() }, Math.min(Math.max(next - Date.now(), 0) + 50, MAX_TIMEOUT))
  }
  let mounted = false
  onMounted(() => {
    mounted = true
    startClock()
    scheduleBoundary()
  })
  watch(promotions, () => { if (mounted) scheduleBoundary() })
  onBeforeUnmount(() => {
    clearTimeout(boundaryTimer)
    if (mounted) stopClock()
    mounted = false
  })
}

/**
 * 成行方式口径：特价团期生效且带 seatsPerCar 时按特价口径（如「4 人 1 车」），否则用路线原口径（原价 13,880 仍是 3 人 1 车）。
 * 用数字 + UI 文案模板生成，首页（虚拟模块只有简中源 promotions）与详情页在各语言下一致。
 */
export function promotionBasis(promo: Pick<TripPromotion, 'seatsPerCar'> | undefined, fallback: string | undefined): string | undefined {
  return promo?.seatsPerCar ? t('promo.basis', { n: promo.seatsPerCar }) : fallback
}

/** 详情页特价团期状态：展示价、当前有效的特价团期、活动卡要展示的团期 */
export function usePromotion() {
  const { trip, detail } = useTripData()
  const promotions = computed(() => detail.value.promotions)

  const active = computed(() => activePromotion(promotions.value, promotionNow.value))
  const displayed = computed(() => displayedPromotion(promotions.value, promotionNow.value))
  const phase = computed(() => (displayed.value ? promotionPhase(displayed.value, promotionNow.value) : undefined))
  const price = computed(() => effectivePrice(trip.value.price, promotions.value, promotionNow.value))
  /** 原价（仅在活动生效时用于划线） */
  const originalPrice = computed(() => (active.value ? trip.value.price : undefined))
  /** 当前展示价对应的成行方式（特价 → 特价口径；原价 → presentation.costBasis） */
  const basis = computed(() => promotionBasis(active.value, detail.value.presentation.costBasis))

  usePromotionClock(() => promotions.value)

  return { active, displayed, phase, price, originalPrice, basis }
}

/**
 * 首页路线卡 / 首屏事实条：按路线摘要（原价）+ 路线 JSON 的 promotions（与详情页同源）派生展示价。
 * 返回的 pricing(card) 在模板里调用即可响应时钟；有效期内为特价 + 划线原价，过期自动恢复原价。
 */
export function useRoutePricing(cards: () => readonly Pick<TripSummary, 'slug' | 'price'>[] = () => routeCards) {
  usePromotionClock(() => cards().flatMap(card => routePromotions(card.slug) ?? []))
  return {
    pricing: (card: Pick<TripSummary, 'slug' | 'price'>): PromotionPricing => promotionPricing(card.price, routePromotions(card.slug), promotionNow.value),
  }
}

/** 非组件场景（如点击时生成咨询文案）读取路线当前展示价 */
export function routePricingNow(card: Pick<TripSummary, 'slug' | 'price'>): PromotionPricing {
  return promotionPricing(card.price, routePromotions(card.slug), promotionNow.value)
}

/** 按团期时区与界面语言格式化出发日期，如「11月4日—11月6日」；departureEnd 不含，展示为前一刻所在日期 */
export function formatPromotionWindow(departureStart: string, departureEnd: string, timeZone: string) {
  const format = new Intl.DateTimeFormat(currentLocale.value, { timeZone, month: currentLocale.value === 'en' ? 'short' : 'long', day: 'numeric' })
  const start = format.format(new Date(departureStart))
  const end = format.format(new Date(new Date(departureEnd).getTime() - 1))
  return start === end ? start : t('promo.window', { start, end })
}
