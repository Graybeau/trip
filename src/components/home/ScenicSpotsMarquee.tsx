import { useEffect, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { tripHref } from '@/composables/shareUrl'
import { getSpotMarqueeItems, SPOT_ROUTE_COUNT, SPOT_TOTAL_COUNT, type SpotMarqueeItem } from '@/data/spotMarquee'
import { t, useLocale } from '@/i18n'

const SCROLL_PARALLAX = 0.24
const DAMPING = 0.16

function SpotPillRow({
  items,
  dupKey,
  hidden = false,
}: {
  items: SpotMarqueeItem[]
  dupKey: string
  hidden?: boolean
}) {
  return (
    <div className="spots-marquee-group" aria-hidden={hidden || undefined}>
      {items.map(spot => (
        <Link
          key={`${dupKey}-${spot.id}`}
          className="spot-pill"
          to={tripHref(spot.slug, `#${spot.dayId}`)}
          tabIndex={hidden ? -1 : undefined}
        >
          <img
            className="spot-pill-thumb"
            src={spot.thumb}
            alt=""
            width={36}
            height={36}
            decoding="async"
            loading="eager"
          />
          <span className="spot-pill-title">{spot.title}</span>
          <span className="spot-pill-meta">{spot.routeShortLabel} · {spot.dayLabel}</span>
        </Link>
      ))}
    </div>
  )
}

/** 首页「全部路线景点」双行胶囊墙：汇总现有所有路线景点及封面图，仅在页面滚动时触发上下行双向滑动。 */
export function ScenicSpotsMarquee() {
  const locale = useLocale()
  const items = useMemo(() => getSpotMarqueeItems(locale), [locale])
  const [topRow, bottomRow] = useMemo(() => {
    const rowA: SpotMarqueeItem[] = []
    const rowB: SpotMarqueeItem[] = []
    items.forEach((item, index) => {
      if (index % 2 === 0) rowA.push(item)
      else rowB.push(item)
    })
    return [rowA, rowB]
  }, [items])

  const sectionRef = useRef<HTMLElement | null>(null)
  const trackRefs = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null])

  useEffect(() => {
    const section = sectionRef.current
    const tracks = [trackRefs.current[0], trackRefs.current[1]]
    if (!section || typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const wrapSizes = [0, 0]
    let targetShift = window.scrollY * SCROLL_PARALLAX
    let currentShift = targetShift
    let rafId = 0

    const measure = () => {
      tracks.forEach((track, idx) => {
        if (!track) return
        const group = track.firstElementChild as HTMLElement | null
        const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap || '12') || 12
        const unit = group ? group.offsetWidth + gap : track.scrollWidth / 2
        if (unit > 0) wrapSizes[idx] = unit
      })
    }

    const wrap = (value: number, span: number) => {
      if (span <= 0) return value
      return (((value % span) + span) % span) - span
    }

    const applyTransforms = (shift: number) => {
      tracks.forEach((track, idx) => {
        const span = wrapSizes[idx]
        if (!track || span <= 0) return
        // 上行（idx=0）：下滚右移 / 上滚左移；下行（idx=1）：下滚左移 / 上滚右移
        const raw = idx === 0 ? -span * 0.5 + shift : -span * 0.5 - shift
        const wrapped = wrap(raw, span)
        track.style.transform = `translate3d(${wrapped.toFixed(2)}px, 0, 0)`
      })
    }

    const tick = () => {
      const diff = targetShift - currentShift
      if (Math.abs(diff) <= 0.05) {
        currentShift = targetShift
        applyTransforms(currentShift)
        rafId = 0
        return
      }
      currentShift += diff * DAMPING
      applyTransforms(currentShift)
      rafId = requestAnimationFrame(tick)
    }

    const onScroll = () => {
      targetShift = window.scrollY * SCROLL_PARALLAX
      if (!rafId) rafId = requestAnimationFrame(tick)
    }

    const onResize = () => {
      measure()
      applyTransforms(currentShift)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })

    measure()
    applyTransforms(currentShift)

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      if (rafId) cancelAnimationFrame(rafId)
      tracks.forEach(track => {
        if (track) track.style.transform = ''
      })
    }
  }, [items.length, locale])

  if (!items.length) return null

  return (
    <section
      ref={sectionRef}
      id="scenic-spots"
      className="spots-marquee-section"
      aria-labelledby="spots-marquee-title"
    >
      <div className="container">
        <AnimatedContent className="spots-marquee-head" distance={24} duration={0.65} stagger={0.08}>
          <h2 id="spots-marquee-title">{t('home.spotsWall.title')}</h2>
          <p>{t('home.spotsWall.subtitle', { routes: SPOT_ROUTE_COUNT, count: SPOT_TOTAL_COUNT })}</p>
        </AnimatedContent>
      </div>

      <div className="spots-marquee-viewport" aria-label={t('home.spotsWall.aria')}>
        {[topRow, bottomRow].map((rowItems, rowIndex) => (
          <div key={rowIndex} className="spots-marquee-row">
            <div
              ref={el => { trackRefs.current[rowIndex] = el }}
              className="spots-marquee-track"
            >
              <SpotPillRow items={rowItems} dupKey={`a-${rowIndex}`} />
              <SpotPillRow items={rowItems} dupKey={`b-${rowIndex}`} hidden />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
