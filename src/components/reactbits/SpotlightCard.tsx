import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { prefersReducedMotion } from '@/composables/useScroll'
import { cn } from '@/lib/utils'

/**
 * React Bits `SpotlightCard` pattern (TS + Tailwind v4):
 * Tracks cursor coordinates on desktop fine pointers with requestAnimationFrame throttling
 * and renders a non-blocking radial glow overlay without scaling child images.
 */
export function useSpotlight() {
  const ref = useRef<HTMLElement | null>(null)
  const frameRef = useRef(0)
  const pendingRef = useRef({ x: 0, y: 0 })
  const [pos, setPos] = useState({ x: 0, y: 0, active: false })

  useEffect(() => {
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
    }
  }, [])

  function onMouseMove(event: MouseEvent<HTMLElement>) {
    if (prefersReducedMotion()) return
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    pendingRef.current = {
      x: Math.round(event.clientX - rect.left),
      y: Math.round(event.clientY - rect.top),
    }
    if (frameRef.current) return
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0
      setPos({ ...pendingRef.current, active: true })
    })
  }

  function onMouseLeave() {
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = 0
    }
    setPos(prev => (prev.active ? { ...prev, active: false } : prev))
  }

  return {
    ref,
    pos,
    handlers: {
      onMouseMove,
      onMouseLeave,
    },
  }
}

export function SpotlightOverlay({
  x,
  y,
  active,
  spotlightColor = 'rgba(228, 184, 99, 0.16)',
  radius = 220,
  className,
}: {
  x: number
  y: number
  active: boolean
  spotlightColor?: string
  radius?: number
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 z-1 rounded-[inherit] transition-opacity duration-300 motion-reduce:hidden print:hidden',
        active ? 'opacity-100' : 'opacity-0',
        className,
      )}
      style={{
        background: `radial-gradient(${radius}px circle at ${x}px ${y}px, ${spotlightColor}, transparent 70%)`,
      }}
    />
  )
}
