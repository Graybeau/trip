import { useCallback, useEffect, useRef } from 'react'
import { scrollToTop, useScrollFrame, useScrollTrigger } from '@/composables/useScroll'
import { t, useLocale } from '@/i18n'

const RADIUS = 21
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function BackToTop() {
  useLocale()
  const visible = useScrollTrigger(800)
  const ringRef = useRef<SVGCircleElement | null>(null)
  const maxRef = useRef(0)

  const measure = useCallback(() => {
    maxRef.current = document.documentElement.scrollHeight - window.innerHeight
  }, [])

  const paint = useCallback(() => {
    const ratio = maxRef.current > 0 ? Math.min(1, Math.max(0, window.scrollY / maxRef.current)) : 0
    ringRef.current?.style.setProperty('stroke-dashoffset', String(CIRCUMFERENCE * (1 - ratio)))
  }, [])

  useEffect(() => {
    measure()
    if (!('ResizeObserver' in window)) return
    const ro = new ResizeObserver(() => {
      measure()
      paint()
    })
    ro.observe(document.body)
    return () => ro.disconnect()
  }, [measure, paint])

  useScrollFrame(paint)

  return (
    <button
      className={`backtop cursor-pointer rounded-full border-0${visible ? ' on' : ''}`}
      type="button"
      aria-label={t('common.backToTop')}
      tabIndex={visible ? undefined : -1}
      onClick={scrollToTop}
    >
      <svg className="backtop-ring" viewBox="0 0 48 48" aria-hidden="true">
        <circle className="backtop-ring__track" cx="24" cy="24" r={RADIUS} />
        <circle
          ref={ringRef}
          className="backtop-ring__bar"
          cx="24"
          cy="24"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE}
        />
      </svg>
      <svg className="backtop-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
      </svg>
    </button>
  )
}
