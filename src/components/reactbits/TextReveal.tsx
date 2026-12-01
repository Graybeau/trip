import type { CSSProperties, HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface TextRevealProps extends HTMLAttributes<HTMLSpanElement> {
  /** 按词（默认，保留中文连续）或按字符切分 */
  by?: 'word' | 'char'
  /** 每段之间的错峰间隔（ms） */
  staggerMs?: number
  /** 每段动画时长（ms） */
  durationMs?: number
  /** 起始延迟（ms） */
  delayMs?: number
  children: string
}

/**
 * React Bits `TextReveal` pattern (TS + Tailwind v4):
 * 纯 CSS 关键帧的错峰文字入场，零依赖；reduced-motion / print 下整段直接可见。
 * 每段用 inline-block 避免布局跳动，空格用独立节点保留断行机会。
 */
export function TextReveal({
  by = 'word',
  staggerMs = 55,
  durationMs = 480,
  delayMs = 0,
  className,
  style,
  children,
  ...props
}: TextRevealProps) {
  const raw = by === 'char' ? Array.from(children) : children.split(/(\s+)/)
  // 在渲染前一次性算出每段的错峰延迟，避免在 map 回调里改写外部计数器
  let unitIndex = 0
  const segments = raw.map(segment => {
    if (/^\s+$/.test(segment)) return { segment, delay: null }
    return { segment, delay: delayMs + unitIndex++ * staggerMs }
  })

  return (
    <span
      data-slot="text-reveal"
      className={cn('rb-text-reveal', className)}
      style={{ '--rb-reveal-dur': `${durationMs}ms`, ...style } as CSSProperties}
      {...props}
    >
      {by === 'char' && <span className="sr-only">{children}</span>}
      <span aria-hidden={by === 'char' || undefined}>
        {segments.map(({ segment, delay }, index) =>
          delay === null ? (
            <span key={index}>{segment}</span>
          ) : (
            <span
              key={index}
              className="rb-text-reveal__unit"
              style={{ '--rb-reveal-delay': `${delay}ms` } as CSSProperties}
            >
              {segment}
            </span>
          ),
        )}
      </span>
    </span>
  )
}
