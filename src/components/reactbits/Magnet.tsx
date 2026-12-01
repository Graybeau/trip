import { useRef, useState, type HTMLAttributes, type MouseEvent } from 'react'
import { prefersReducedMotion } from '@/composables/useScroll'
import { cn } from '@/lib/utils'

export interface MagnetProps extends HTMLAttributes<HTMLDivElement> {
  magnetStrength?: number
  padding?: number
  disabled?: boolean
}

/**
 * React Bits `Magnet` pattern (TS + Tailwind v4):
 * Gentle cursor-following pull on fine-pointer desktop controls;
 * automatically inactive on touch devices and when reduced motion is preferred.
 */
export function Magnet({
  magnetStrength = 4,
  padding = 0,
  disabled = false,
  className,
  style,
  children,
  ...props
}: MagnetProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [offset, setOffset] = useState({ x: 0, y: 0, active: false })

  function canAnimate() {
    if (disabled || prefersReducedMotion()) return false
    if (typeof window === 'undefined') return false
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches
  }

  function onMouseMove(event: MouseEvent<HTMLDivElement>) {
    if (!canAnimate() || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    const distX = event.clientX - centerX
    const distY = event.clientY - centerY
    if (Math.abs(distX) > rect.width / 2 + padding || Math.abs(distY) > rect.height / 2 + padding) {
      if (offset.active) setOffset({ x: 0, y: 0, active: false })
      return
    }
    setOffset({
      x: distX / magnetStrength,
      y: distY / magnetStrength,
      active: true,
    })
  }

  function onMouseLeave() {
    if (offset.active) setOffset({ x: 0, y: 0, active: false })
  }

  return (
    <div
      ref={ref}
      data-slot="magnet"
      className={cn('inline-flex items-center justify-center', className)}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      style={{
        transform: offset.active ? `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0)` : undefined,
        transition: offset.active ? 'transform 180ms cubic-bezier(.16, 1, .3, 1)' : 'transform 420ms cubic-bezier(.16, 1, .3, 1)',
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  )
}
