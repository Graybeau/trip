import { useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { prefersReducedMotion } from '@/composables/useScroll'
import { cn } from '@/lib/utils'

export interface SpecularButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 高光颜色（默认取 --color-champagne） */
  sheen?: string
  children: ReactNode
}

/**
 * React Bits `SpecularButton` 的轻量本地适配（TS + Tailwind 契约）：
 * 玻璃按钮 + 跟随鼠标的高光，rAF 限频写 CSS 变量，不触发 React 重渲染。
 * 无依赖；reduced-motion / 打印 / 触控下高光静止在中央。
 */
export function SpecularButton({ sheen, className, children, onPointerMove, onPointerLeave, style, ...props }: SpecularButtonProps) {
  const ref = useRef<HTMLButtonElement | null>(null)
  const frame = useRef(0)
  const pending = useRef({ x: 50, y: 50 })

  function apply() {
    frame.current = 0
    ref.current?.style.setProperty('--spec-x', `${pending.current.x}%`)
    ref.current?.style.setProperty('--spec-y', `${pending.current.y}%`)
  }

  function handleMove(event: React.PointerEvent<HTMLButtonElement>) {
    onPointerMove?.(event)
    if (prefersReducedMotion() || event.pointerType !== 'mouse') return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    pending.current = {
      x: Math.max(0, Math.min(100, ((event.clientX - rect.left) / Math.max(rect.width, 1)) * 100)),
      y: Math.max(0, Math.min(100, ((event.clientY - rect.top) / Math.max(rect.height, 1)) * 100)),
    }
    if (!frame.current) frame.current = requestAnimationFrame(apply)
  }

  function handleLeave(event: React.PointerEvent<HTMLButtonElement>) {
    onPointerLeave?.(event)
    if (frame.current) cancelAnimationFrame(frame.current)
    frame.current = 0
    pending.current = { x: 50, y: 50 }
    apply()
  }

  return (
    <button
      ref={ref}
      type="button"
      data-slot="specular-button"
      className={cn('rb-specular-button', className)}
      style={{ ...style, ...(sheen ? { '--spec-sheen': sheen } as CSSProperties : {}) }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      {...props}
    >
      <span className="rb-specular-button__shine" aria-hidden="true" />
      <span className="rb-specular-button__label">{children}</span>
    </button>
  )
}
