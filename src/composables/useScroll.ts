import { onMounted, onUnmounted, ref, type Ref } from 'vue'

type FrameCallback = () => void

/**
 * 全局只挂一次 scroll / resize，用 rAF 合并到每帧最多执行一次。
 * 多个组件订阅也不会重复绑定事件。
 */
const callbacks = new Set<FrameCallback>()
let ticking = false
let bound = false

function flush() {
  ticking = false
  for (const cb of callbacks) cb()
}

function schedule() {
  if (ticking) return
  ticking = true
  requestAnimationFrame(flush)
}

function subscribe(cb: FrameCallback) {
  callbacks.add(cb)
  if (!bound) {
    bound = true
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
  }
  return () => {
    callbacks.delete(cb)
  }
}

/** 订阅每帧最多一次的滚动 / 尺寸变化回调（挂载即执行一次） */
export function useScrollFrame(cb: FrameCallback) {
  let off: (() => void) | null = null
  onMounted(() => {
    cb()
    off = subscribe(cb)
  })
  onUnmounted(() => off?.())
}

/** 滚动超过阈值时返回 true（只跨越阈值那一刻才触发响应式更新） */
export function useScrollTrigger(threshold: number) {
  const active = ref(false)
  let off: (() => void) | null = null

  const sync = () => {
    const next = window.scrollY > threshold
    if (next !== active.value) active.value = next
  }

  onMounted(() => {
    sync()
    off = subscribe(sync)
  })
  onUnmounted(() => off?.())

  return active
}

/**
 * 元素越过视口顶部后返回 true（用于首屏之后才浮出的吸顶栏）。
 * P2-16：改用 IntersectionObserver，不再每帧读 getBoundingClientRect。
 */
export function useScrolledPast(target: Ref<HTMLElement | null>) {
  const passed = ref(false)
  let io: IntersectionObserver | null = null

  onMounted(() => {
    const element = target.value
    if (!element || typeof IntersectionObserver === 'undefined') return
    io = new IntersectionObserver(([entry]) => {
      if (!entry) return
      const next = !entry.isIntersecting && entry.boundingClientRect.top <= 0
      if (next !== passed.value) passed.value = next
    })
    io.observe(element)
  })
  onUnmounted(() => io?.disconnect())

  return passed
}

/**
 * 元素顶部进入视口某一比例以上（或已整体滚过）时返回 true。
 * 例：ratio = .5 → 元素顶部到达视口中线即为 true。
 */
export function useReachedRatio(id: string, ratio: number) {
  const reached = ref(false)
  let io: IntersectionObserver | null = null

  onMounted(() => {
    const element = document.getElementById(id)
    if (!element || typeof IntersectionObserver === 'undefined') return
    io = new IntersectionObserver(([entry]) => {
      if (!entry) return
      const next = entry.isIntersecting || entry.boundingClientRect.top < 0
      if (next !== reached.value) reached.value = next
    }, { rootMargin: `0px 0px -${Math.round((1 - ratio) * 100)}% 0px` })
    io.observe(element)
  })
  onUnmounted(() => io?.disconnect())

  return reached
}

/**
 * 阅读进度条：直接写 transform，不走响应式，滚动时零 VDOM 开销。
 */
export function useScrollProgress(bar: Ref<HTMLElement | null>) {
  let max = 0
  let off: (() => void) | null = null
  let ro: ResizeObserver | null = null

  const measure = () => {
    max = document.documentElement.scrollHeight - window.innerHeight
  }

  const paint = () => {
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
    if (bar.value) bar.value.style.transform = `scaleX(${ratio})`
  }

  onMounted(() => {
    measure()
    paint()
    off = subscribe(paint)
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(() => {
        measure()
        paint()
      })
      ro.observe(document.body)
    }
  })

  onUnmounted(() => {
    off?.()
    ro?.disconnect()
  })
}

/** 尊重「减少动态效果」偏好 */
export function scrollToTop() {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

/**
 * P1-14：锚点偏移单一来源。
 * CSS 在 .trip-page 上定义 --nav-h（吸顶导航高）与 --anchor-gap（安全留白），
 * scroll-margin-top、scrollToId、路由 scrollBehavior、滚动高亮阈值都从这里读，保证落点一致。
 */
function readPx(style: CSSStyleDeclaration, name: string) {
  const value = parseFloat(style.getPropertyValue(name))
  return Number.isFinite(value) ? value : 0
}

export function anchorOffset() {
  if (typeof window === 'undefined') return 72
  const root = document.querySelector<HTMLElement>('.trip-page') ?? document.documentElement
  const style = getComputedStyle(root)
  const total = readPx(style, '--nav-h') + readPx(style, '--anchor-gap')
  return total > 0 ? total : 72
}

/** 某个锚点元素实际的顶部留白：优先用它自己的 scroll-margin-top（如移动端日卡还要让出天数条） */
export function anchorOffsetFor(el: Element | null) {
  if (!el) return anchorOffset()
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop)
  return Number.isFinite(margin) && margin > 0 ? margin : anchorOffset()
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/** 滚到页面内锚点，预留吸顶导航高度，避免标题被挡住 */
export function scrollToId(id: string, offset?: number) {
  const el = document.getElementById(id.replace(/^#/, ''))
  if (!el) return
  const top = window.scrollY + el.getBoundingClientRect().top - (offset ?? anchorOffsetFor(el))
  window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}
