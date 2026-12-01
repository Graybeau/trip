import { useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react'
import { prefersReducedMotion } from '@/composables/useScroll'
import { cn } from '@/lib/utils'

export interface ReflectiveCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** 顶部眉标 */
  eyebrow?: string
  /** 主标题 */
  title: ReactNode
  /** 副标题 / 描述 */
  subtitle?: ReactNode
  /** 底部字段，键值成对渲染 */
  fields?: Array<{ label: string; value: ReactNode }>
  /** 金属色调：paper（浅）/ night（深） */
  tone?: 'paper' | 'night'
  children?: ReactNode
}

/**
 * React Bits `ReflectiveCard` 的轻量本地适配（TS + Tailwind 契约）：
 * 倾斜 + 扫光 + 边缘高光，纯 CSS 变量跟随鼠标；不用摄像头、视频、hugeicons 依赖。
 * reduced-motion / 打印 / 触控下停在静态终态（无倾斜、高光居中）。
 */
export function ReflectiveCard({
  eyebrow,
  title,
  subtitle,
  fields,
  tone = 'paper',
  className,
  children,
  onPointerMove,
  onPointerLeave,
  style,
  ...props
}: ReflectiveCardProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const frame = useRef(0)
  const pending = useRef({ x: 50, y: 50, rx: 0, ry: 0 })

  function apply() {
    frame.current = 0
    const el = ref.current
    if (!el) return
    el.style.setProperty('--refl-x', `${pending.current.x}%`)
    el.style.setProperty('--refl-y', `${pending.current.y}%`)
    el.style.setProperty('--refl-rx', `${pending.current.rx}deg`)
    el.style.setProperty('--refl-ry', `${pending.current.ry}deg`)
  }

  function handleMove(event: React.PointerEvent<HTMLDivElement>) {
    onPointerMove?.(event)
    if (prefersReducedMotion() || event.pointerType !== 'mouse') return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    const px = (event.clientX - rect.left) / Math.max(rect.width, 1)
    const py = (event.clientY - rect.top) / Math.max(rect.height, 1)
    pending.current = { x: px * 100, y: py * 100, rx: (0.5 - py) * 6, ry: (px - 0.5) * 6 }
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
      data-slot="reflective-card"
      className={cn('rb-reflective-card', tone === 'night' && 'rb-reflective-card--night', className)}
      style={style as CSSProperties}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      {...props}
    >
      <span className="rb-reflective-card__sheen" aria-hidden="true" />
      <div className="rb-reflective-card__inner">
        {eyebrow && <span className="rb-reflective-card__eyebrow">{eyebrow}</span>}
        <div className="rb-reflective-card__title">{title}</div>
        {subtitle && <div className="rb-reflective-card__subtitle">{subtitle}</div>}
        {children}
        {fields?.length ? (
          <dl className="rb-reflective-card__fields">
            {fields.map(field => (
              <div key={field.label}>
                <dt>{field.label}</dt>
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </div>
  )
}
