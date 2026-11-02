import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { anchorOffset } from './useScroll'

type SpyState = 'in' | 'passed' | 'ahead'

interface ScrollSpyOptions {
  /** 判定线距视口顶部的距离（px），默认 = 锚点偏移 + 8，与点击落点一致 */
  line?: (first: HTMLElement) => number
  /** 页底标记元素 id：它进入视口即强制高亮最后一项（最后一节通常到不了判定线） */
  endId?: string
  /** 第一项还没到判定线、但顶部已进入视口上部该比例时，提前高亮第一项 */
  leadRatio?: number
}

/**
 * P2-16：滚动高亮只用 IntersectionObserver。
 *
 * 根区域收窄成判定线上的 1px 横条：
 *   - 与横条相交的区块 = 当前区块；
 *   - 不相交时用 entry.boundingClientRect 记下它在线上方（passed）还是下方（ahead）；
 *   - 当前项 = 最后一个 in / passed 的区块，等价于「顶部已越过判定线的最后一节」。
 * 只有跨越判定线 / 页底标记时才回调，滚动过程中不读布局。
 */
export function useScrollSpy(ids: () => string[], options: ScrollSpyOptions = {}) {
  const active = ref('')
  const state = new Map<string, SpyState>()
  let atEnd = false
  let leadIn = false
  let observers: IntersectionObserver[] = []
  let resizeTimer = 0

  function compute() {
    const list = ids()
    let current = ''
    if (atEnd && list.length) {
      current = list[list.length - 1]!
    } else {
      for (const id of list) {
        const s = state.get(id)
        if (s === 'in' || s === 'passed') current = id
      }
      if (!current && leadIn && list.length) current = list[0]!
    }
    if (current !== active.value) active.value = current
  }

  function teardown() {
    observers.forEach(io => io.disconnect())
    observers = []
    state.clear()
    atEnd = false
    leadIn = false
  }

  function setup() {
    teardown()
    if (typeof IntersectionObserver === 'undefined') return
    const elements = ids()
      .map(id => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el)
    if (!elements.length) {
      compute()
      return
    }
    const line = Math.max(0, Math.round(options.line ? options.line(elements[0]!) : anchorOffset() + 8))
    const below = Math.max(0, window.innerHeight - line - 1)

    const spy = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).id
        state.set(id, entry.isIntersecting ? 'in' : entry.boundingClientRect.top < line ? 'passed' : 'ahead')
      }
      compute()
    }, { rootMargin: `-${line}px 0px -${below}px 0px` })
    elements.forEach(el => spy.observe(el))
    observers.push(spy)

    const end = options.endId ? document.getElementById(options.endId) : null
    if (end) {
      const endIo = new IntersectionObserver(([entry]) => {
        atEnd = !!entry?.isIntersecting
        compute()
      }, { rootMargin: '0px 0px 4px 0px' })
      endIo.observe(end)
      observers.push(endIo)
    }

    if (options.leadRatio) {
      const leadIo = new IntersectionObserver(([entry]) => {
        leadIn = !!entry && (entry.isIntersecting || entry.boundingClientRect.top < 0)
        compute()
      }, { rootMargin: `0px 0px -${Math.round((1 - options.leadRatio) * 100)}% 0px` })
      leadIo.observe(elements[0]!)
      observers.push(leadIo)
    }
  }

  /** 视口高度变化会改变判定线对应的 rootMargin，防抖后重建 */
  function onResize() {
    window.clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(setup, 150)
  }

  onMounted(() => {
    setup()
    window.addEventListener('resize', onResize, { passive: true })
  })
  watch(() => ids().join('|'), async () => {
    await nextTick()
    setup()
  })
  onUnmounted(() => {
    teardown()
    window.clearTimeout(resizeTimer)
    window.removeEventListener('resize', onResize)
  })

  return active
}
