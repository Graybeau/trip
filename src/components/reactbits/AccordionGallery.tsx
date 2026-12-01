import { useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'

export interface GalleryItem {
  src: string
  label: string
  alt?: string
  href?: string
}

export interface AccordionGalleryProps {
  items: GalleryItem[]
  /** 初始展开项 */
  defaultIndex?: number
  /** 手风琴高度（px） */
  height?: number
  /** 是否允许 hover 展开（否则仅点击/键盘） */
  hover?: boolean
  className?: string
}

/**
 * React Bits `AccordionGallery` 的轻量本地适配（TS + Tailwind 契约）：
 * 纯 CSS flex 展开 + 视差位移，不用 GSAP；hover / 点击 / 键盘均可展开。
 * reduced-motion / 打印下去掉过渡与位移，静态展示当前展开项。
 */
export function AccordionGallery({
  items,
  defaultIndex = 0,
  height = 320,
  hover = true,
  className,
}: AccordionGalleryProps) {
  const [active, setActive] = useState(defaultIndex)
  if (!items.length) return null

  return (
    <div
      className={cn('rb-accordion-gallery', className)}
      style={{ '--rb-gallery-h': `${height}px` } as CSSProperties}
      data-slot="accordion-gallery"
    >
      {items.map((item, index) => {
        const open = index === active
        return (
          <div
            key={`${item.src}-${index}`}
            className={cn('rb-accordion-gallery__panel', open && 'is-active')}
            onMouseEnter={hover ? () => setActive(index) : undefined}
          >
            <button
              type="button"
              className="rb-accordion-gallery__trigger"
              aria-expanded={open}
              aria-controls={`rb-gallery-panel-${index}`}
              onClick={() => setActive(index)}
              onFocus={() => setActive(index)}
            >
              <span className="rb-accordion-gallery__label">{item.label}</span>
            </button>
            <div id={`rb-gallery-panel-${index}`} className="rb-accordion-gallery__media">
              <img src={item.src} alt={item.alt ?? item.label} loading="lazy" decoding="async" />
            </div>
          </div>
        )
      })}
    </div>
  )
}
