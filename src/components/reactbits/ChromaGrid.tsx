import { useRef, type CSSProperties } from 'react'
import { useChromaSpotlight } from './useChromaSpotlight'
import { cn } from '@/lib/utils'

export interface ChromaItem {
  src: string
  title: string
  subtitle?: string
  href?: string
  alt?: string
  /** 卡片强调色（CSS 颜色），取设计令牌时传 var(--accent) */
  accent?: string
}

export interface ChromaGridProps {
  items: ChromaItem[]
  /** 最大列数 */
  columns?: number
  /** 聚光半径 px */
  radius?: number
  /** 边缘柔和度 0-1 */
  softness?: number
  /** 跟随阻尼（秒） */
  damping?: number
  /** 离开后褪色秒数 */
  fadeOut?: number
  /** 聚光外灰度程度 0-1 */
  grayscale?: number
  className?: string
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** 官方 falloffStops：按 softness 生成平滑径向遮罩色标 */
const falloffStops = (softness: number) => {
  const core = clamp(1 - softness, 0, 0.95)
  const stops: string[] = []
  for (let i = 0; i <= 12; i++) {
    const t = i / 12
    const u = clamp((t - core) / Math.max(0.0001, 1 - core), 0, 1)
    const alpha = 1 - u * u * u * (u * (u * 6 - 15) + 10)
    stops.push(`rgba(0, 0, 0, ${alpha.toFixed(3)}) ${(t * 100).toFixed(1)}%`)
  }
  return stops.join(', ')
}

/**
 * React Bits `ChromaGrid` 官方源码适配（TS + Tailwind 契约）：
 * 灰度照片 + 聚光跟随恢复颜色。核心算法与官方一致：双层图（灰度底 + mask 彩色层）、
 * damping 指数跟随、radial-gradient mask 以每张卡为局部坐标（--chroma-ox/oy）、褪色淡出。
 * 保留原 `src` / `data-slot="chroma-grid"` 契约；reduced-motion 下聚光直接到位不插值。
 * 图片本身不缩放（项目硬约束）。
 */
export function ChromaGrid({
  items,
  columns = 3,
  radius = 260,
  softness = 0.6,
  damping = 0.2,
  fadeOut = 0.6,
  grayscale = 1,
  className,
}: ChromaGridProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)

  useChromaSpotlight(rootRef, { damping, fadeOut })

  const stops = falloffStops(softness)
  const rootStyle = {
    '--chroma-cols': Math.max(1, Math.round(columns)),
    '--chroma-r': `${Math.max(20, radius)}px`,
    '--chroma-stops': stops,
    '--chroma-gray': clamp(grayscale, 0, 1),
  } as CSSProperties

  return (
    <div
      ref={rootRef}
      data-slot="chroma-grid"
      className={cn('rb-chroma-grid', className)}
      style={rootStyle}
    >
      {items.map((item, index) => {
        const card = (
          <>
            <div data-chroma-area="" className="rb-chroma-grid__media">
              <img src={item.src} alt={item.alt ?? item.title} loading="lazy" decoding="async" className="rb-chroma-grid__gray" />
              <img src={item.src} alt="" aria-hidden="true" loading="lazy" decoding="async" className="rb-chroma-grid__color" />
            </div>
            <span className="rb-chroma-grid__info">
              <strong>{item.title}</strong>
              {item.subtitle && <small>{item.subtitle}</small>}
            </span>
            <span className="rb-chroma-grid__glow" aria-hidden="true" style={item.accent ? { '--chroma-accent': item.accent } as CSSProperties : undefined} />
          </>
        )
        return item.href ? (
          <a className="rb-chroma-grid__card" href={item.href} key={`${item.src}-${index}`}>{card}</a>
        ) : (
          <div className="rb-chroma-grid__card" key={`${item.src}-${index}`}>{card}</div>
        )
      })}
    </div>
  )
}
