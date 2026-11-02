import type { Directive } from 'vue'

/**
 * v-img-skeleton —— P2-2 图片骨架：只作用于图片槽位，不做整页 / 列表假加载。
 *
 * 用法（写在 <img> 上）：
 *   <img v-img-skeleton …>        // 骨架挂在父元素（图片槽位，如 .trip-card-media）
 *   <img v-img-skeleton.self …>   // 骨架挂在 img 自身（如搜索 82×64 缩略图）
 *
 * - 未加载完成时给槽位加 .is-img-loading，样式层负责 1.2s 呼吸（减弱动效时静止）；
 * - load 后移除；error 后同样移除，交回各处现有的失败态（深色卡底 / 纸色槽底）；
 * - 已命中缓存（complete 且有尺寸）的图片不加骨架，避免闪一下；
 * - 只改 class，不加遮罩层，不拦截点击。
 */
const CLASS = 'is-img-loading'
type State = { target: HTMLElement; src: string; done: () => void }
const states = new WeakMap<HTMLImageElement, State>()

function targetOf(el: HTMLImageElement, self: boolean): HTMLElement | null {
  return self ? el : el.parentElement
}

function arm(el: HTMLImageElement, self: boolean) {
  const target = targetOf(el, self)
  if (!target) return
  const prev = states.get(el)
  if (prev) {
    el.removeEventListener('load', prev.done)
    el.removeEventListener('error', prev.done)
  }
  const done = () => target.classList.remove(CLASS)
  states.set(el, { target, src: el.currentSrc || el.src, done })
  if (el.complete && el.naturalWidth > 0) { done(); return }
  target.classList.add(CLASS)
  el.addEventListener('load', done, { once: true })
  el.addEventListener('error', done, { once: true })
}

export const imgSkeleton: Directive<HTMLImageElement> = {
  mounted(el, binding) { arm(el, !!binding.modifiers.self) },
  updated(el, binding) {
    const state = states.get(el)
    if (state && state.src !== (el.currentSrc || el.src) && !(el.complete && el.naturalWidth > 0)) arm(el, !!binding.modifiers.self)
  },
  beforeUnmount(el) {
    const state = states.get(el)
    if (!state) return
    el.removeEventListener('load', state.done)
    el.removeEventListener('error', state.done)
    state.done()
    states.delete(el)
  },
}
