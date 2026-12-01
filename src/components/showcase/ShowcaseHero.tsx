import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SHOWCASE_HERO_COPY, SHOWCASE_IMAGES } from '@/data/showcase'
import { OrbitalRingCanvas } from './OrbitalRingCanvas'
import {
  markShowcaseIntroDone,
  resetShowcaseIntro,
  subscribeShowcaseScroll,
  getShowcaseScrollSnapshot,
  useShowcaseIntroDone,
  useShowcaseReducedMotion,
} from './showcaseStore'

interface MagneticButtonProps {
  href: string
  reducedMotion: boolean
  className: string
  style?: React.CSSProperties
  children: ReactNode
}

function MagneticLink({ href, reducedMotion, className, style, children }: MagneticButtonProps) {
  const ref = useRef<HTMLAnchorElement | null>(null)
  const targetRef = useRef({ x: 0, y: 0 })
  const currentRef = useRef({ x: 0, y: 0 })
  const rafRef = useRef<number>(0)

  useEffect(() => {
    if (reducedMotion) return
    let active = true
    const tick = () => {
      if (!active) return
      const cur = currentRef.current
      const tgt = targetRef.current
      cur.x += (tgt.x - cur.x) * 0.16
      cur.y += (tgt.y - cur.y) * 0.16
      if (ref.current) {
        ref.current.style.transform = `translate3d(${cur.x.toFixed(2)}px, ${cur.y.toFixed(2)}px, 0)`
      }
      if (Math.abs(tgt.x - cur.x) > 0.05 || Math.abs(tgt.y - cur.y) > 0.05) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        rafRef.current = 0
      }
    }

    const el = ref.current
    if (!el) return

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const rect = el.getBoundingClientRect()
      targetRef.current = {
        x: (e.clientX - rect.left - rect.width / 2) * 0.35,
        y: (e.clientY - rect.top - rect.height / 2) * 0.45,
      }
      if (!rafRef.current) rafRef.current = requestAnimationFrame(tick)
    }

    const onLeave = () => {
      targetRef.current = { x: 0, y: 0 }
      if (!rafRef.current) rafRef.current = requestAnimationFrame(tick)
    }

    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      active = false
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
  }, [reducedMotion])

  return (
    <a ref={ref} href={href} className={className} style={style}>
      {children}
    </a>
  )
}

function IntroPreloader({ progress, done }: { progress: number; done: boolean }) {
  return (
    <div
      data-done={done ? 'true' : 'false'}
      aria-hidden="true"
      className="sc-preloader fixed inset-0 z-40 flex items-center justify-center"
      style={{ backgroundColor: 'var(--sc-background)' }}
    >
      <p
        className="absolute top-6 left-6 text-[clamp(64px,13vw,180px)] leading-none font-medium tracking-tighter sm:top-10 sm:left-10"
        style={{ color: 'var(--sc-foreground)' }}
      >
        Loading...
      </p>

      <div className="relative" style={{ width: 'clamp(120px, 14vw, 170px)', aspectRatio: '3 / 4' }}>
        {Array.from({ length: 8 }, (_, idx) => {
          const revealed = progress >= ((idx + 1) * 100) / 8
          const src = SHOWCASE_IMAGES[(3 * idx) % SHOWCASE_IMAGES.length] ?? ''
          return (
            <div
              key={idx}
              className="sc-preloader-card absolute inset-0 overflow-hidden rounded-2xl border"
              style={{
                borderColor: 'color-mix(in oklab, var(--sc-border) 40%, transparent)',
                opacity: revealed ? 1 : 0,
                transform: revealed ? 'scale(1)' : 'scale(0.5)',
              }}
            >
              <img src={src} alt="" loading="eager" className="h-full w-full object-cover" />
            </div>
          )
        })}
      </div>

      <p
        className="absolute right-6 bottom-6 text-[clamp(64px,13vw,180px)] leading-none font-medium tracking-tighter tabular-nums sm:right-10 sm:bottom-10"
        style={{ color: 'var(--sc-foreground)' }}
      >
        {progress}
      </p>
    </div>
  )
}

export function ShowcaseHero() {
  const reducedMotion = useShowcaseReducedMotion()
  const introDone = useShowcaseIntroDone()
  const [loadedCount, setLoadedCount] = useState(0)
  const [progress, setProgress] = useState(1)
  const imagesRef = useRef<HTMLImageElement[]>([])
  const sectionRef = useRef<HTMLElement | null>(null)
  const layerRef = useRef<HTMLDivElement | null>(null)

  const totalImages = SHOWCASE_IMAGES.length
  const revealed = reducedMotion || introDone

  useEffect(() => {
    resetShowcaseIntro()
    let cancelled = false

    SHOWCASE_IMAGES.forEach((src, index) => {
      const img = new window.Image()
      const handleDone = () => {
        if (!cancelled) setLoadedCount(c => c + 1)
      }
      img.onload = handleDone
      img.onerror = handleDone
      img.src = src
      imagesRef.current[index] = img
    })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (reducedMotion) {
      markShowcaseIntroDone()
    }
  }, [reducedMotion])

  useEffect(() => {
    if (introDone || reducedMotion) return
    const timer = window.setInterval(() => {
      setProgress(prev => Math.min(prev + 2, Math.max(Math.round((loadedCount / totalImages) * 100), prev)))
    }, 28)
    return () => window.clearInterval(timer)
  }, [introDone, reducedMotion, loadedCount, totalImages])

  useEffect(() => {
    if (introDone || reducedMotion || progress < 100) return
    const timer = window.setTimeout(() => {
      markShowcaseIntroDone()
    }, 420)
    return () => window.clearTimeout(timer)
  }, [introDone, reducedMotion, progress])

  useEffect(() => {
    if (revealed) return
    const html = document.documentElement
    const prevOverflow = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      html.style.overflow = prevOverflow
    }
  }, [revealed])

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    if (reducedMotion) {
      layer.style.opacity = '1'
      return
    }
    const updateFade = () => {
      const section = sectionRef.current
      if (!section) return
      const { scrollY } = getShowcaseScrollSnapshot()
      const h = Math.max(1, section.offsetHeight)
      const ratio = Math.max(0, Math.min(1, scrollY / (h * 0.45)))
      layer.style.opacity = String(1 - ratio)
    }
    updateFade()
    return subscribeShowcaseScroll(updateFade)
  }, [reducedMotion])

  const revealStyle = (delaySec: number) => ({
    opacity: revealed ? 1 : 0,
    transform: revealed ? 'translateY(0)' : `translateY(${reducedMotion ? 0 : 24}px)`,
    transitionDelay: reducedMotion ? '0s' : `${delaySec}s`,
  })

  return (
    <section
      ref={sectionRef}
      id="top"
      aria-labelledby="showcase-hero-title"
      className="relative flex h-svh min-h-[640px] items-center justify-center"
    >
      <div ref={layerRef} className="absolute inset-0 flex items-center justify-center">
        <div
          aria-hidden="true"
          className="sc-hero-canvas-wrap pointer-events-none absolute inset-0"
          style={{
            opacity: revealed ? 1 : 0,
            transform: revealed ? 'scale(1)' : 'scale(0.96)',
            transitionDelay: reducedMotion ? '0s' : '0.15s',
          }}
        >
          <OrbitalRingCanvas imagesRef={imagesRef} reducedMotion={reducedMotion} />
        </div>

        <div className="relative z-10 flex max-w-3xl flex-col items-center px-6 text-center">
          <h1
            id="showcase-hero-title"
            className="sc-hero-reveal mt-5 text-[clamp(42px,7.2vw,84px)] leading-[1.06] font-medium tracking-tight text-balance"
            style={{ color: 'var(--sc-foreground)', ...revealStyle(0.55) }}
          >
            {SHOWCASE_HERO_COPY.title}
          </h1>

          <p
            className="sc-hero-reveal mt-6 max-w-md text-base leading-relaxed"
            style={{ color: 'var(--sc-muted-foreground)', ...revealStyle(0.67) }}
          >
            {SHOWCASE_HERO_COPY.description}
          </p>

          <div
            className="sc-hero-reveal mt-9 flex flex-wrap items-center justify-center gap-3"
            style={revealStyle(0.79)}
          >
            <MagneticLink
              href="#showcase-film"
              reducedMotion={reducedMotion}
              className="sc-focus-ring inline-flex h-13 items-center rounded-full px-8 text-sm font-medium whitespace-nowrap transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--sc-foreground)',
                color: 'var(--sc-background)',
              }}
            >
              {SHOWCASE_HERO_COPY.primaryCta}
            </MagneticLink>

            <Link
              to="/"
              className="sc-focus-ring inline-flex h-13 items-center rounded-full border px-8 text-sm font-medium whitespace-nowrap transition-colors"
              style={{
                backgroundColor: 'var(--sc-background)',
                color: 'var(--sc-foreground)',
                borderColor: 'var(--sc-border)',
              }}
            >
              {SHOWCASE_HERO_COPY.secondaryCta}
            </Link>
          </div>
        </div>
      </div>

      {!reducedMotion && <IntroPreloader progress={progress} done={introDone} />}
    </section>
  )
}
