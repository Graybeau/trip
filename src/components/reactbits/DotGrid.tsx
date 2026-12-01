import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '@/composables/useScroll'

interface DotGridProps {
  /** 点半径（CSS 像素） */
  dotSize?: number
  /** 点间距（CSS 像素） */
  gap?: number
  /** 鼠标影响半径（CSS 像素） */
  proximity?: number
  /** 交互强度倍率（驱动位移与涟漪） */
  strength?: number
  /** 载入时是否从中心荡开入场 */
  intro?: boolean
  className?: string
}

interface Dot {
  x: number
  y: number
  ox: number
  oy: number
  vx: number
  vy: number
  energy: number
  appear: number
}

const smootherstep = (value: number) => {
  const t = Math.min(1, Math.max(0, value))
  return t * t * t * (t * (t * 6 - 15) + 10)
}
const backOut = (value: number) => {
  const s = 1.9
  const t = value - 1
  return 1 + (s + 1) * t * t * t + s * t * t
}

/**
 * React Bits `DotGrid` 的轻量本地适配（TS + Tailwind 契约）：
 * Canvas 2D + 弹簧近似，鼠标划过带动点阵、驻留持续发光、点击涟漪；载入时从中心荡开入场。
 * 与官方一致把可调细节暴露为 props；静止/无鼠标时仍是完整可见的点阵。
 * 只在精确指针且非减少动效时运行动画；触控、键盘、打印呈现静态终态。
 */
export function DotGrid({
  dotSize = 1.4,
  gap = 24,
  proximity = 260,
  strength = 1,
  intro = true,
  className,
}: DotGridProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const printQuery = window.matchMedia('print')
    let dots: Dot[] = []
    let width = 0
    let height = 0
    let frame = 0
    let previous = 0
    let visible = true
    let pointerX = 0
    let pointerY = 0
    let pointerVX = 0
    let pointerVY = 0
    let pointerTime = 0
    let pointerInside = false
    let presence = 0
    let introStart: number | null = null
    const shocks: Array<{ x: number; y: number; start: number }> = []

    function animated() {
      return finePointer.matches && !motionQuery.matches && !printQuery.matches && !prefersReducedMotion()
    }

    function resize() {
      const rect = canvas!.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas!.width = Math.round(width * ratio)
      canvas!.height = Math.round(height * ratio)
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0)

      const startX = (width % gap) / 2 + gap / 2
      const startY = (height % gap) / 2 + gap / 2
      const cols = Math.max(1, Math.ceil(width / gap))
      const rows = Math.max(1, Math.ceil(height / gap))
      dots = []
      for (let row = -1; row <= rows; row++) {
        for (let col = -1; col <= cols; col++) {
          dots.push({
            x: startX + col * gap,
            y: startY + row * gap,
            ox: 0,
            oy: 0,
            vx: 0,
            vy: 0,
            energy: 0,
            appear: 1,
          })
        }
      }
      render()
    }

    function colors() {
      const style = getComputedStyle(document.documentElement)
      return {
        base: style.getPropertyValue('--ink-4').trim() || '#8b8378',
        active: style.getPropertyValue('--accent').trim() || '#ad412c',
      }
    }

    function render() {
      ctx!.clearRect(0, 0, width, height)
      const { base, active } = colors()
      const radius = dotSize
      ctx!.fillStyle = base
      ctx!.globalAlpha = 0.44
      for (const dot of dots) {
        if (dot.appear <= 0.01) continue
        ctx!.beginPath()
        ctx!.arc(dot.x + dot.ox, dot.y + dot.oy, radius * dot.appear, 0, Math.PI * 2)
        ctx!.fill()
      }
      if (!pointerInside || presence < 0.01) {
        ctx!.globalAlpha = 1
        return
      }
      const glowRadius = Math.max(1, proximity)
      ctx!.fillStyle = active
      for (const dot of dots) {
        const distance = Math.hypot(dot.x + dot.ox - pointerX, dot.y + dot.oy - pointerY)
        if (distance >= glowRadius) continue
        const glow = Math.max(dot.energy, smootherstep(1 - distance / glowRadius) * 0.55 * presence)
        if (glow <= 0.02) continue
        ctx!.globalAlpha = Math.min(0.82, glow * 0.9)
        ctx!.beginPath()
        ctx!.arc(dot.x + dot.ox, dot.y + dot.oy, radius * dot.appear * (1 + glow * 0.9), 0, Math.PI * 2)
        ctx!.fill()
      }
      ctx!.globalAlpha = 1
    }

    function settle() {
      if (frame || !visible || !animated()) return
      previous = performance.now()
      frame = requestAnimationFrame(tick)
    }

    function tick(now: number) {
      frame = 0
      const dt = Math.min(0.032, Math.max(0.001, (now - previous) / 1000))
      previous = now
      let moving = false
      const speed = Math.hypot(pointerVX, pointerVY)
      const drive = pointerInside ? Math.min(46, speed * 0.03) * strength : 0
      const radius = Math.max(1, proximity)
      const reach = Math.hypot(width, height) / 2
      const introAge = introStart === null ? Infinity : (now - introStart) / 1000
      const introFront = introAge * reach * 1.6
      const introBand = gap * 5
      const activeShocks = shocks.filter(shock => now - shock.start < 720)

      for (const dot of dots) {
        let fx = 0
        let fy = 0
        let energy = 0
        const dx = dot.x + dot.ox - pointerX
        const dy = dot.y + dot.oy - pointerY
        const distance = Math.hypot(dx, dy)
        if (distance < radius && drive > 0) {
          const falloff = smootherstep(1 - distance / radius)
          fx = (pointerVX / Math.max(speed, 1)) * drive * falloff
          fy = (pointerVY / Math.max(speed, 1)) * drive * falloff
          energy = falloff * 0.9
        }
        for (const shock of activeShocks) {
          const sx = dot.x - shock.x
          const sy = dot.y - shock.y
          const distanceToShock = Math.hypot(sx, sy) || 1
          const front = ((now - shock.start) / 720) * radius
          const band = Math.abs(distanceToShock - front)
          if (band < 34) {
            const pulse = (1 - band / 34) * (1 - (now - shock.start) / 720)
            fx += (sx / distanceToShock) * pulse * 210 * strength
            fy += (sy / distanceToShock) * pulse * 210 * strength
            energy = Math.max(energy, pulse)
          }
        }

        dot.vx = (dot.vx + fx * dt) * 0.86
        dot.vy = (dot.vy + fy * dt) * 0.86
        dot.ox += dot.vx * dt * 12
        dot.oy += dot.vy * dt * 12
        dot.ox *= 0.91
        dot.oy *= 0.91
        dot.energy += (energy - dot.energy) * Math.min(1, dt * 10)

        if (introStart !== null) {
          const dist = Math.hypot(dot.x - width / 2, dot.y - height / 2)
          const raw = Math.min(1, Math.max(0, (introFront - dist) / introBand))
          dot.appear = raw >= 1 ? 1 : Math.max(0, backOut(Math.max(0, raw)))
          energy = Math.max(energy, Math.sin(raw * Math.PI) * 0.6)
          dot.energy = Math.max(dot.energy, energy)
        }

        if (Math.abs(dot.ox) > 0.2 || Math.abs(dot.oy) > 0.2 || dot.energy > 0.02 || dot.appear < 0.99) moving = true
      }

      presence += ((pointerInside ? 1 : 0) - presence) * (1 - Math.exp(-dt / 0.2))
      if (Math.abs((pointerInside ? 1 : 0) - presence) > 0.002) moving = true
      pointerVX *= 0.82
      pointerVY *= 0.82
      if (shocks.length) shocks.splice(0, shocks.length - activeShocks.length)
      if (introStart !== null && introFront > reach + introBand) introStart = null
      render()
      if (moving || activeShocks.length || introStart !== null) frame = requestAnimationFrame(tick)
    }

    function onMove(event: PointerEvent) {
      if (!animated()) return
      const rect = canvas!.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height
      if (inside && pointerInside) {
        const elapsed = Math.max(8, event.timeStamp - pointerTime) / 1000
        pointerVX += ((x - pointerX) / elapsed - pointerVX) * 0.6
        pointerVY += ((y - pointerY) / elapsed - pointerVY) * 0.6
      } else {
        pointerVX = 0
        pointerVY = 0
      }
      pointerX = x
      pointerY = y
      pointerTime = event.timeStamp
      pointerInside = inside
      settle()
    }

    function onLeave() {
      pointerInside = false
      pointerVX = 0
      pointerVY = 0
      settle()
    }

    function onLeaveWindow(event: PointerEvent) {
      if (!event.relatedTarget) onLeave()
    }

    function onDown(event: PointerEvent) {
      if (!animated() || event.pointerType !== 'mouse') return
      const rect = canvas!.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return
      shocks.push({ x, y, start: performance.now() })
      if (shocks.length > 4) shocks.shift()
      settle()
    }

    function onVisibility() {
      visible = !document.hidden
      if (visible) settle()
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) settle()
    })
    visibilityObserver.observe(canvas)

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerout', onLeaveWindow)
    window.addEventListener('blur', onLeave)
    document.addEventListener('visibilitychange', onVisibility)
    motionQuery.addEventListener('change', onLeave)
    finePointer.addEventListener('change', onLeave)
    if (intro && animated()) introStart = performance.now()
    resize()
    if (introStart !== null) settle()

    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerout', onLeaveWindow)
      window.removeEventListener('blur', onLeave)
      document.removeEventListener('visibilitychange', onVisibility)
      motionQuery.removeEventListener('change', onLeave)
      finePointer.removeEventListener('change', onLeave)
    }
  }, [dotSize, gap, proximity, strength, intro])

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />
}
