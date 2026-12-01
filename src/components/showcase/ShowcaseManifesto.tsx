import { useEffect, useMemo, useRef } from 'react'
import { SHOWCASE_MANIFESTO } from '@/data/showcase'
import {
  getShowcaseScrollSnapshot,
  subscribeShowcaseScroll,
  useShowcaseReducedMotion,
} from './showcaseStore'

export function ShowcaseManifesto() {
  const reducedMotion = useShowcaseReducedMotion()
  const paraRef = useRef<HTMLParagraphElement | null>(null)
  const unitRefs = useRef<(HTMLSpanElement | null)[]>([])

  const tokens = useMemo(() => Array.from(SHOWCASE_MANIFESTO), [])

  useEffect(() => {
    if (reducedMotion) return
    const update = () => {
      const p = paraRef.current
      if (!p) return
      const { scrollY } = getShowcaseScrollSnapshot()
      const vh = window.innerHeight
      const docTop = p.getBoundingClientRect().top + window.scrollY
      // Equivalent to offset: ["start 0.85", "start 0.3"]
      const startScroll = docTop - vh * 0.85
      const endScroll = docTop - vh * 0.3
      const span = Math.max(1, endScroll - startScroll)
      const progress = Math.max(0, Math.min(1, (scrollY - startScroll) / span))

      const count = tokens.length
      for (let i = 0; i < count; i += 1) {
        const el = unitRefs.current[i]
        if (!el) continue
        const s = i / count
        const e = s + 1 / count
        const local = Math.max(0, Math.min(1, (progress - s) / (e - s)))
        el.style.opacity = (0.12 + 0.88 * local).toFixed(3)
      }
    }

    update()
    const unsub = subscribeShowcaseScroll(update)
    window.addEventListener('resize', update, { passive: true })
    return () => {
      unsub()
      window.removeEventListener('resize', update)
    }
  }, [reducedMotion, tokens.length])

  return (
    <section
      id="showcase-manifesto"
      aria-label="旅行摄影宣言"
      className="mx-auto max-w-[1440px] scroll-mt-24 px-5 py-28 sm:px-8 sm:py-40 lg:px-10"
    >
      <p
        ref={paraRef}
        className="max-w-4xl text-[clamp(26px,4.2vw,52px)] leading-[1.28] font-medium tracking-tight"
        style={{ color: 'var(--sc-foreground)' }}
      >
        {reducedMotion
          ? SHOWCASE_MANIFESTO
          : tokens.map((char, idx) => (
              <span
                key={idx}
                ref={el => {
                  unitRefs.current[idx] = el
                }}
                style={{ opacity: 0.12 }}
              >
                {char}
              </span>
            ))}
      </p>
    </section>
  )
}
