import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { FadeContent } from '@/components/reactbits/FadeContent'
import { TextReveal } from '@/components/reactbits/TextReveal'
import { HeroPhotoOrbit } from '@/components/home/HeroPhotoOrbit'
import { tripHref } from '@/composables/shareUrl'
import { featuredTrip, hasRoutes, routeCards } from '@/data/home'
import { scenerySlides } from '@/data/scenery'
import { t, useLocale } from '@/i18n'

export function HeroSection() {
  const locale = useLocale()
  const heroRef = useRef<HTMLElement | null>(null)
  const tagline = t('meta.homeTitle').replace(/^TRIP\s*·\s*/i, '')

  return (
    <section ref={heroRef} className="hero" aria-labelledby="hero-title">
      <HeroPhotoOrbit heroRef={heroRef} />
      <div className="container hero-content">
        <AnimatedContent className="hero-intro" trigger="mount" distance={28} duration={0.7} ease="power3.out" stagger={0.12}>
          <h1 id="hero-title" className="hero-title">
            <TextReveal key={locale} by={locale === 'en' ? 'word' : 'char'} staggerMs={32} durationMs={460}>{tagline}</TextReveal>
          </h1>
          <FadeContent durationMs={400} delayMs={120}>
            <p className="hero-lede">{t('home.hero.lede')}</p>
          </FadeContent>
          <FadeContent durationMs={400} delayMs={180}>
            <div className="hero-actions">
              <a className="hero-cta btn btn--primary" href="#route-list">{t('home.routes')}</a>
              {hasRoutes && (
                <Link className="hero-cta-secondary btn btn--ghost" to={tripHref(featuredTrip.slug)}>
                  {t('home.seeFull')}
                </Link>
              )}
            </div>
          </FadeContent>
        </AnimatedContent>
      </div>
      {hasRoutes && (
        <a className="hero-cue" href="#route-list">
          <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" focusable="false" />
          <span>{routeCards.length} {t('home.hero.routeLabel')} · {scenerySlides.length} {t('home.hero.sceneryLabel')}</span>
        </a>
      )}
    </section>
  )
}
