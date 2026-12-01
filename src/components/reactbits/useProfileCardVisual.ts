import { useEffect, type RefObject } from 'react'

export interface ProfileVisualOptions {
  /** 最大倾斜角（度） */
  tiltStrength?: number
  /** 手机端陀螺仪倾斜灵敏度（官方 mobileTiltSensitivity） */
  mobileSensitivity?: number
}

type OrientationPermission = { requestPermission?: () => Promise<PermissionState> }

/**
 * ProfileCard 倾斜反馈（本地适配）：只保留 rotateX/rotateY 两个变量，
 * 不再绘制全息箔带 / 光斑 / 闪烁，避免 hover 时的大面积重绘与 gain 抖动。
 * 桌面：鼠标指针驱动；手机/触控：官方 enableMobileTilt 同款 deviceorientation，
 * iOS 13+ 首次点击请求权限。reduced-motion 下彻底关闭倾斜（静态终态）。
 */
export function useProfileCardVisual<T extends HTMLElement>(
  ref: RefObject<T | null>,
  { tiltStrength = 8, mobileSensitivity = 5 }: ProfileVisualOptions = {},
) {
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const x = { p: 0, v: 0, target: 0 }, y = { p: 0, v: 0, target: 0 }
    let raf = 0, last = 0, slowUntil = 0

    const write = () => {
      if (reduce) return
      const st = root.style
      st.setProperty('--pc-rotate-x', `${(y.p * tiltStrength).toFixed(3)}deg`)
      st.setProperty('--pc-rotate-y', `${(-x.p * tiltStrength).toFixed(3)}deg`)
    }
    const frame = (now: number) => {
      raf = 0
      const dt = Math.min(0.05, (now - last) / 1000 || 0)
      last = now
      const steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps
      const slow = now < slowUntil
      const stiffness = slow ? 24 : 120, damping = slow ? 9 : 16
      for (let i = 0; i < steps; i++) {
        for (const a of [x, y]) { const acc = (a.target - a.p) * stiffness - a.v * damping; a.v += acc * h; a.p += a.v * h }
      }
      write()
      if (Math.abs(x.target - x.p) > 0.001 || Math.abs(y.target - y.p) > 0.001) raf = requestAnimationFrame(frame)
    }
    const wake = () => { if (!reduce && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }

    let touchId: number | null = null
    const aimAt = (event: PointerEvent) => {
      const b = root.getBoundingClientRect()
      if (!b.width || !b.height) return
      x.target = Math.max(-1, Math.min(1, ((event.clientX - b.left) / b.width) * 2 - 1))
      y.target = Math.max(-1, Math.min(1, ((event.clientY - b.top) / b.height) * 2 - 1))
      wake()
    }
    const release = () => { x.target = 0; y.target = 0; wake() }
    const onEnter = (event: PointerEvent) => { if (event.pointerType === 'mouse') aimAt(event) }
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || event.pointerId === touchId) aimAt(event)
    }
    const onLeave = (event: PointerEvent) => { if (event.pointerType === 'mouse') release() }
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return
      touchId = event.pointerId
      aimAt(event)
    }
    const onUp = (event: PointerEvent) => {
      if (event.pointerId !== touchId) return
      touchId = null
      release()
    }

    let listening = false
    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta == null || event.gamma == null) return
      x.target = Math.max(-1, Math.min(1, (event.gamma * mobileSensitivity) / 150))
      y.target = Math.max(-1, Math.min(1, ((event.beta - 20) * mobileSensitivity) / 150))
      wake()
    }
    const listenOrientation = () => {
      if (listening || reduce) return
      listening = true
      window.addEventListener('deviceorientation', onOrientation)
    }
    const requestMotion = () => {
      const Motion = window.DeviceOrientationEvent as unknown as OrientationPermission | undefined
      if (Motion && typeof Motion.requestPermission === 'function') {
        Motion.requestPermission?.()
          .then(state => { if (state === 'granted') listenOrientation() })
          .catch(() => {})
      } else {
        listenOrientation()
      }
    }

    root.addEventListener('pointerenter', onEnter)
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerleave', onLeave)
    root.addEventListener('pointerdown', onDown)
    root.addEventListener('pointerup', onUp)
    root.addEventListener('pointercancel', onUp)
    root.addEventListener('click', requestMotion)
    // 轻微入场倾斜回弹（无箔光/无闪烁）；reduced-motion 下保持静态。
    if (!reduce) {
      x.p = 0.62
      y.p = -0.55
      slowUntil = performance.now() + 1400
      write()
      wake()
    }
    const Motion = window.DeviceOrientationEvent as unknown as OrientationPermission | undefined
    if (!Motion || typeof Motion.requestPermission !== 'function') listenOrientation()

    return () => {
      cancelAnimationFrame(raf)
      root.removeEventListener('pointerenter', onEnter)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerleave', onLeave)
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('pointerup', onUp)
      root.removeEventListener('pointercancel', onUp)
      root.removeEventListener('click', requestMotion)
      window.removeEventListener('deviceorientation', onOrientation)
    }
  }, [ref, tiltStrength, mobileSensitivity])
}
