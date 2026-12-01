import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { tripHref } from '@/composables/shareUrl'
import { markVariantSwitch, useRouteVariants } from '@/composables/useRouteVariants'
import { useTripData } from '@/composables/useTripData'
import { closeVariantMenu, getVariantMenu, useVariantMenu, VARIANT_MENU_ID } from '@/composables/useVariantMenu'
import { t, useLocale } from '@/i18n'

const POPOVER_W = 300
const GAP = 8

export function VariantMenu() {
  useLocale()
  const { trip } = useTripData()
  const { siblings, enabled } = useRouteVariants()
  const menu = useVariantMenu()
  const panelRef = useRef<HTMLDivElement | null>(null)
  const host = menu.open && typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.trip-page') : null

  useEffect(() => {
    if (!menu.open) return

    let frame = 0
    let lockedOverflow: { html: string; body: string } | null = null

    function place() {
      const el = panelRef.current
      const state = getVariantMenu()
      const trigger = state.trigger
      if (!el || !trigger || state.mode !== 'popover') return
      const rect = trigger.getBoundingClientRect()
      const left = Math.min(Math.max(GAP, rect.left), window.innerWidth - POPOVER_W - GAP)
      const below = rect.bottom + GAP
      const fitsBelow = below + el.offsetHeight <= window.innerHeight - GAP
      const top = fitsBelow ? below : Math.max(GAP, rect.top - GAP - el.offsetHeight)
      el.style.left = `${left}px`
      el.style.top = `${top}px`
    }

    function schedulePlace() {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        place()
      })
    }

    function clickables() {
      return Array.from(panelRef.current?.querySelectorAll<HTMLElement>('a.variant-menu__item') ?? [])
    }

    function onKeydown(event: KeyboardEvent) {
      const state = getVariantMenu()
      if (!state.open) return
      if (event.key === 'Escape') {
        event.preventDefault()
        closeVariantMenu()
        return
      }
      const items = clickables()
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!items.length || !panelRef.current?.contains(document.activeElement)) return
        event.preventDefault()
        const index = items.indexOf(document.activeElement as HTMLElement)
        const next = index < 0
          ? (event.key === 'ArrowDown' ? 0 : items.length - 1)
          : event.key === 'ArrowDown'
            ? (index + 1) % items.length
            : (index - 1 + items.length) % items.length
        items[next]?.focus({ preventScroll: true })
        return
      }
      if (event.key === 'Tab' && state.mode === 'sheet' && panelRef.current) {
        const focusables = Array.from(panelRef.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled])'))
        if (!focusables.length) return
        const first = focusables[0]!
        const last = focusables[focusables.length - 1]!
        const active = document.activeElement
        if (!panelRef.current.contains(active)) { event.preventDefault(); first.focus({ preventScroll: true }) }
        else if (active === panelRef.current) { event.preventDefault(); (event.shiftKey ? last : first).focus({ preventScroll: true }) }
        else if (event.shiftKey && active === first) { event.preventDefault(); last.focus({ preventScroll: true }) }
        else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus({ preventScroll: true }) }
      }
    }

    function onOutsideClick(event: MouseEvent) {
      const state = getVariantMenu()
      if (!state.open || state.mode !== 'popover') return
      const node = event.target as Node
      if (panelRef.current?.contains(node) || state.trigger?.contains(node)) return
      closeVariantMenu(false)
      requestAnimationFrame(() => {
        const active = document.activeElement
        const interactive = !!active && active.matches('a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')
        if (!interactive) state.trigger?.focus({ preventScroll: true })
      })
    }

    function onResize() {
      const state = getVariantMenu()
      const isSheet = window.matchMedia('(max-width: 640px)').matches
      if (state.open && (isSheet ? 'sheet' : 'popover') !== state.mode) closeVariantMenu(false)
      else schedulePlace()
    }

    if (menu.mode === 'sheet') {
      lockedOverflow = { html: document.documentElement.style.overflow, body: document.body.style.overflow }
      document.documentElement.style.overflow = 'hidden'
      document.body.style.overflow = 'hidden'
    }

    document.addEventListener('keydown', onKeydown)
    document.addEventListener('click', onOutsideClick, true)
    window.addEventListener('scroll', schedulePlace, { passive: true })
    window.addEventListener('resize', onResize)

    const raf = requestAnimationFrame(() => {
      place()
      if (menu.viaKeyboard) clickables()[0]?.focus({ preventScroll: true })
      else panelRef.current?.focus({ preventScroll: true })
    })

    return () => {
      cancelAnimationFrame(raf)
      if (frame) cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKeydown)
      document.removeEventListener('click', onOutsideClick, true)
      window.removeEventListener('scroll', schedulePlace)
      window.removeEventListener('resize', onResize)
      if (lockedOverflow) {
        document.documentElement.style.overflow = lockedOverflow.html
        document.body.style.overflow = lockedOverflow.body
        lockedOverflow = null
      }
    }
  }, [menu.open, menu.mode, menu.viaKeyboard])

  useEffect(() => () => {
    if (getVariantMenu().open) closeVariantMenu(false)
  }, [])

  function pick(slug: string) {
    markVariantSwitch(slug, 'days')
    closeVariantMenu(false)
  }

  if (!enabled || !host || !menu.open) return null

  return createPortal(
    <>
      {menu.mode === 'sheet' && <div className="variant-backdrop" onClick={() => closeVariantMenu()}></div>}
      <div
        id={VARIANT_MENU_ID}
        ref={panelRef}
        className={`variant-menu${menu.mode === 'sheet' ? ' is-sheet' : ''}`}
        tabIndex={-1}
        role={menu.mode === 'sheet' ? 'dialog' : 'group'}
        aria-modal={menu.mode === 'sheet' ? true : undefined}
        aria-label={t('trip.routeVariantChoose')}
      >
        {menu.mode === 'sheet' && (
          <div className="variant-menu__head flex items-center justify-between">
            <h3 className="font-semibold">{t('trip.routeVariantChoose')}</h3>
            <button className="variant-menu__close h-11 w-11 cursor-pointer rounded-full border-0 bg-transparent" type="button" aria-label={t('trip.routeVariantClose')} onClick={() => closeVariantMenu()}>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        )}
        <ul className="variant-menu__list list-none">
          {siblings.map(item => {
            const isCurrent = item.slug === trip.slug
            const content = (
              <>
                <span className="variant-menu__mark" aria-hidden="true">{isCurrent ? '✓' : ''}</span>
                <span className="variant-menu__title"><b>{item.variant?.label} · {item.variant?.note}</b></span>
                <span className="variant-menu__days">{t('trip.routeVariantDays', { n: item.days })}</span>
                {item.variant?.summary && <span className="variant-menu__desc">{item.variant.summary}</span>}
              </>
            )
            return (
              <li key={item.slug}>
                {isCurrent ? (
                  <span className="variant-menu__item is-current" aria-current="page">
                    {content}
                  </span>
                ) : (
                  <Link
                    className="variant-menu__item"
                    to={tripHref(item.slug, '#days')}
                    title={item.title}
                    replace
                    onClick={() => pick(item.slug)}
                  >
                    {content}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </>,
    host,
  )
}
