import { useCallback, useEffect, useRef, useState } from 'react'
import type React from 'react'
import { BrandMark } from '@/components/BrandMark'
import { LocaleSwitcher } from '@/components/LocaleSwitcher'
import { BackButton } from '@/components/trip/BackButton'
import { scrollToId, useHeroPassed, useScrollProgress } from '@/composables/useScroll'
import { useScrollSpy } from '@/composables/useScrollSpy'
import { useTripData } from '@/composables/useTripData'
import { getLongform } from '@/data/longform'
import { t, useLocale } from '@/i18n'

export function TripNav() {
  const locale = useLocale()
  const { detail, presentation, trip } = useTripData()
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const linksRef = useRef<HTMLDivElement | null>(null)
  const [clickOverride, setClickOverride] = useState<{ href: string; spied: string } | null>(null)
  const [indicator, setIndicator] = useState({ x: 0, w: 0, on: false })

  const barRef = useScrollProgress()
  const visible = useHeroPassed(sentinelRef)

  const links = [
    { href: '#days', label: t('trip.nav.days') },
    ...(getLongform(trip.slug) ? [{ href: '#route-story', label: t('trip.nav.story') }] : []),
    { href: '#cost', label: t('trip.nav.cost') },
    ...(detail.vehicles.length ? [{ href: '#cars', label: t('trip.nav.cars') }] : []),
    ...(detail.faqs.length ? [{ href: '#faq', label: t('trip.nav.faq') }] : []),
    ...(detail.tips.length ? [{ href: '#tips', label: t('trip.nav.tips') }] : []),
  ]

  const spied = useScrollSpy(links.map(link => link.href.slice(1)), { endId: 'trip-end' })
  const activeHref = clickOverride && clickOverride.spied === spied ? clickOverride.href : (spied ? `#${spied}` : '')

  const placeIndicator = useCallback(() => {
    const wrap = linksRef.current
    const active = wrap?.querySelector<HTMLElement>('a.active')
    if (!wrap || !active) {
      setIndicator(prev => (prev.on ? { ...prev, on: false } : prev))
      return
    }
    const nextX = active.offsetLeft
    const nextW = active.offsetWidth
    setIndicator(prev => (prev.on && prev.x === nextX && prev.w === nextW ? prev : { x: nextX, w: nextW, on: true }))
    if (wrap.scrollWidth > wrap.clientWidth) {
      const target = active.offsetLeft - (wrap.clientWidth - active.offsetWidth) / 2
      wrap.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
    }
  }, [])

  useEffect(() => {
    const raf = requestAnimationFrame(placeIndicator)
    return () => cancelAnimationFrame(raf)
  }, [activeHref, locale, placeIndicator])

  useEffect(() => {
    window.addEventListener('resize', placeIndicator, { passive: true })
    void document.fonts?.ready.then(placeIndicator)
    return () => window.removeEventListener('resize', placeIndicator)
  }, [placeIndicator])

  function onNavClick(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
    event.preventDefault()
    const id = href.slice(1)
    history.replaceState(history.state, '', href)
    scrollToId(id)
    setClickOverride({ href, spied })
  }

  return (
    <>
      <div id="hero-end" ref={sentinelRef} className="nav-sentinel" aria-hidden="true"></div>
      <nav className={`nav${visible ? ' is-on' : ''}`} inert={visible ? undefined : true} aria-label={t('trip.navAria')}>
        <div className="wrap">
          <div className="nav__inner flex items-center justify-between gap-4">
            <div className="nav-left flex min-w-0 items-center">
              <BackButton variant="nav" />
              <BrandMark className="nav-brand" size="sm" route={presentation.navBrand.join(' · ')} />
            </div>
            <div ref={linksRef} className="nav__links relative flex items-center">
              {links.map(link => (
                <a
                  key={link.href}
                  href={link.href}
                  className={activeHref === link.href ? 'active whitespace-nowrap' : 'whitespace-nowrap'}
                  aria-current={activeHref === link.href ? 'location' : undefined}
                  onClick={event => onNavClick(event, link.href)}
                >
                  {link.label}
                </a>
              ))}
              <span
                className={`nav-indicator${indicator.on ? ' on' : ''}`}
                style={{ transform: `translateX(${indicator.x}px)`, width: `${indicator.w}px` }}
                aria-hidden="true"
              ></span>
            </div>
            <div className="nav-cta hidden shrink-0 items-center min-[1100px]:flex">
              <LocaleSwitcher className="nav-locale" />
            </div>
          </div>
        </div>
        <div className="nav__progress"><i ref={barRef}></i></div>
      </nav>
    </>
  )
}
