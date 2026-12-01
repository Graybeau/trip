import { useRef } from 'react'
import { SiteFooter } from '@/components/SiteFooter'
import { HeroSection } from '@/components/home/HeroSection'
import { HomeHeader } from '@/components/home/HomeHeader'
import { ScenicSpotsMarquee } from '@/components/home/ScenicSpotsMarquee'
import { TripCard } from '@/components/home/TripCard'
import { useScrolledPast } from '@/composables/useScroll'
import { useHomeReturnTransition } from '@/composables/useTripTransition'
import { t, useLocale } from '@/i18n'

export function HomeView() {
  useLocale()
  useHomeReturnTransition()
  const heroEndRef = useRef<HTMLDivElement | null>(null)
  const stuck = useScrolledPast(heroEndRef)

  return (
    <div className="home-page">
      <a className="skip-link" href="#main-content">{t('common.skipToMainHome')}</a>
      <div className="home-shell relative min-h-screen">
        <HomeHeader stuck={stuck} />
        <main id="main-content" tabIndex={-1}>
          <HeroSection />
          <div ref={heroEndRef} className="hero-end" aria-hidden="true"></div>
          <TripCard />
          <ScenicSpotsMarquee />
        </main>
        <SiteFooter />
      </div>
    </div>
  )
}
