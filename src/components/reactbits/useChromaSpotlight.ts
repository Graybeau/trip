import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

export interface ChromaSpotlightOptions {
  /** 跟随阻尼（秒） */
  damping?: number
  /** 离开后褪色秒数 */
  fadeOut?: number
}

/**
 * React Bits `ChromaGrid` 聚光算法（官方源码适配）抽成可复用 hook：
 * 在容器上写 --chroma-x/y/power，并把聚光中心换算到每个 [data-chroma-area]
 * 的局部坐标 --chroma-ox/oy，供 CSS radial-gradient mask 做「灰度底 + 彩色聚光」。
 * 双层 img 由调用方渲染；本 hook 只负责坐标与 power。
 * reduced-motion 下聚光直接到位不插值；触控无 hover 时保持静态。
 */
export function useChromaSpotlight<T extends HTMLElement>(
  ref: RefObject<T | null>,
  { damping = 0.2, fadeOut = 0.6 }: ChromaSpotlightOptions = {},
) {
  const placeRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    const root = ref.current
    if (!root) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const state = { x: -9999, y: -9999, tx: -9999, ty: -9999, power: 0, target: 0, primed: false }
    let raf = 0
    let last = 0

    const place = () => {
      const box = root.getBoundingClientRect()
      root.querySelectorAll<HTMLElement>('[data-chroma-area]').forEach(node => {
        const rect = node.getBoundingClientRect()
        node.style.setProperty('--chroma-ox', `${rect.left - box.left}px`)
        node.style.setProperty('--chroma-oy', `${rect.top - box.top}px`)
      })
    }
    placeRef.current = place

    const frame = (now: number) => {
      raf = 0
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
      last = now
      const follow = reduce ? 1 : 1 - Math.exp(-dt / Math.max(0.01, damping * 0.32))
      state.x += (state.tx - state.x) * follow
      state.y += (state.ty - state.y) * follow
      const fade = reduce ? 1 : 1 - Math.exp(-dt / Math.max(0.01, fadeOut * 0.35))
      state.power += (state.target - state.power) * fade
      root.style.setProperty('--chroma-x', `${state.x}px`)
      root.style.setProperty('--chroma-y', `${state.y}px`)
      root.style.setProperty('--chroma-power', state.power.toFixed(4))
      const settled = Math.abs(state.tx - state.x) < 0.1 && Math.abs(state.ty - state.y) < 0.1 && Math.abs(state.target - state.power) < 0.002
      if (settled) {
        state.power = state.target
        root.style.setProperty('--chroma-power', state.power.toFixed(4))
        last = 0
      } else {
        raf = requestAnimationFrame(frame)
      }
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(frame) }
    const onMove = (event: PointerEvent) => {
      const box = root.getBoundingClientRect()
      state.tx = event.clientX - box.left
      state.ty = event.clientY - box.top
      if (!state.primed || state.power < 0.02) {
        state.x = state.tx
        state.y = state.ty
        state.primed = true
      }
      state.target = 1
      wake()
    }
    const onLeave = () => { state.target = 0; wake() }

    const ro = new ResizeObserver(place)
    ro.observe(root)
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerdown', onMove)
    root.addEventListener('pointerleave', onLeave)
    root.addEventListener('pointercancel', onLeave)
    place()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerdown', onMove)
      root.removeEventListener('pointerleave', onLeave)
      root.removeEventListener('pointercancel', onLeave)
      placeRef.current = null
    }
  }, [ref, damping, fadeOut])

  useLayoutEffect(() => { placeRef.current?.() })
}
