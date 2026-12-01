import { useTripData } from '@/composables/useTripData'
import { routeVariantGroup } from '@/data/home'
import { t, useLocale } from '@/i18n'

/** 选择卡所在容器的锚点 id：Hero 小字链接、路由 hash 切换都指向它 */
export const ROUTE_VARIANT_ID = 'route-variant'

/**
 * 当前路线的 A/B 线（含自己）。少于 2 条（措美、藏南）返回空数组，
 * 选择卡与 Hero 小字链接都据此不渲染。
 */
export function useRouteVariants() {
  useLocale()
  const { trip } = useTripData()
  const siblings = routeVariantGroup(trip.slug)
  const others = siblings.filter(item => item.slug !== trip.slug)
  const enabled = siblings.length > 1
  const current = siblings.find(item => item.slug === trip.slug)?.variant
  const hasOverview = enabled
  return { siblings, others, enabled, current, hasOverview }
}

const PENDING_TTL_MS = 8000
export type VariantSwitchSource = 'overview' | 'days'
let pending: { slug: string; at: number; source: VariantSwitchSource } | null = null

export function markVariantSwitch(slug: string, source: VariantSwitchSource = 'overview') {
  pending = { slug, at: Date.now(), source }
}

export function consumeVariantSwitch(slug: string | undefined): VariantSwitchSource | null {
  const hit = !!pending && !!slug && pending.slug === slug && Date.now() - pending.at < PENDING_TTL_MS
  const source = hit ? pending!.source : null
  pending = null
  return source
}

let liveRegion: HTMLElement | null = null

export function announceVariantSwitch(label: string, note: string) {
  if (typeof document === 'undefined') return
  if (!liveRegion || !liveRegion.isConnected) {
    liveRegion = document.createElement('div')
    liveRegion.className = 'route-variant-live'
    liveRegion.setAttribute('aria-live', 'polite')
    liveRegion.setAttribute('aria-atomic', 'true')
    liveRegion.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0'
    document.body.appendChild(liveRegion)
  }
  const region = liveRegion
  region.textContent = ''
  window.setTimeout(() => { region.textContent = t('trip.routeVariantSwitched', { label, note }) }, 60)
}

export function finishVariantSwitch(slug: string | undefined, source: VariantSwitchSource = 'overview') {
  if (typeof document === 'undefined' || !slug) return false
  const target = source === 'days'
    ? Array.from(document.querySelectorAll<HTMLElement>('[data-variant-trigger]')).find(el => el.getClientRects().length > 0) ?? null
    : document.querySelector<HTMLElement>('.route-variant__item.is-current')
  if (!target) return false
  target.focus({ preventScroll: true })
  const variant = routeVariantGroup(slug).find(item => item.slug === slug)?.variant
  if (variant) announceVariantSwitch(variant.label, variant.note)
  return true
}
