/**
 * revealRef —— 滚动进入视口时淡入（原 v-reveal 指令的 React 19 ref 回调版）。
 *
 * 用法：
 *   <div ref={revealRef()}>…</div>
 *   <div ref={revealRef(120)}>…</div>
 *
 * 按 delay 缓存稳定回调引用，避免父组件重渲染时反复触发 ref 清理/重建。
 */
let observer: IntersectionObserver | null = null
let supported: boolean | null = null
const SETTLE_MS = 1400
const settledElements = new WeakSet<HTMLElement>()
const callbackCache = new Map<number, (el: HTMLElement | null) => (() => void) | void>()

function settle(el: HTMLElement) {
  const done = () => {
    settledElements.add(el)
    el.classList.remove('reveal', 'in')
    el.style.removeProperty('--reveal-delay')
  }
  const delay = parseFloat(el.style.getPropertyValue('--reveal-delay')) || 0
  window.setTimeout(done, SETTLE_MS + delay)
}

function show(el: HTMLElement, instant = false) {
  if (instant) {
    el.style.transition = 'none'
    el.classList.add('in')
    void el.offsetWidth
    el.style.removeProperty('transition')
  } else {
    el.classList.add('in')
  }
  settle(el)
}

function getObserver(): IntersectionObserver | null {
  if (supported === false) return null
  if (observer) return observer
  if (typeof IntersectionObserver === 'undefined') {
    supported = false
    return null
  }
  supported = true
  observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement
        const above = !entry.isIntersecting && entry.boundingClientRect.bottom <= 0
        if (!entry.isIntersecting && !above) continue
        observer?.unobserve(el)
        show(el, above)
      }
    },
    { rootMargin: '0px 0px 8% 0px', threshold: 0 },
  )
  return observer
}

export function revealRef(delay = 0): (el: HTMLElement | null) => (() => void) | void {
  const cached = callbackCache.get(delay)
  if (cached) return cached

  const cb = (el: HTMLElement | null) => {
    if (!el || settledElements.has(el)) return
    el.classList.add('reveal')
    if (delay) el.style.setProperty('--reveal-delay', `${delay}ms`)

    const io = getObserver()
    if (io) io.observe(el)
    else el.classList.add('in')

    return () => {
      observer?.unobserve(el)
    }
  }
  callbackCache.set(delay, cb)
  return cb
}
