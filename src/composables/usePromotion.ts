import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { createStore } from '@/lib/store'
import { routeCards, routePromotions, type TripSummary } from '@/data/home'
import { activePromotion, displayedPromotion, effectivePrice, nextPromotionBoundary, promotionPhase, promotionPricing, type PromotionPricing } from '@/data/promotion'
import type { TripPromotion } from '@/data/types'
import { currentLocale, t, useLocale } from '@/i18n'
import { useTripData } from './useTripData'

/**
 * 全局响应式时钟：所有活动相关组件共用一份。
 * 客户端每 30 秒、标签页重新可见时、以及下一个活动边界时刻各刷新一次，跨过有效期时价格与活动卡自动切换。
 */
const tickStore = createStore(Date.now())
const overrideStore = createStore<number | null>(null)

export const promotionNow = {
  get value(): number {
    return overrideStore.get() ?? tickStore.get()
  },
}

export function usePromotionNow(): number {
  const tick = tickStore.use()
  const override = overrideStore.use()
  return override ?? tick
}

export function setPromotionNow(value: number | Date | string | null) {
  overrideStore.set(value === null ? null : new Date(value).getTime())
}

let users = 0
let interval: ReturnType<typeof setInterval> | undefined
const refresh = () => { tickStore.set(Date.now()) }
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
 */
function usePromotionClock(promotions: readonly TripPromotion[] | undefined) {
  const promoRef = useRef(promotions)
  useLayoutEffect(() => {
    promoRef.current = promotions
  })
  const promoKey = (promotions ?? []).map(p => `${p.id}:${p.publishAt ?? ''}:${p.departureStart}:${p.departureEnd}:${p.earlyBirdCutoffDays ?? ''}`).join('|')

  useEffect(() => {
    startClock()
    let boundaryTimer: ReturnType<typeof setTimeout> | undefined
    function scheduleBoundary() {
      clearTimeout(boundaryTimer)
      const next = nextPromotionBoundary(promoRef.current, tickStore.get())
      if (next === undefined) return
      boundaryTimer = setTimeout(() => {
        refresh()
        scheduleBoundary()
      }, Math.min(Math.max(next - Date.now(), 0) + 50, MAX_TIMEOUT))
    }
    scheduleBoundary()
    return () => {
      clearTimeout(boundaryTimer)
      stopClock()
    }
  }, [promoKey])
}

export function promotionBasis(promo: Pick<TripPromotion, 'seatsPerCar'> | undefined, fallback: string | undefined): string | undefined {
  return promo?.seatsPerCar ? t('promo.basis', { n: promo.seatsPerCar }) : fallback
}

/** 详情页特价团期状态：展示价、当前有效的特价团期、活动卡要展示的团期 */
export function usePromotion() {
  useLocale()
  const now = usePromotionNow()
  const { trip, detail } = useTripData()
  const promotions = detail.promotions

  const active = activePromotion(promotions, now)
  const displayed = displayedPromotion(promotions, now)
  const phase = displayed ? promotionPhase(displayed, now) : undefined
  const price = effectivePrice(trip.price, promotions, now)
  const originalPrice = active ? trip.price : undefined
  const basis = promotionBasis(active, detail.presentation.costBasis)

  usePromotionClock(promotions)

  return { active, displayed, phase, price, originalPrice, basis }
}

/**
 * 首页路线卡 / 首屏事实条：按路线摘要（原价）+ 路线 JSON 的 promotions（与详情页同源）派生展示价。
 */
export function useRoutePricing(cards: readonly Pick<TripSummary, 'slug' | 'price'>[] = routeCards) {
  const now = usePromotionNow()
  const allPromos = cards.flatMap(card => routePromotions(card.slug) ?? [])
  usePromotionClock(allPromos)
  const pricing = useCallback(
    (card: Pick<TripSummary, 'slug' | 'price'>): PromotionPricing => promotionPricing(card.price, routePromotions(card.slug), now),
    [now],
  )
  return { pricing }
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
