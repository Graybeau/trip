import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { HomeView } from '@/views/HomeView'
import { getCachedTrip, loadTrip } from '@/data/trips'
import { slugForShortCode } from '@/data/shortLinks'
import type { TripDetail } from '@/data/types'
import { anchorOffsetFor, prefersReducedMotion } from '@/composables/useScroll'
import { cleanupTransition, registerTripViewLoader } from '@/composables/useTripTransition'
import { applyCanonical, tripPath } from '@/composables/shareUrl'
import { t, useLocale } from '@/i18n'

let tripViewModule: typeof import('@/views/TripView') | null = null
function loadTripView() {
  if (tripViewModule) return Promise.resolve(tripViewModule)
  return import('@/views/TripView').then(module => {
    tripViewModule = module
    return module
  })
}
registerTripViewLoader(loadTripView)

const LazyTripView = lazy(loadTripView)
const UiKitView = lazy(() => import('@/views/UiKitView'))
const ShowcaseView = lazy(() => import('@/views/ShowcaseView'))

interface MetaSpec {
  title?: string
  description?: string
  titleKey?: string
  descriptionKey?: string
  themeColor?: string
}

function applyMeta(meta: MetaSpec) {
  const title = meta.titleKey ? t(meta.titleKey) : meta.title
  const description = meta.descriptionKey ? t(meta.descriptionKey) : meta.description
  const { themeColor } = meta

  if (title) document.title = title

  const metaDesc = document.querySelector('meta[name="description"]')
  if (description && metaDesc) metaDesc.setAttribute('content', description)

  const metaTheme = document.querySelector('meta[name="theme-color"]')
  if (themeColor && metaTheme) metaTheme.setAttribute('content', themeColor)
}

function queryHash(hash: string): Element | null {
  try { return document.querySelector(decodeURIComponent(hash)) } catch { return null }
}

const HASH_WAIT_MS = 1500
function settleOnHash(hash: string): Promise<void> {
  return new Promise(resolve => {
    const done = (el: Element | null) => {
      observer.disconnect()
      window.clearTimeout(timer)
      if (el) {
        const top = window.scrollY + el.getBoundingClientRect().top - anchorOffsetFor(el)
        window.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
      resolve()
    }
    const observer = new MutationObserver(() => {
      const el = queryHash(hash)
      if (el) done(el)
    })
    const timer = window.setTimeout(() => done(queryHash(hash)), HASH_WAIT_MS)
    observer.observe(document.body, { childList: true, subtree: true })
  })
}

function applyScroll(hash: string, slugSwitch: boolean) {
  if (hash) {
    const target = queryHash(hash)
    if (!target) {
      if (slugSwitch) {
        void settleOnHash(hash)
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
      return
    }
    const behavior: ScrollBehavior = slugSwitch ? 'instant' : prefersReducedMotion() ? 'auto' : 'smooth'
    const top = window.scrollY + target.getBoundingClientRect().top - anchorOffsetFor(target)
    window.scrollTo({ top: Math.max(0, top), behavior })
    return
  }
  window.scrollTo({ top: 0, behavior: 'instant' })
}

function HomeRoute() {
  const locale = useLocale()
  const location = useLocation()
  const navType = useNavigationType()
  const mountedRef = useRef(false)

  useEffect(() => {
    applyMeta({
      titleKey: 'meta.homeTitle',
      descriptionKey: 'meta.homeDescription',
      themeColor: '#162329',
    })
    const base = import.meta.env.BASE_URL.replace(/\/$/, '')
    applyCanonical(`${base}${location.pathname}`)
  }, [locale, location.pathname])

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      return
    }
    if (navType === 'POP') return
    applyScroll(location.hash, false)
  }, [location.pathname, location.hash, navType])

  return <HomeView />
}

function TripRoute({ slug }: { slug: string }) {
  const locale = useLocale()
  const location = useLocation()
  const navType = useNavigationType()

  const [state, setState] = useState<{ slug: string; locale: string; detail: TripDetail | null; error?: boolean } | null>(() => {
    const cached = slug ? getCachedTrip(slug, locale) : null
    return cached ? { slug, locale, detail: cached } : null
  })
  const [retrySeq, setRetrySeq] = useState(0)
  const prevSlugRef = useRef<string | null>(null)
  const prevLocaleRef = useRef(locale)
  const isFirstRenderRef = useRef(true)

  const retryLoad = useCallback(() => {
    setState(null)
    setRetrySeq(seq => seq + 1)
  }, [])

  useEffect(() => {
    if (!slug) return
    let cancelled = false
    void loadTrip(slug, locale)
      .then(detail => {
        if (cancelled) return
        setState({ slug, locale, detail })
      })
      .catch(() => {
        if (cancelled) return
        setState({ slug, locale, detail: null, error: true })
      })
    return () => { cancelled = true }
  }, [slug, locale, retrySeq])

  const hasError = slug !== '' && state?.slug === slug && state?.locale === locale && !!state.error
  const detail = slug === '' ? null : (state?.slug === slug ? state.detail : (state?.detail ?? null))
  const loading = slug !== '' && (!state || state.slug !== slug)
  const ready = slug === '' || (state?.slug === slug && state?.locale === locale && !state.error)

  useEffect(() => {
    if (!ready && !hasError) return
    const loaded = state?.detail
    applyMeta({
      title: loaded ? `${loaded.info.title} | ${loaded.info.subtitle}` : undefined,
      description: loaded?.info.intro,
      titleKey: loaded ? undefined : hasError ? 'common.loadErrorTitle' : 'meta.missingTitle',
      descriptionKey: loaded ? undefined : hasError ? 'common.loadErrorDesc' : 'meta.missingDescription',
      themeColor: '#faf7f2',
    })
    const base = import.meta.env.BASE_URL.replace(/\/$/, '')
    const canonicalPath = loaded?.info?.slug ? tripPath(loaded.info.slug) : `${base}${location.pathname}`
    applyCanonical(canonicalPath)
  }, [ready, hasError, state, location.pathname])

  useEffect(() => {
    if (!ready) return
    const wasFirst = isFirstRenderRef.current
    isFirstRenderRef.current = false

    const prevSlug = prevSlugRef.current
    const prevLocale = prevLocaleRef.current
    prevSlugRef.current = slug
    prevLocaleRef.current = locale

    // 首次冷加载 / 刷新（POP）交由浏览器恢复位置；从站内卡片 PUSH 进来且无 hash 时回到顶部
    if (wasFirst) {
      if (navType !== 'POP' && !location.hash) {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
      return
    }
    // 切换语言：保持当前阅读位置，不滚动
    if (prevSlug === slug && prevLocale !== locale) return
    // 浏览器前进/后退：保留位置
    if (navType === 'POP') return

    const slugSwitch = prevSlug !== null && prevSlug !== slug
    requestAnimationFrame(() => applyScroll(location.hash, slugSwitch))
  }, [ready, slug, locale, location.hash, navType])

  useEffect(() => {
    if (hasError || (ready && !detail)) {
      cleanupTransition()
    }
  }, [hasError, ready, detail])

  if (hasError) {
    return (
      <div className="trip-page missing-trip">
        <main id="main-content" tabIndex={-1} aria-labelledby="trip-load-error-title">
          <div className="wrap">
            <h1 id="trip-load-error-title">{t('common.loadErrorTitle')}</h1>
            <p className="lede">{t('common.loadErrorDesc')}</p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Button variant="unstyled" size="none" className="missing-trip-link" onClick={retryLoad}>{t('common.retry')}</Button>
              <Link className="missing-trip-link" to="/">{t('trip.missingBack')}</Link>
            </div>
          </div>
        </main>
      </div>
    )
  }

  // 初次进入且详情尚未加载完成时保持占位背景，避免短暂闪烁「路线不存在」
  if (slug !== '' && !state) {
    return <div className="trip-page" data-loading="true" />
  }

  const ResolvedTripView = tripViewModule ? tripViewModule.TripView : LazyTripView

  return (
    <Suspense fallback={<div className="trip-page" data-loading="true" />}>
      <ResolvedTripView detail={detail} loading={loading} routeReady={ready ? location.pathname : undefined} />
    </Suspense>
  )
}

function TripDetailRoute() {
  const { slug = '' } = useParams()
  return <TripRoute slug={slug} />
}

function TripShortRoute() {
  const { shortCode = '' } = useParams()
  const slug = slugForShortCode(shortCode)
  if (!slug) return <Navigate to="/" replace />
  return <TripRoute slug={slug} />
}

function TripMissingRoute() {
  return <TripRoute slug="" />
}

export function AppRoutes() {
  const navigate = useNavigate()
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const win = window as Window & { __tripNavigate?: typeof navigate }
    win.__tripNavigate = navigate
    return () => {
      delete win.__tripNavigate
    }
  }, [navigate])

  return (
    <Routes>
      <Route path="/" element={<HomeRoute />} />
      <Route path="/trip/藏东川藏中线穿越12日.html" element={<Navigate to="/cd1" replace />} />
      <Route path="/trip/:slug" element={<TripDetailRoute />} />
      <Route path="/trip/*" element={<TripMissingRoute />} />
      <Route path="/ui-kit" element={<Suspense fallback={<div className="ui-kit-page" data-loading="true" />}><UiKitView /></Suspense>} />
      <Route path="/showcase" element={<Suspense fallback={<div className="showcase-page" data-loading="true" />}><ShowcaseView /></Suspense>} />
      <Route path="/:shortCode" element={<TripShortRoute />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
