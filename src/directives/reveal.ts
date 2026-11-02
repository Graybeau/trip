import type { Directive } from 'vue'

/**
 * v-reveal —— 滚动进入视口时淡入。
 *
 * 用法：
 *   <div v-reveal>…</div>
 *   <div v-reveal="120">…</div>   // 120ms 过渡延迟（只作用于淡入本身，不拖慢之后的 hover）
 *
 * 全局共用一个 IntersectionObserver；元素一旦露出即取消监听，不会越滚越慢。
 * - 提前一点触发（视口底部下方 8%），淡入在元素真正进入视线时已经开始，不会「啪」地弹出；
 * - 初始化时已在视口上方（如带锚点直达）的元素直接显示，不留透明空洞；
 * - 淡入结束后移除 reveal / in，让元素自己的 hover 过渡（阴影、边框）重新生效；
 * - 不支持 IO 或打印时，样式层会保证内容始终可见；兜底计时器保证任何情况下都不会一直透明。
 */
let observer: IntersectionObserver | null = null
let supported: boolean | null = null
const SETTLE_MS = 1400

function settle(el: HTMLElement) {
  const done = () => {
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
    (entries) => {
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

export const reveal: Directive<HTMLElement, number | undefined> = {
  mounted(el, binding) {
    el.classList.add('reveal')
    if (binding.value) el.style.setProperty('--reveal-delay', `${binding.value}ms`)

    const io = getObserver()
    if (io) io.observe(el)
    else el.classList.add('in')
  },
  unmounted(el) {
    observer?.unobserve(el)
  },
}
