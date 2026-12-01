import type { CSSProperties, HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface FadeContentProps extends HTMLAttributes<HTMLDivElement> {
  blur?: boolean
  durationMs?: number
  delayMs?: number
}

/**
 * React Bits `FadeContent` pattern (TS + Tailwind v4):
 * Lightweight opacity + optional soft blur reveal without layout shift,
 * disabled automatically under `prefers-reduced-motion: reduce` and print media.
 */
export function FadeContent({
  blur = false,
  durationMs = 420,
  delayMs = 0,
  className,
  style,
  children,
  ...props
}: FadeContentProps) {
  const animStyle: CSSProperties = {
    '--rb-fade-dur': `${durationMs}ms`,
    '--rb-fade-delay': `${delayMs}ms`,
    '--rb-fade-blur': blur ? '4px' : '0px',
    ...style,
  } as CSSProperties

  return (
    <div
      data-slot="fade-content"
      className={cn('rb-fade-content', className)}
      style={animStyle}
      {...props}
    >
      {children}
    </div>
  )
}
