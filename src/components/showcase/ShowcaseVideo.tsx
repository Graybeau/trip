import { useEffect, useRef, useState } from 'react'
import { ArrowDown, Pause, Play } from 'lucide-react'
import { SHOWCASE_HERO_COPY, SHOWCASE_REEL_FRAMES } from '@/data/showcase'
import {
  getShowcaseScrollSnapshot,
  subscribeShowcaseScroll,
  useShowcaseReducedMotion,
} from './showcaseStore'

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function lerpRange(progress: number, inStart: number, inEnd: number, outStart: number, outEnd: number): number {
  if (inEnd === inStart) return outEnd
  const t = clamp01((progress - inStart) / (inEnd - inStart))
  return outStart + (outEnd - outStart) * t
}

export function ShowcaseVideo() {
  const reducedMotion = useShowcaseReducedMotion()
  const sectionRef = useRef<HTMLElement | null>(null)
  const labelRef = useRef<HTMLParagraphElement | null>(null)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const scrollHintRef = useRef<HTMLDivElement | null>(null)

  const [frameIndex, setFrameIndex] = useState(0)
  const [playing, setPlaying] = useState(true)

  useEffect(() => {
    if (reducedMotion || !playing) return
    const timer = window.setInterval(() => {
      setFrameIndex(prev => (prev + 1) % SHOWCASE_REEL_FRAMES.length)
    }, 4500)
    return () => window.clearInterval(timer)
  }, [reducedMotion, playing])

  useEffect(() => {
    if (reducedMotion) return

    const update = () => {
      const section = sectionRef.current
      const box = boxRef.current
      const label = labelRef.current
      const hint = scrollHintRef.current
      if (!section || !box || !label || !hint) return

      const w = window.innerWidth
      const h = window.innerHeight
      const pad = w >= 1024 ? 40 : w >= 640 ? 32 : 20
      const maxWidth = Math.min(w, 1440) - 2 * pad
      const maxHeight = Math.max(280, h - 96 - 24)
      const startY = h - 50 - 96

      const { scrollY } = getShowcaseScrollSnapshot()
      const maxScroll = Math.max(1, section.offsetHeight - h)
      const rectTop = section.getBoundingClientRect().top + window.scrollY
      const progress = clamp01((scrollY - rectTop) / maxScroll)

      const curWidth = lerpRange(progress, 0, 0.55, Math.min(400, maxWidth), maxWidth)
      const curHeight = lerpRange(progress, 0, 0.55, 260, maxHeight)
      const curY = lerpRange(progress, 0, 0.55, startY, 0)
      const labelOpacity = lerpRange(progress, 0, 0.1, 1, 0)

      let hintOpacity = 0
      if (progress >= 0.55 && progress < 0.65) {
        hintOpacity = lerpRange(progress, 0.55, 0.65, 0, 1)
      } else if (progress >= 0.65 && progress < 0.9) {
        hintOpacity = 1
      } else if (progress >= 0.9) {
        hintOpacity = lerpRange(progress, 0.9, 0.98, 1, 0)
      }

      box.style.width = `${curWidth.toFixed(1)}px`
      box.style.height = `${curHeight.toFixed(1)}px`
      box.style.transform = `translate3d(-50%, ${curY.toFixed(1)}px, 0)`

      label.style.opacity = labelOpacity.toFixed(3)
      label.style.transform = `translate3d(-50%, ${(96 + curY - 44).toFixed(1)}px, 0)`

      hint.style.opacity = hintOpacity.toFixed(3)
    }

    update()
    const unsub = subscribeShowcaseScroll(update)
    window.addEventListener('resize', update, { passive: true })
    return () => {
      unsub()
      window.removeEventListener('resize', update)
    }
  }, [reducedMotion])

  const activeFrame = SHOWCASE_REEL_FRAMES[frameIndex] ?? SHOWCASE_REEL_FRAMES[0]!

  const renderReelContent = () => (
    <div className="relative h-full w-full overflow-hidden bg-black">
      {SHOWCASE_REEL_FRAMES.map((frame, idx) => (
        <img
          key={frame.src}
          src={frame.src}
          alt={frame.caption}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${playing && !reducedMotion ? 'sc-reel-frame' : ''}`}
          style={{ opacity: idx === frameIndex ? 1 : 0 }}
        />
      ))}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.48) 100%)',
        }}
      />
      <div className="pointer-events-auto absolute inset-x-5 bottom-5 flex items-end justify-between gap-4 text-white">
        <div>
          <p className="font-mono text-[11px] tracking-wider uppercase opacity-75">
            {activeFrame.location}
          </p>
          <p className="mt-1 text-sm font-medium sm:text-base">{activeFrame.caption}</p>
        </div>
        <button
          type="button"
          onClick={() => setPlaying(prev => !prev)}
          aria-label={playing ? '暂停影像播放' : '继续影像播放'}
          className="sc-focus-ring flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
        >
          {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4 fill-current" aria-hidden="true" />}
        </button>
      </div>
    </div>
  )

  if (reducedMotion) {
    return (
      <section
        id="showcase-film"
        aria-label="影像展示"
        className="flex min-h-svh flex-col items-center justify-center gap-8 px-6 py-24"
      >
        <p className="flex items-center gap-2.5 text-sm font-medium" style={{ color: 'var(--sc-foreground)' }}>
          <Play className="size-3.5 fill-current" aria-hidden="true" />
          {SHOWCASE_HERO_COPY.videoTeaser}
        </p>
        <div
          className="relative w-full overflow-hidden rounded-3xl bg-black"
          style={{ maxWidth: 1440, aspectRatio: '16 / 9' }}
        >
          {renderReelContent()}
        </div>
      </section>
    )
  }

  return (
    <section
      ref={sectionRef}
      id="showcase-film"
      aria-label="影像展示"
      className="pointer-events-none relative z-20 [margin-top:-100svh] h-[180svh]"
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        <p
          ref={labelRef}
          className="absolute top-0 left-1/2 flex items-center gap-2.5 text-xs font-medium whitespace-nowrap"
          style={{ color: 'var(--sc-foreground)' }}
        >
          <Play className="size-3 fill-current" aria-hidden="true" />
          {SHOWCASE_HERO_COPY.videoTeaser}
        </p>

        <div
          ref={boxRef}
          className="absolute left-1/2 overflow-hidden rounded-3xl bg-black shadow-2xl"
          style={{ top: 96 }}
        >
          {renderReelContent()}

          <div
            ref={scrollHintRef}
            aria-hidden="true"
            className="pointer-events-none absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/55 py-2 pr-3 pl-4 text-white/90"
            style={{ opacity: 0 }}
          >
            <span className="text-[11px] font-medium tracking-wider uppercase">Scroll down</span>
            <span className="sc-scroll-arrow inline-flex">
              <ArrowDown className="size-3.5" strokeWidth={1.5} />
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
