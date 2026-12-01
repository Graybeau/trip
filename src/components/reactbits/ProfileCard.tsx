import { useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react'
import { prefersReducedMotion } from '@/composables/useScroll'
import { cn } from '@/lib/utils'

export interface ProfileCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** 卡片顶部眉标 */
  eyebrow?: ReactNode
  /** 主标题 */
  title: ReactNode
  /** 副标题 */
  subtitle?: ReactNode
  /** 底部信息（价格/标签等） */
  footer?: ReactNode
  /** 全息箔色调，默认赭红+金 */
  foil?: string
  children?: ReactNode
}

/**
 * React Bits `ProfileCard` 的轻量本地适配（TS + Tailwind 契约）：
 * 边框取色 + 全息箔随鼠标移动 + 轻微倾斜；纯 CSS 变量 + rAF，不用 hugeicons。
 * 图片本身不缩放；reduced-motion / 打印 / 触控下无倾斜、箔光静止。
 */
export function ProfileCard({
  eyebrow,
  title,
  subtitle,
  footer,
  foil,
  className,
  children,
  onPointerMove,
  onPointerLeave,
  style,
  ...props
}: ProfileCardProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const frame = useRef(0)
  const pending = useRef({ x: 50, y: 50, rx: 0, ry: 0 })

  function apply() {
    frame.current = 0
    const el = ref.current
    if (!el) return
    el.style.setProperty('--pc-x', `${pending.current.x}%`)
    el.style.setProperty('--pc-y', `${pending.current.y}%`)
    el.style.setProperty('--pc-rx', `${pending.current.rx}deg`)
    el.style.setProperty('--pc-ry', `${pending.current.ry}deg`)
  }

  function handleMove(event: React.PointerEvent<HTMLDivElement>) {
    onPointerMove?.(event)
    if (prefersReducedMotion() || event.pointerType !== 'mouse') return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    const px = (event.clientX - rect.left) / Math.max(rect.width, 1)
    const py = (event.clientY - rect.top) / Math.max(rect.height, 1)
    pending.current = { x: px * 100, y: py * 100, rx: (0.5 - py) * 4, ry: (px - 0.5) * 4 }
    if (!frame.current) frame.current = requestAnimationFrame(apply)
  }

  function handleLeave(event: React.PointerEvent<HTMLDivElement>) {
    onPointerLeave?.(event)
    if (frame.current) cancelAnimationFrame(frame.current)
    frame.current = 0
    pending.current = { x: 50, y: 50, rx: 0, ry: 0 }
    apply()
  }

  return (
    <div
      ref={ref}
      data-slot="profile-card"
      className={cn('rb-profile-card', className)}
      style={{ ...style, ...(foil ? { '--pc-foil': foil } as CSSProperties : {}) }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      {...props}
    >
      <span className="rb-profile-card__foil" aria-hidden="true" />
      <div className="rb-profile-card__inner">
        {eyebrow && <span className="rb-profile-card__eyebrow">{eyebrow}</span>}
        <div className="rb-profile-card__title">{title}</div>
        {subtitle && <div className="rb-profile-card__subtitle">{subtitle}</div>}
        {children}
        {footer && <div className="rb-profile-card__footer">{footer}</div>}
      </div>
    </div>
  )
}
