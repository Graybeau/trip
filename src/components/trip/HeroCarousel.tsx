import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type React from 'react'
import type { HeroSlide } from '@/data/heroSlides'
import { t, useLocale } from '@/i18n'
import '@/styles/hero-carousel.css'

let interactedThisVisit = false

const AUTOPLAY_MS = 5000
const SLIDE_MS = 480
const SWIPE_DISTANCE = 48
const FLICK_VELOCITY = 0.45
const FLICK_MIN = 12
const AXIS_LOCK = 8

interface PointerTrack {
  id: number
  x: number
  y: number
  axis: 'x' | 'y' | null
  lastX: number
  lastT: number
  prevX: number
  prevT: number
}

export function HeroCarousel({
  slides,
  label,
  className = '',
  top,
}: {
  slides: HeroSlide[]
  label: string
  className?: string
  top?: ReactNode
}) {
  useLocale()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [index, setIndex] = useState(0)
  const [layout, setLayout] = useState<Record<number, number>>({ 0: 0 })
  const [animating, setAnimating] = useState(false)
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)

  const [interacted, setInteracted] = useState(interactedThisVisit)
  const [hovering, setHovering] = useState(false)
  const [focusWithin, setFocusWithin] = useState(false)
  const [pageVisible, setPageVisible] = useState(true)
  const [inView, setInView] = useState(true)
  const [reducedMotion, setReducedMotion] = useState(false)

  const count = slides.length
  const multiple = count > 1
  const currentSlide = slides[index] ?? slides[0]
  const orientation = currentSlide && currentSlide.height > 0 && currentSlide.width / currentSlide.height >= 1.3 ? 'landscape' : 'portrait'

  const autoplayEnabled = multiple && !reducedMotion && !interacted
  const autoplayRunning = autoplayEnabled && !hovering && !focusWithin && pageVisible && inView && !dragging

  const indexRef = useRef(index)
  const draggingRef = useRef(dragging)
  const dragXRef = useRef(dragX)
  const reducedMotionRef = useRef(reducedMotion)
  const countRef = useRef(count)
  useLayoutEffect(() => {
    indexRef.current = index
    draggingRef.current = dragging
    dragXRef.current = dragX
    reducedMotionRef.current = reducedMotion
    countRef.current = count
  })

  const tokenRef = useRef(0)
  const settleTimerRef = useRef(0)
  const autoplayTimerRef = useRef(0)
  const suppressClickRef = useRef(false)
  const suppressClickTimerRef = useRef(0)
  const pointerRef = useRef<PointerTrack | null>(null)

  const wrapIndex = useCallback((value: number) => ((value % countRef.current) + countRef.current) % countRef.current, [])
  const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))

  const settle = useCallback((target: number) => {
    window.clearTimeout(settleTimerRef.current)
    setAnimating(false)
    dragXRef.current = 0
    setDragX(0)
    setLayout({ [target]: 0 })
  }, [])

  const snapBack = useCallback(() => {
    const job = ++tokenRef.current
    const current = indexRef.current
    if (reducedMotionRef.current || dragXRef.current === 0) {
      settle(current)
      return
    }
    setAnimating(true)
    dragXRef.current = 0
    setDragX(0)
    settleTimerRef.current = window.setTimeout(() => {
      if (job === tokenRef.current) settle(current)
    }, SLIDE_MS + 40)
  }, [settle])

  const goTo = useCallback(async (rawTarget: number, dir: 1 | -1) => {
    if (countRef.current <= 1) return
    const target = wrapIndex(rawTarget)
    const from = indexRef.current
    const job = ++tokenRef.current
    window.clearTimeout(settleTimerRef.current)
    if (target === from) {
      snapBack()
      return
    }
    if (reducedMotionRef.current) {
      indexRef.current = target
      setIndex(target)
      settle(target)
      return
    }
    setAnimating(false)
    setLayout({ [from]: 0, [target]: dir })
    await nextFrame()
    await nextFrame()
    if (job !== tokenRef.current) return
    setAnimating(true)
    dragXRef.current = 0
    setDragX(0)
    setLayout({ [from]: -dir, [target]: 0 })
    indexRef.current = target
    setIndex(target)
    settleTimerRef.current = window.setTimeout(() => {
      if (job === tokenRef.current) settle(target)
    }, SLIDE_MS + 40)
  }, [settle, snapBack, wrapIndex])

  const markInteracted = useCallback(() => {
    setInteracted(true)
    interactedThisVisit = true
  }, [])

  const next = useCallback((manual = true) => {
    if (manual) markInteracted()
    void goTo(indexRef.current + 1, 1)
  }, [goTo, markInteracted])

  const prev = useCallback(() => {
    markInteracted()
    void goTo(indexRef.current - 1, -1)
  }, [goTo, markInteracted])

  const goToDot = useCallback((target: number) => {
    markInteracted()
    if (target === indexRef.current) return
    void goTo(target, target > indexRef.current ? 1 : -1)
  }, [goTo, markInteracted])

  function onKeydown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!multiple || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowRight') { event.preventDefault(); next() }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); prev() }
  }

  function armClickSuppression() {
    suppressClickRef.current = true
    window.clearTimeout(suppressClickTimerRef.current)
    suppressClickTimerRef.current = window.setTimeout(() => { suppressClickRef.current = false }, 0)
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!multiple || !event.isPrimary || event.button !== 0) return
    if ((event.target as Element | null)?.closest('button, a')) return
    const now = performance.now()
    pointerRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      axis: null,
      lastX: event.clientX,
      lastT: now,
      prevX: event.clientX,
      prevT: now,
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const pointer = pointerRef.current
    if (!pointer || event.pointerId !== pointer.id) return
    const dx = event.clientX - pointer.x
    const dy = event.clientY - pointer.y
    if (!pointer.axis) {
      if (Math.abs(dx) < AXIS_LOCK && Math.abs(dy) < AXIS_LOCK) return
      pointer.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (pointer.axis === 'y') { pointerRef.current = null; return }
      rootRef.current?.setPointerCapture?.(event.pointerId)
      tokenRef.current++
      window.clearTimeout(settleTimerRef.current)
      setAnimating(false)
      draggingRef.current = true
      setDragging(true)
      markInteracted()
    }
    event.preventDefault()
    const now = performance.now()
    pointer.prevX = pointer.lastX
    pointer.prevT = pointer.lastT
    pointer.lastX = event.clientX
    pointer.lastT = now
    const dir = dx < 0 ? 1 : -1
    setLayout({ [indexRef.current]: 0, [wrapIndex(indexRef.current + dir)]: dir })
    dragXRef.current = dx
    setDragX(dx)
  }

  function onPointerEnd(event: React.PointerEvent<HTMLDivElement>) {
    const track = pointerRef.current
    if (!track || event.pointerId !== track.id) return
    pointerRef.current = null
    if (!draggingRef.current) return
    draggingRef.current = false
    setDragging(false)
    armClickSuppression()
    rootRef.current?.releasePointerCapture?.(event.pointerId)
    const dx = event.clientX - track.x
    const dt = Math.max(1, performance.now() - track.prevT)
    const velocity = (event.clientX - track.prevX) / dt
    const flick = Math.abs(velocity) >= FLICK_VELOCITY && Math.abs(dx) >= FLICK_MIN && Math.sign(velocity) === Math.sign(dx)
    if (event.type !== 'pointercancel' && (Math.abs(dx) > SWIPE_DISTANCE || flick)) {
      const dir = dx < 0 ? 1 : -1
      void goTo(indexRef.current + dir, dir)
    } else {
      snapBack()
    }
  }

  function onClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (!suppressClickRef.current) return
    suppressClickRef.current = false
    window.clearTimeout(suppressClickTimerRef.current)
    event.preventDefault()
    event.stopPropagation()
  }

  useEffect(() => {
    window.clearTimeout(autoplayTimerRef.current)
    if (autoplayRunning) {
      autoplayTimerRef.current = window.setTimeout(() => next(false), AUTOPLAY_MS)
    }
    return () => window.clearTimeout(autoplayTimerRef.current)
  }, [autoplayRunning, index, next])

  const slidesKey = slides.map(slide => slide.src).join('|')
  const prevSlidesKeyRef = useRef(slidesKey)
  useEffect(() => {
    if (prevSlidesKeyRef.current === slidesKey) return
    prevSlidesKeyRef.current = slidesKey
    tokenRef.current++
    setIndex(0)
    settle(0)
  }, [slidesKey, settle])

  useEffect(() => {
    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null
    const onMotionChange = () => setReducedMotion(!!motionQuery?.matches)
    const onVisibility = () => setPageVisible(document.visibilityState !== 'hidden')

    onMotionChange()
    motionQuery?.addEventListener?.('change', onMotionChange)
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)

    let io: IntersectionObserver | null = null
    if (rootRef.current && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(([entry]) => { if (entry) setInView(entry.isIntersecting) })
      io.observe(rootRef.current)
    }

    const token = tokenRef
    return () => {
      token.current++
      window.clearTimeout(autoplayTimerRef.current)
      window.clearTimeout(settleTimerRef.current)
      window.clearTimeout(suppressClickTimerRef.current)
      motionQuery?.removeEventListener?.('change', onMotionChange)
      document.removeEventListener('visibilitychange', onVisibility)
      io?.disconnect()
    }
  }, [])

  function slideStyle(i: number): CSSProperties {
    const offset = layout[i]
    if (offset === undefined) return { visibility: 'hidden', transform: 'translate3d(100%, 0, 0)', transition: 'none' }
    return {
      transform: `translate3d(calc(${offset * 100}% + ${dragX}px), 0, 0)`,
      transition: animating && !reducedMotion ? `transform ${SLIDE_MS}ms cubic-bezier(0, 0, .2, 1)` : 'none',
    }
  }

  const slideLabel = (i: number) => t('trip.heroSlide', { n: i + 1, total: count })
  const backdropStyle = (slide: HeroSlide): CSSProperties => ({
    backgroundImage: `url("${slide.src}")`,
    backgroundPosition: slide.objectPosition,
  })

  const classes = [
    'hero-carousel',
    !multiple ? 'is-single' : '',
    dragging ? 'is-dragging' : '',
    className,
  ].filter(Boolean).join(' ')

  return (
    <div
      ref={rootRef}
      className={classes}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={multiple ? 0 : undefined}
      data-count={count}
      data-index={index}
      data-orientation={orientation}
      data-autoplay={autoplayEnabled ? (autoplayRunning ? 'running' : 'paused') : 'off'}
      onKeyDown={onKeydown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setHovering(true) }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') setHovering(false) }}
      onFocus={() => setFocusWithin(true)}
      onBlur={event => {
        const nextTarget = event.relatedTarget as Node | null
        if (!nextTarget || !rootRef.current?.contains(nextTarget)) setFocusWithin(false)
      }}
      onClickCapture={onClickCapture}
    >
      <div className="hero-carousel__track" aria-live="off">
        {slides.map((slide, i) => (
          <div
            key={slide.src}
            className="hero-carousel__slide"
            role="group"
            aria-roledescription="slide"
            aria-label={slideLabel(i)}
            aria-hidden={i === index ? undefined : true}
            inert={i !== index ? true : undefined}
            style={slideStyle(i)}
          >
            <div className="hero-carousel__backdrop" aria-hidden="true" style={backdropStyle(slide)}></div>
            <img
              className="hero-carousel__img"
              src={slide.src}
              srcSet={slide.srcset}
              sizes={slide.srcset ? slide.sizes : undefined}
              alt={slide.alt}
              width={slide.width}
              height={slide.height}
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchPriority={i === 0 ? 'high' : undefined}
              decoding="async"
              draggable={false}
              style={{ objectPosition: slide.objectPosition }}
            />
          </div>
        ))}
      </div>

      <div className="hero-carousel__shade" aria-hidden="true"></div>

      {top && (
        <div className="hero-carousel__top">
          <div className="hero-carousel__top-inner">{top}</div>
        </div>
      )}

      {multiple && (
        <>
          <button type="button" className="hero-carousel__arrow hero-carousel__arrow--prev" aria-label={t('trip.heroPrev')} onClick={prev}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button type="button" className="hero-carousel__arrow hero-carousel__arrow--next" aria-label={t('trip.heroNext')} onClick={() => next()}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
              <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <div className="hero-carousel__dots">
            {slides.map((slide, i) => (
              <button
                key={slide.src}
                type="button"
                className={`hero-carousel__dot${i === index ? ' is-active' : ''}`}
                aria-label={slideLabel(i)}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => goToDot(i)}
              >
                <span aria-hidden="true"></span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
