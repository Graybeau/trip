import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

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
  const cbRef = useRef(cb)
  useLayoutEffect(() => {
    cbRef.current = cb
  })
  useEffect(() => {
    const run = () => cbRef.current()
    run()
    return subscribe(run)
  }, [])
}

/** 滚动超过阈值时返回 true（只跨越阈值那一刻才触发状态更新） */
export function useScrollTrigger(threshold: number) {
  const [active, setActive] = useState(false)

  useEffect(() => {
    const sync = () => {
      const next = window.scrollY > threshold
      setActive(prev => (prev === next ? prev : next))
    }
    sync()
    return subscribe(sync)
  }, [threshold])

  return active
}

/**
 * 元素越过视口顶部后返回 true（用于首屏之后才浮出的吸顶栏）。
 * P2-16：改用 IntersectionObserver，不再每帧读 getBoundingClientRect。
 */
export function useScrolledPast(target: RefObject<HTMLElement | null>) {
  const [passed, setPassed] = useState(false)

  useEffect(() => {
    const element = target.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => {
      if (!entry) return
      const next = !entry.isIntersecting && entry.boundingClientRect.top <= 0
      setPassed(prev => (prev === next ? prev : next))
    })
    io.observe(element)
    return () => io.disconnect()
  }, [target])

  return passed
}

/**
 * 详情页吸顶导航 / 底部价格栏的显隐：每次都按 `scrollY > 首屏底部 - 导航高` 现算，不依赖 IntersectionObserver 的「跨越」事件。
 */
export function useHeroPassed(target: RefObject<HTMLElement | null> | (() => HTMLElement | null)) {
  const [passed, setPassed] = useState(false)
  const targetRef = useRef(target)
  useLayoutEffect(() => {
    targetRef.current = target
  })

  useEffect(() => {
    const timers: number[] = []
    const events = ['scrollend', 'hashchange', 'popstate', 'pageshow', 'load'] as const

    const sync = () => {
      const getter = targetRef.current
      const element = typeof getter === 'function' ? getter() : getter.current
      if (!element) return
      const root = document.querySelector<HTMLElement>('.trip-page') ?? document.documentElement
      const navHeight = readPx(getComputedStyle(root), '--nav-h') || 56
      const heroBottom = window.scrollY + element.getBoundingClientRect().top
      const next = window.scrollY > heroBottom - navHeight
      setPassed(prev => (prev === next ? prev : next))
    }

    sync()
    const off = subscribe(sync)
    for (const name of events) window.addEventListener(name, sync, { passive: true })
    for (const delay of [0, 120, 400, 1000]) timers.push(window.setTimeout(sync, delay))

    return () => {
      off()
      for (const name of events) window.removeEventListener(name, sync)
      timers.forEach(id => window.clearTimeout(id))
    }
  }, [])

  return passed
}

/**
 * 阅读进度条：直接写 transform，不走响应式，滚动时零 VDOM 开销。
 */
export function useScrollProgress() {
  const barRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let max = 0
    const measure = () => {
      max = document.documentElement.scrollHeight - window.innerHeight
    }
    const paint = () => {
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      const el = barRef.current
      if (el) el.style.transform = `scaleX(${ratio})`
    }

    measure()
    paint()
    const off = subscribe(paint)
    let ro: ResizeObserver | null = null
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(() => {
        measure()
        paint()
      })
      ro.observe(document.body)
    }

    return () => {
      off()
      ro?.disconnect()
    }
  }, [])

  return barRef
}

/** 尊重「减少动态效果」偏好 */
export function scrollToTop() {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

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
