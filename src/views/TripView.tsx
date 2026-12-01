import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { TripDetail } from '@/data/types'
import { TripDataContext } from '@/composables/useTripData'
import { consumeVariantSwitch, finishVariantSwitch } from '@/composables/useRouteVariants'
import { useTripEnterTransition } from '@/composables/useTripTransition'
import { BackToTop } from '@/components/trip/BackToTop'
import { BottomNavbar } from '@/components/trip/BottomNavbar'
import { CostSection } from '@/components/trip/CostSection'
import { RefundSection } from '@/components/trip/RefundSection'
import { DaySection } from '@/components/trip/DaySection'
import { DepartureSection } from '@/components/trip/DepartureSection'
import { RouteStorySection } from '@/components/trip/RouteStorySection'
import { PromotionSection } from '@/components/trip/PromotionSection'
import { FaqSection } from '@/components/trip/FaqSection'
import { TipsSection } from '@/components/trip/TipsSection'
import { TripFooter } from '@/components/trip/TripFooter'
import { TripHero } from '@/components/trip/TripHero'
import { TripNav } from '@/components/trip/TripNav'
import { TripOverview } from '@/components/trip/TripOverview'
import { VehicleSection } from '@/components/trip/VehicleSection'
import { t, useLocale } from '@/i18n'

import '@/styles/trip.css'

export function TripView({ detail, loading = false, routeReady }: { detail: TripDetail | null; loading?: boolean; routeReady?: string }) {
  useLocale()
  const mainContentRef = useRef<HTMLElement | null>(null)
  const slug = detail?.info.slug

  useTripEnterTransition(slug)

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const switchSource = consumeVariantSwitch(slug)
      if (switchSource && finishVariantSwitch(slug, switchSource)) return
      mainContentRef.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(raf)
  }, [slug])

  if (!detail) {
    return (
      <div className="trip-page missing-trip" data-loading={loading ? 'true' : undefined} data-route-ready={routeReady || undefined}>
        <a className="skip-link" href="#main-content">{t('common.skipToMain')}</a>
        <main ref={mainContentRef} id="main-content" tabIndex={-1} aria-labelledby="missing-trip-title">
          <div className="wrap">
            <h1 id="missing-trip-title">{t('trip.missingTitle')}</h1>
            <p className="lede">{t('trip.missingLede')}</p>
            <Link className="missing-trip-link" to="/">{t('trip.missingBack')}</Link>
          </div>
        </main>
      </div>
    )
  }

  return (
    <TripDataContext.Provider value={detail}>
      <div key={detail.info.slug} className="trip-page" data-loading={loading ? 'true' : undefined} data-route-ready={routeReady || undefined}>
        <a className="skip-link" href="#main-content">{t('common.skipToMain')}</a>

        <main ref={mainContentRef} id="main-content" tabIndex={-1} aria-labelledby="trip-title" aria-describedby="trip-intro">
          <TripHero />
          <TripNav />
          {detail.promotions?.length ? <PromotionSection /> : null}
          <TripOverview />
          <DepartureSection />
          <DaySection />
          <RouteStorySection />
          <CostSection />
          <RefundSection />
          {detail.vehicles.length > 0 && <VehicleSection />}
          {detail.faqs.length > 0 && <FaqSection />}
          {detail.tips.length > 0 && <TipsSection />}
          <TripFooter />
          <div id="trip-end" className="trip-end" aria-hidden="true"></div>
        </main>

        <BottomNavbar />
        <BackToTop />
      </div>
    </TripDataContext.Provider>
  )
}

export default TripView
