import { BackButton } from '@/components/trip/BackButton'
import { FlashDemoSection } from '@/components/trip/FlashDemoSection'
import { HeroCarousel } from '@/components/trip/HeroCarousel'
import { formatPrice } from '@/composables/useConsult'
import { usePromotion } from '@/composables/usePromotion'
import { useTripData } from '@/composables/useTripData'
import { buildHeroSlides } from '@/data/heroSlides'
import { flashDemo } from '@/data/flashDemo'
import { t, useLocale } from '@/i18n'
import '@/styles/trip-hero-carousel.css'

export function TripHero() {
  useLocale()
  const { trip, presentation, detail } = useTripData()
  const { price, originalPrice, active: activePromo } = usePromotion()

  const metaItems = trip.meta.map(item => {
    const seats = activePromo?.seatsPerCar
    if (item.role === 'vehicle' && seats) {
      const value = t('promo.metaSeats', { n: seats })
      const small = t('promo.metaCar')
      return { k: item.k, v: value, small, label: `${value} ${small}`, role: item.role }
    }
    const range = item.v2?.match(/^[—–-]\s*(.+?)\s*([a-zA-Z]+)?$/)
    const value = range ? `${item.v}–${range[1]}` : item.v
    const small = range ? range[2] ?? '' : item.v2 ?? ''
    const label = /海拔|altitude/i.test(item.k)
      ? `${item.k.replace(/跨度|range/i, '').trim()} ${value}${small ? ` ${small}` : ''}`
      : `${value}${small ? ` ${small}` : ''}`
    return { k: item.k, v: value, small, label, role: item.role }
  })

  const heroSlides = buildHeroSlides(detail)

  return (
    <header className="hero trip-hero">
      {heroSlides.length > 0 ? (
        <HeroCarousel
          className="trip-hero__layer trip-hero__layer--image"
          slides={heroSlides}
          label={t('trip.heroCarousel', { title: presentation.heroBrand })}
          top={(
            <div className="trip-hero__back">
              <BackButton variant="hero" />
              <div className="trip-hero__brand">{presentation.heroBrand}</div>
            </div>
          )}
        />
      ) : (
        <div className="trip-hero__plain-top">
          <div className="trip-hero__back is-plain">
            <BackButton variant="hero" />
            <div className="trip-hero__brand">{presentation.heroBrand}</div>
          </div>
        </div>
      )}

      {flashDemo.enabled && <FlashDemoSection className="trip-hero__layer trip-hero__layer--coupon" />}

      <div className={`trip-hero__card trip-hero__layer trip-hero__layer--card${!heroSlides.length ? ' is-flat' : ''}`}>
        <div className="trip-hero__head items-end">
          <div className="trip-hero__copy min-w-0">
            <h1 id="trip-title" className="trip-hero__title">
              {trip.headline[0]}
              <br />
              {presentation.heroLine.before}
              <em>{presentation.heroLine.emphasis}</em>
              {presentation.heroLine.after}
            </h1>
            <p id="trip-intro" className="trip-hero__intro text-ink-2">{trip.intro}</p>
          </div>

          <div className="trip-hero__price flex items-baseline whitespace-nowrap tabular-nums" aria-label={t('trip.priceAria')}>
            {originalPrice && (
              <s className="hero-price__was" aria-label={t('promo.originalAria', { price: formatPrice(originalPrice) })}>
                {formatPrice(originalPrice)}
              </s>
            )}
            <span className="hero-price__num">{formatPrice(price)}</span>
            {price > 0 ? (
              <span className="hero-price__unit">{t('common.perPerson')}</span>
            ) : (
              <span className="hero-price__unit">{t('price.hint')}</span>
            )}
          </div>
        </div>

        <div className="hero-meta">
          {metaItems.map(item => (
            <div key={item.k} className="hm" data-role={item.role} aria-label={item.k}>
              <div className="v">{item.label}</div>
            </div>
          ))}
        </div>
      </div>
    </header>
  )
}
