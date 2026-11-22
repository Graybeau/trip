import { computed } from 'vue'
import { useTripData } from '@/composables/useTripData'
import { routeVariantGroup } from '@/data/home'
import { t } from '@/i18n'

/** 选择卡所在容器的锚点 id：Hero 小字链接、路由 hash 切换都指向它 */
export const ROUTE_VARIANT_ID = 'route-variant'

/**
 * 当前路线的 A/B 线（含自己）。少于 2 条（措美、藏南）返回空数组，
 * 选择卡与 Hero 小字链接都据此不渲染。
 */
export function useRouteVariants() {
  const { trip } = useTripData()
  const siblings = computed(() => routeVariantGroup(trip.value.slug))
  const others = computed(() => siblings.value.filter(item => item.slug !== trip.value.slug))
  const enabled = computed(() => siblings.value.length > 1)
  /** 当前这条线自己的 variant（label / note）；没有配对时为 undefined */
  const current = computed(() => siblings.value.find(item => item.slug === trip.value.slug)?.variant)
  /**
   * 「路线总览」区块（#overview，只剩「N 种走法」小字 + 选择卡）是否渲染：线数 ≥ 2。
   * TripOverview、DaySection 里 RouteSwitch 的兜底都读这一个值；单线路线整块不渲染。
   */
  const hasOverview = computed(() => enabled.value)
  return { siblings, others, enabled, current, hasOverview }
}

/**
 * 点选择卡换线后的收尾：TripView 重建页面后把焦点放到新的选中卡并播报，
 * 取代这种进入方式下的 focusMainContent；其它进入方式（首页、后退、直接打开）不受影响。
 * 只记目标 slug 和时间戳——导航被取消 / 失败时过期自动作废，不会误伤之后的进入。
 */
const PENDING_TTL_MS = 8000
/** 换线从哪里发起：总览选择卡 / 每日行程的触发按钮；决定换完后焦点落在哪 */
export type VariantSwitchSource = 'overview' | 'days'
let pending: { slug: string; at: number; source: VariantSwitchSource } | null = null

export function markVariantSwitch(slug: string, source: VariantSwitchSource = 'overview') {
  pending = { slug, at: Date.now(), source }
}

/** 命中返回发起来源，否则 null */
export function consumeVariantSwitch(slug: string | undefined): VariantSwitchSource | null {
  const hit = !!pending && !!slug && pending.slug === slug && Date.now() - pending.at < PENDING_TTL_MS
  const source = hit ? pending!.source : null
  pending = null
  return source
}

let liveRegion: HTMLElement | null = null

/** 常驻 aria-live 隐藏区（页面随 slug 重建，所以挂在 body 上，朗读不会因节点被替换而丢失） */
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

/**
 * 换线完成后的收尾：焦点放到新页面对应的控件（不滚动，位置交给 scrollBehavior），
 * 并播报「已切换到 B 线 · 成都集合」。
 * - 来自总览选择卡：新的选中卡 `.route-variant__item.is-current`
 * - 来自每日行程：当前可见的触发按钮（≥1100 左栏「换一条线」，≤1099 天数条「A 线 ▾」）
 * 返回 false 表示没找到目标，调用方回退到默认的 focusMainContent。
 */
export function finishVariantSwitch(slug: string | undefined, source: VariantSwitchSource = 'overview') {
  if (typeof document === 'undefined' || !slug) return false
  let target: HTMLElement | null = null
  if (source === 'days') {
    target = Array.from(document.querySelectorAll<HTMLElement>('[data-variant-trigger]')).find(el => el.getClientRects().length > 0) ?? null
  } else {
    target = document.querySelector<HTMLElement>('.route-variant__item.is-current')
  }
  if (!target) return false
  target.focus({ preventScroll: true })
  const variant = routeVariantGroup(slug).find(item => item.slug === slug)?.variant
  if (variant) announceVariantSwitch(variant.label, variant.note)
  return true
}
