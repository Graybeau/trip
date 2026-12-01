import { useCallback, useEffect, useRef, useState } from 'react'
import type React from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { useTripData } from '@/composables/useTripData'
import { itineraryCopy } from '@/data/itinerary'
import { anchorOffsetFor, prefersReducedMotion, scrollToId } from '@/composables/useScroll'
import { useScrollSpy } from '@/composables/useScrollSpy'
import { subscribeDayJump } from '@/composables/useDayJump'
import { useRouteVariants } from '@/composables/useRouteVariants'
import { toggleVariantMenu, useVariantMenu, VARIANT_MENU_ID } from '@/composables/useVariantMenu'
import { t, useLocale } from '@/i18n'
import { DayTimeline } from './DayTimeline'
import { SectionIcon } from './SectionIcon'
import { RouteSwitch } from './RouteSwitch'
import { VariantMenu } from './VariantMenu'

function buildInitialExpanded(dayIds: string[], initialHash: string) {
  const hashId = initialHash.replace(/^#/, '')
  const map: Record<string, boolean> = {}
  dayIds.forEach((id, index) => {
    map[id] = index === 0 || id === hashId
  })
  return map
}

export function DaySection() {
  useLocale()
  const { days, trip, routeDiagram } = useTripData()
  const location = useLocation()
  const { current: currentVariant, enabled: hasVariants, hasOverview } = useRouteVariants()
  const variantMenu = useVariantMenu()

  const dayIds = days.map(day => day.id)
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>(() => buildInitialExpanded(dayIds, location.hash))
  const [jumpOverride, setJumpOverride] = useState<{ id: string; spied: string } | null>(null)
  const jumpListRef = useRef<HTMLOListElement | null>(null)
  const firstMountRef = useRef(true)

  const spiedDay = useScrollSpy(dayIds, {
    line: first => anchorOffsetFor(first) + 24,
    leadRatio: 0.6,
  })
  const activeDay = jumpOverride && jumpOverride.spied === spiedDay ? jumpOverride.id : spiedDay
  const spiedDayRef = useRef(spiedDay)
  useEffect(() => {
    spiedDayRef.current = spiedDay
  }, [spiedDay])

  useEffect(() => {
    const list = jumpListRef.current
    const link = list?.querySelector<HTMLElement>(`[data-day="${activeDay}"]`)
    if (!list || !link || list.scrollWidth <= list.clientWidth) return
    const delta = link.getBoundingClientRect().left - list.getBoundingClientRect().left
    const target = list.scrollLeft + delta - (list.clientWidth - link.offsetWidth) / 2
    const max = list.scrollWidth - list.clientWidth
    list.scrollTo({ left: Math.min(max, Math.max(0, target)), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [activeDay])

  const jumpToDay = useCallback((id: string, updateHash = true) => {
    if (!days.some(day => day.id === id)) return
    setExpandedMap(prev => ({ ...prev, [id]: true }))
    if (updateHash) history.replaceState(history.state, '', `#${id}`)
    requestAnimationFrame(() => {
      scrollToId(id)
      setJumpOverride({ id, spied: spiedDayRef.current })
    })
  }, [days])

  useEffect(() => subscribeDayJump(id => jumpToDay(id)), [jumpToDay])

  useEffect(() => {
    const hash = location.hash.replace(/^#/, '')
    if (!hash) {
      firstMountRef.current = false
      return
    }
    const match = days.find(day => day.id === hash)
    if (!match) {
      firstMountRef.current = false
      return
    }
    const shouldScroll = !firstMountRef.current
    firstMountRef.current = false
    if (!shouldScroll) return
    const raf = requestAnimationFrame(() => {
      setExpandedMap(prev => (prev[match.id] ? prev : { ...prev, [match.id]: true }))
      requestAnimationFrame(() => scrollToId(match.id))
    })
    return () => cancelAnimationFrame(raf)
  }, [location.hash, days])

  const handleDayToggle = useCallback((id: string, next: boolean) => {
    setExpandedMap(prev => ({ ...prev, [id]: next }))
  }, [])

  const allExpanded = days.length > 0 && days.every(day => expandedMap[day.id])
  function toggleAll() {
    const next = !allExpanded
    const map: Record<string, boolean> = {}
    days.forEach(day => { map[day.id] = next })
    setExpandedMap(map)
  }

  const jumpItems = days.map(day => {
    const node = routeDiagram?.nodes.find(item => item.day === day.label)
    const name = node?.name ?? day.stops[day.stops.length - 1] ?? ''
    return { id: day.id, label: day.label, name }
  })

  const variantAria = currentVariant
    ? t('trip.routeVariantTriggerAria', { label: currentVariant.label, note: currentVariant.note })
    : ''

  function onVariantTrigger(event: React.MouseEvent<HTMLButtonElement>) {
    toggleVariantMenu(event.currentTarget, event.detail === 0)
  }

  return (
    <section id="days" className="days">
      <div className="wrap">
        <AnimatedContent className="days-heading flex items-center justify-between gap-4" distance={24} duration={0.6}>
          <h2><SectionIcon name="itinerary" />{itineraryCopy.title}</h2>
          <button className="itinerary-toggle-all shrink-0 cursor-pointer rounded-pill" type="button" onClick={toggleAll}>
            {allExpanded ? t('itinerary.collapseAll') : t('itinerary.expandAll')}
          </button>
        </AnimatedContent>
        {!hasOverview && <RouteSwitch />}
        <div className="days-layout min-[1100px]:grid">
          <nav className={`day-jump${hasVariants ? ' day-jump--variants' : ''}`} aria-label={t('itinerary.jumpAria')}>
            {hasVariants && currentVariant && (
              <>
                <div className="day-variant">
                  <div className="day-variant__name font-semibold">{currentVariant.label}</div>
                  <div className="day-variant__note">{currentVariant.note}</div>
                  <button
                    className="day-variant__trigger inline-flex cursor-pointer items-center gap-1"
                    type="button"
                    data-variant-trigger
                    aria-expanded={variantMenu.open && variantMenu.trigger?.classList.contains('day-variant__trigger') ? true : false}
                    aria-controls={VARIANT_MENU_ID}
                    onClick={onVariantTrigger}
                  >
                    {t('trip.routeVariantSwitch')}
                    <svg className="variant-caret" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                      <path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </div>
                <button
                  className="day-jump__variant inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap min-[1100px]:hidden"
                  type="button"
                  data-variant-trigger
                  aria-label={variantAria}
                  aria-expanded={variantMenu.open && variantMenu.trigger?.classList.contains('day-jump__variant') ? true : false}
                  aria-controls={VARIANT_MENU_ID}
                  onClick={onVariantTrigger}
                >
                  {currentVariant.label}
                  <svg className="variant-caret" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                    <path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <span className="day-jump__sep shrink-0" aria-hidden="true"></span>
              </>
            )}
            <ol ref={jumpListRef} className="day-jump__list list-none">
              {jumpItems.map(item => (
                <li key={item.id}>
                  <a
                    className={`day-jump__link${activeDay === item.id ? ' is-active' : ''}`}
                    href={`#${item.id}`}
                    data-day={item.id}
                    aria-current={activeDay === item.id ? 'location' : undefined}
                    aria-label={`${item.label} ${item.name}`}
                    onClick={event => {
                      event.preventDefault()
                      jumpToDay(item.id)
                    }}
                  >
                    <b>{item.label}</b>
                    <span>{item.name}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="itinerary-card">
            <h3 className="sr-only">
              {t('itinerary.heading', { days: trip.days, nights: trip.nights })}
              {hasVariants && currentVariant && (
                <>
                  {' '}
                  <span className="itinerary-heading__variant">· {currentVariant.label} {currentVariant.note}</span>
                </>
              )}
            </h3>
            {days.map(day => (
              <DayTimeline
                key={day.id}
                day={day}
                expanded={!!expandedMap[day.id]}
                onToggle={handleDayToggle}
              />
            ))}
          </div>
        </div>
      </div>
      <VariantMenu />
    </section>
  )
}
