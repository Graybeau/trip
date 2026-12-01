import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, Search } from 'lucide-react'
import { BrandMark } from '@/components/BrandMark'
import { LocaleSwitcher } from '@/components/LocaleSwitcher'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useScrollFrame } from '@/composables/useScroll'
import { dayTarget, featuredTrip, hasRoutes, routeCards, showRouteChips } from '@/data/home'
import { tripHref } from '@/composables/shareUrl'
import { scenerySlides } from '@/data/scenery'
import { imgSkeletonRef } from '@/hooks/imgSkeleton'
import { t, useLocale } from '@/i18n'

export function HomeHeader({
  stuck,
}: {
  stuck: boolean
}) {
  useLocale()
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const aboutDialogRef = useRef<HTMLDialogElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const aboutCloseButtonRef = useRef<HTMLButtonElement | null>(null)
  const scrollPctRef = useRef<HTMLSpanElement | null>(null)
  const [query, setQuery] = useState('')

  useScrollFrame(() => {
    const el = scrollPctRef.current
    if (!el) return
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    const pct = Math.round(Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100)))
    el.textContent = `${pct}%`
  })

  const keyword = query.trim().toLocaleLowerCase()

  const routeResults = routeCards.filter(route => {
    if (!keyword) return true
    return [route.title, route.desc, route.start, route.end, route.hero?.region ?? '', route.slug]
      .join(' ').toLocaleLowerCase().includes(keyword)
  })

  const results = scenerySlides.map((slide, index) => ({ slide, index })).filter(({ slide }) => {
    if (!keyword) return true
    return [
      ...slide.presentation.titleLines,
      slide.dayLabel,
      slide.presentation.region,
      slide.dayId,
      slide.presentation.lede,
    ].join(' ').toLocaleLowerCase().includes(keyword)
  })

  function openDialog() {
    setQuery('')
    if (searchInputRef.current) searchInputRef.current.value = ''
    const el = dialogRef.current
    if (!el || el.open) return
    el.showModal()
    requestAnimationFrame(() => {
      if (dialogRef.current?.open) searchInputRef.current?.focus()
    })
  }

  function closeDialog() {
    dialogRef.current?.close()
  }

  function openAbout() {
    const el = aboutDialogRef.current
    if (!el || el.open) return
    el.showModal()
    requestAnimationFrame(() => {
      aboutCloseButtonRef.current?.focus()
    })
  }

  function closeAbout() {
    aboutDialogRef.current?.close()
  }

  return (
    <>
      <header className={`site-header fixed inset-x-0 top-0 z-(--z-nav)${stuck ? ' is-stuck' : ''}`}>
        <div className="container site-header-inner relative flex items-center justify-between gap-2 min-[481px]:gap-4">
          <BrandMark />

          {scenerySlides.length > 0 && (
            <button
              type="button"
              className="header-center-pill"
              aria-label={t('home.search')}
              aria-haspopup="dialog"
              aria-controls="hero-explore-dialog"
              onClick={openDialog}
            >
              <Menu size={14} strokeWidth={2} aria-hidden="true" focusable="false" />
              <span>{t('home.groupRoutes')}</span>
              <span ref={scrollPctRef} className="header-center-pct" aria-hidden="true">0%</span>
            </button>
          )}

          <nav className="header-nav" aria-label={t('home.navAria')}>
            <div className="header-links">
              <a className="header-link header-routes" href="#route-list">{t('home.routes')}</a>
              <Button
                variant="ghost"
                size="none"
                className="header-link header-about hidden min-[481px]:inline-flex"
                aria-haspopup="dialog"
                aria-controls="header-about-dialog"
                onClick={openAbout}
              >
                {t('home.about')}
              </Button>
            </div>
            <div className="header-tools">
              {scenerySlides.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="header-icon"
                  aria-label={t('home.search')}
                  aria-haspopup="dialog"
                  aria-controls="hero-explore-dialog"
                  onClick={openDialog}
                >
                  <Search size={18} strokeWidth={1.5} aria-hidden="true" focusable="false" />
                </Button>
              )}
              <LocaleSwitcher />
            </div>
          </nav>
        </div>
      </header>

      <Dialog
        id="hero-explore-dialog"
        ref={dialogRef}
        className="explore-dialog"
        aria-labelledby="hero-explore-heading"
      >
        <DialogContent className="explore-dialog-content">
          <DialogHeader className="explore-dialog-heading">
            <div>
              <DialogTitle id="hero-explore-heading">{t('home.search')}</DialogTitle>
            </div>
            <Button variant="unstyled" size="icon" className="dialog-close rounded-full border-0 text-2xl leading-none" aria-label={t('home.closeSearch')} onClick={closeDialog}>×</Button>
          </DialogHeader>

          <Label className="search-field mt-4 flex items-center gap-3 rounded-sm border">
            <span className="sr-only">{t('home.searchSr')}</span>
            <Search strokeWidth={1.5} aria-hidden="true" focusable="false" />
            {/* shadcn/ui Input 原语（unstyled 变体保留页面原有样式）；非受控 defaultValue + onInput 兼顾真实输入与 E2E 直接改 value */}
            <Input
              variant="unstyled"
              ref={searchInputRef}
              className="m-0 min-h-0 w-full min-w-0 rounded-none border-0 bg-transparent p-0 text-base text-ink shadow-none outline-none"
              defaultValue=""
              onInput={event => setQuery(event.currentTarget.value)}
              type="search"
              placeholder={t('home.searchPlaceholder')}
              enterKeyHint="search"
              autoComplete="off"
            />
          </Label>

          <div className="explore-results mt-4 flex flex-col gap-2.5" aria-live="polite" aria-atomic="false">
            {routeResults.length > 0 && (
              <>
                <p className="explore-group-label text-xs font-semibold text-ink-3" id="explore-routes-label">{t('home.groupRoutes')}</p>
                {routeResults.map(route => (
                  <div key={`route-${route.slug}`} className="explore-result explore-result--route flex items-center gap-2.5 border-b pb-2.5" data-route-slug={route.slug}>
                    <Link className="explore-result-main flex flex-1 items-center gap-4 border-0 bg-transparent p-0 text-left no-underline" to={tripHref(route.slug)} onClick={closeDialog}>
                      {route.hero?.cover.src && (
                        <img
                          ref={imgSkeletonRef(true)}
                          className="rounded-sm object-cover"
                          src={route.hero.cover.src}
                          alt=""
                          width={82}
                          height={64}
                          loading="lazy"
                          style={{ objectPosition: route.hero.cover.position }}
                        />
                      )}
                      <span className="flex flex-col gap-0.5">
                        <small>
                          {route.start} → {route.end} · {t('common.daysNights', { days: route.days, nights: route.nights })}
                          {route.hero?.region ? ` · ${route.hero.region}` : ''}
                        </small>
                        <strong>{route.title}</strong>
                        <em>{t('home.seeFullDays', { days: route.days })} →</em>
                      </span>
                    </Link>
                  </div>
                ))}
              </>
            )}
            {results.length > 0 && <p className="explore-group-label text-xs font-semibold text-ink-3" id="explore-scenery-label">{t('home.groupScenery')}</p>}
            {results.map(({ slide }) => (
              <div key={slide.id} className="explore-result flex items-center gap-2.5 border-b pb-2.5">
                <Link className="explore-result-main flex flex-1 items-center gap-4 border-0 bg-transparent p-0 text-left no-underline" to={dayTarget(slide.dayId, slide.route.slug)} onClick={closeDialog}>
                  <img ref={imgSkeletonRef(true)} className="rounded-sm object-cover" src={slide.thumbnail} alt="" width={82} height={64} loading="lazy" />
                  <span className="flex flex-col gap-0.5">
                    <span className="explore-result-meta flex flex-wrap items-center">
                      {showRouteChips && <Badge variant="unstyled" className="chip explore-route-chip whitespace-nowrap" aria-hidden="true">{slide.route.shortLabel}</Badge>}
                      {showRouteChips && <span className="sr-only">{t('home.routeChipSr', { label: slide.route.shortLabel })}</span>}
                      <small>{slide.dayId ? `${slide.dayId.toUpperCase()} · ` : ''}{slide.presentation.region}</small>
                    </span>
                    <strong>{slide.presentation.titleLines.join(' · ')}</strong>
                    <em>{slide.dayId ? t('home.seeDay', { day: slide.dayId.toUpperCase() }) : t('home.seeFull')} →</em>
                  </span>
                </Link>
              </div>
            ))}
            {!results.length && !routeResults.length && <p className="empty-results text-[15px] text-ink-3">{t('home.noResults')}</p>}
          </div>

          {hasRoutes && !keyword && (
            <Link className="dialog-route mt-4 flex min-h-12 items-center justify-between gap-3 text-[15px] font-semibold text-accent no-underline" to={tripHref(featuredTrip.slug)} onClick={closeDialog}>
              <span>{t('home.seeFullDays', { days: featuredTrip.days })}</span>
              <span aria-hidden="true">→</span>
            </Link>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        id="header-about-dialog"
        ref={aboutDialogRef}
        className="about-dialog"
        aria-labelledby="header-about-title"
        aria-describedby="header-about-text"
      >
        <DialogContent className="about-dialog-content justify-items-start">
          <Button ref={aboutCloseButtonRef} variant="unstyled" size="icon" className="dialog-close rounded-full border-0 text-2xl leading-none" aria-label={t('home.closeAbout')} onClick={closeAbout}>×</Button>
          <span className="about-dialog-mark font-sans text-xs font-semibold text-accent" aria-hidden="true">TRIP</span>
          <DialogTitle id="header-about-title" className="about-dialog-title">{t('home.aboutTitle')}</DialogTitle>
          <DialogDescription id="header-about-text" className="about-dialog-text">{t('home.aboutText')}</DialogDescription>
          <Button variant="pill" size="none" className="about-dialog-ok min-h-11 text-white" onClick={closeAbout}>{t('home.aboutOk')}</Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
