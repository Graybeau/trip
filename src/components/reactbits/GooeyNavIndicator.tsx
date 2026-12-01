import { type CSSProperties } from 'react'
import { cn } from '@/lib/utils'

export interface GooeyNavIndicatorProps {
  /** 选中项左侧偏移（px） */
  left: number
  /** 选中项宽度（px） */
  width: number
  /** 是否播放粘滞形变 */
  animated?: boolean
  className?: string
  style?: CSSProperties
}

/**
 * React Bits `GooeyNav` 的轻量本地适配（TS + Tailwind 契约）：
 * 官方用 WebGL 粒子做「药丸拉丝流向选中项」；这里用 SVG goo 滤镜（高斯模糊 + alpha 阈值）
 * 让药丸与两端 blob 在切换时融合成拉丝，落位后收成整块。纯 CSS/DOM，保留调用方按钮结构。
 * 赭红描边环是独立一层，不进滤镜，保持清晰。
 * reduced-motion / 打印下退化为普通滑动胶囊（无滤镜、无拉丝、描边仍在）。
 */
export function GooeyNavIndicator({ left, width, animated = false, className, style }: GooeyNavIndicatorProps) {
  const position = { width: `${width}px`, transform: `translateX(${left}px)` }
  return (
    <>
      <svg className="rb-gooey-nav__filter" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter id="rb-gooey-nav-goo" x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9"
            />
          </filter>
        </defs>
      </svg>
      <span
        className={cn('rb-gooey-nav__indicator', animated && 'is-animated', className)}
        aria-hidden="true"
        style={{ ...position, ...style }}
      >
        <span className="rb-gooey-nav__blob rb-gooey-nav__blob--a" />
        <span className="rb-gooey-nav__blob rb-gooey-nav__blob--b" />
      </span>
      <span className="rb-gooey-nav__ring" aria-hidden="true" style={{ ...position, ...style }} />
    </>
  )
}
