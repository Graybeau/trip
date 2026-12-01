import { useEffect, useLayoutEffect, useRef, useState } from 'react'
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
 */
export function useScrollSpy(ids: string[], options: ScrollSpyOptions = {}) {
  const [active, setActive] = useState('')
  const idsKey = ids.join('|')
  const optionsRef = useRef(options)
  const idsRef = useRef(ids)
  useLayoutEffect(() => {
    optionsRef.current = options
    idsRef.current = ids
  })

  useEffect(() => {
    const state = new Map<string, SpyState>()
    let atEnd = false
    let leadIn = false
    let observers: IntersectionObserver[] = []
    let resizeTimer = 0

    function compute() {
      const list = idsRef.current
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
      setActive(prev => (prev === current ? prev : current))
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
      const opts = optionsRef.current
      const elements = idsRef.current
        .map(id => document.getElementById(id))
        .filter((el): el is HTMLElement => !!el)
      if (!elements.length) {
        compute()
        return
      }
      const line = Math.max(0, Math.round(opts.line ? opts.line(elements[0]!) : anchorOffset() + 8))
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

      const end = opts.endId ? document.getElementById(opts.endId) : null
      if (end) {
        const endIo = new IntersectionObserver(([entry]) => {
          atEnd = !!entry?.isIntersecting
          compute()
        }, { rootMargin: '0px 0px 4px 0px' })
        endIo.observe(end)
        observers.push(endIo)
      }

      if (opts.leadRatio) {
        const leadIo = new IntersectionObserver(([entry]) => {
          leadIn = !!entry && (entry.isIntersecting || entry.boundingClientRect.top < 0)
          compute()
        }, { rootMargin: `0px 0px -${Math.round((1 - opts.leadRatio) * 100)}% 0px` })
        leadIo.observe(elements[0]!)
        observers.push(leadIo)
      }
    }

    function onResize() {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(setup, 150)
    }

    setup()
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      teardown()
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
    }
  }, [idsKey])

  return active
}
