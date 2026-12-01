import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type React from 'react'
import type { ItineraryImage } from '@/data/types'
import { prefersReducedMotion } from '@/composables/useScroll'
import { hasPublicCredit, creditText } from '@/data/credit'
import { useAnimatedDialog } from '@/hooks/useAnimatedDialog'
import { t, useLocale } from '@/i18n'

export interface HighlightGalleryHandle {
  open: (index?: number) => void
}

export const HighlightGallery = forwardRef<HighlightGalleryHandle, { images: ItineraryImage[]; title: string }>(
  function HighlightGallery({ images, title }, ref) {
    useLocale()
    const thumbsRef = useRef<HTMLDivElement | null>(null)
    const touchRef = useRef({ x: 0, y: 0, active: false })
    const initialIndexRef = useRef(0)

    const [active, setActive] = useState(0)
    const [entering, setEntering] = useState(false)

    const current = images[active] ?? images[0]

    const syncThumb = useCallback((index: number, behavior: ScrollBehavior = 'smooth') => {
      const strip = thumbsRef.current
      const item = strip?.children[index] as HTMLElement | undefined
      if (!strip || !item || strip.scrollWidth <= strip.clientWidth) return
      const left = item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2
      strip.scrollTo({ left: Math.max(0, left), behavior: prefersReducedMotion() ? 'auto' : behavior })
    }, [])

    const { dialogRef, shown, openDialog, closeDialog, onCancel, onBackdrop, onClose } = useAnimatedDialog({
      onAfterOpen: () => syncThumb(initialIndexRef.current, 'auto'),
    })

    useEffect(() => {
      syncThumb(active)
      const raf = requestAnimationFrame(() => {
        setEntering(true)
        requestAnimationFrame(() => setEntering(false))
      })
      return () => cancelAnimationFrame(raf)
    }, [active, syncThumb])

    function open(index = 0) {
      if (!images.length || !dialogRef.current) return
      const clamped = Math.min(Math.max(0, index), images.length - 1)
      initialIndexRef.current = clamped
      openDialog(() => setActive(clamped))
    }

    function step(delta: number) {
      const total = images.length
      if (total < 2) return
      setActive(prev => (prev + delta + total) % total)
    }

    function onKeydown(event: React.KeyboardEvent<HTMLDialogElement>) {
      if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1) }
      if (event.key === 'ArrowRight') { event.preventDefault(); step(1) }
    }

    function onTouchStart(event: React.TouchEvent<HTMLDivElement>) {
      if (event.touches.length !== 1) return
      touchRef.current = {
        active: true,
        x: event.touches[0]!.clientX,
        y: event.touches[0]!.clientY,
      }
    }

    function onTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
      if (!touchRef.current.active) return
      touchRef.current.active = false
      const touch = event.changedTouches[0]
      if (!touch) return
      const dx = touch.clientX - touchRef.current.x
      const dy = touch.clientY - touchRef.current.y
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) step(dx < 0 ? 1 : -1)
    }

    useImperativeHandle(ref, () => ({ open }))

    if (!images.length || !current) return null

    return (
      <dialog
        ref={dialogRef}
        className={`highlight-gallery${shown ? ' is-open' : ''}`}
        aria-label={t('gallery.aria', { title })}
        onKeyDown={onKeydown}
        onClick={onBackdrop}
        onCancel={onCancel}
        onClose={onClose}
      >
        <div className="gallery-panel flex max-h-full flex-col">
          <header className="gallery-head flex items-center justify-between gap-4">
            <div>
              <h2>{title}</h2>
            </div>
            <p className="gallery-count flex items-baseline gap-1 tabular-nums whitespace-nowrap">
              <strong>{String(active + 1).padStart(2, '0')}</strong>
              <span>/ {String(images.length).padStart(2, '0')}</span>
            </p>
            <button className="gallery-close h-11 w-11 shrink-0 cursor-pointer rounded-full border-0 text-2xl leading-none" type="button" aria-label={t('common.closeImage')} onClick={closeDialog}>×</button>
          </header>

          <div className="gallery-stage relative overflow-hidden" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            {images.length > 1 && (
              <button className="gallery-nav gallery-nav--prev" type="button" aria-label={t('gallery.previous')} onClick={() => step(-1)}>‹</button>
            )}
            <img
              key={current.src}
              className={`gallery-image gallery-fade-enter-active${entering ? ' gallery-fade-enter-from' : ''}`}
              src={current.src}
              alt={current.alt}
              width={current.width}
              height={current.height}
            />
            {images.length > 1 && (
              <button className="gallery-nav gallery-nav--next" type="button" aria-label={t('gallery.next')} onClick={() => step(1)}>›</button>
            )}
          </div>

          <div className="gallery-foot">
            <div ref={thumbsRef} className="gallery-thumbs">
              {images.map((image, index) => (
                <button
                  key={image.src}
                  type="button"
                  className={index === active ? 'active' : undefined}
                  aria-label={t('gallery.thumb', { index: index + 1, alt: image.alt })}
                  aria-current={index === active}
                  onClick={() => setActive(index)}
                >
                  <img src={image.src} alt="" width={96} height={72} loading="lazy" />
                </button>
              ))}
            </div>
            {hasPublicCredit(current) && (
              <p className="gallery-credit">
                {creditText(current.author)}
                {current.license ? ` · ${creditText(current.license)}` : ''}
              </p>
            )}
          </div>
        </div>
      </dialog>
    )
  },
)
