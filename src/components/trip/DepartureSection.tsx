import { useState } from 'react'
import type { TripPromotion } from '@/data/types'
import { formatPrice } from '@/composables/useConsult'
import { usePromotionNow } from '@/composables/usePromotion'
import { isEarlyBirdWindow, promotionPhase } from '@/data/promotion'
import { useTripData } from '@/composables/useTripData'
import { t, useLocale } from '@/i18n'

export function DepartureSection() {
  const locale = useLocale()
  const now = usePromotionNow()
  const { detail } = useTripData()
  const originalPrice = detail.info.price ?? 0
  const promotions = (detail.promotions ?? []).filter(item => promotionPhase(item, now) === 'active')
  const [showAll, setShowAll] = useState(false)

  const earlyBird = (item: TripPromotion) => isEarlyBirdWindow(item, now)
  const dayText = (item: TripPromotion) => `${item.departureStart.slice(5, 7)}/${item.departureStart.slice(8, 10)}`
  const weekdayText = (item: TripPromotion) =>
    new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'zh-CN', {
      weekday: 'short',
      timeZone: item.timeZone,
    }).format(new Date(item.departureStart))

  return (
    <section id="departure" className="departure" aria-label={t('departure.aria')}>
      <div className="wrap">
        <div className="departure-card">
          <div className="departure-card__main">
            <h2 className="departure-card__title">{t('departure.title')}</h2>
            {!promotions.length ? (
              <p className="departure-card__text">{t('departure.placeholder')}</p>
            ) : (
              <ul className="departure-grid">
                {promotions.map(item => (
                  <li key={item.id} className="departure-slot">
                    <span className="departure-slot__tag">{item.theme || item.label}</span>
                    <span className="departure-slot__weekday">{weekdayText(item)}</span>
                    <strong className="departure-slot__date">{dayText(item)}</strong>
                    {earlyBird(item) && <span className="departure-slot__early-tag">{t('departure.earlyBird')}</span>}
                    <span className="departure-slot__price">
                      <strong>¥{formatPrice(earlyBird(item) ? item.price : originalPrice)}</strong>
                      {earlyBird(item) && <s>¥{formatPrice(originalPrice)}</s>}
                    </span>
                    <span className="departure-slot__status">{t('promo.active')}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {promotions.length > 0 && (
            <button
              type="button"
              className="departure-all"
              aria-expanded={showAll}
              aria-controls="departure-detail"
              onClick={() => setShowAll(prev => !prev)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M3 10h18M8 3v4M16 3v4" />
                <path d="M8 14h2M8 18h6" />
              </svg>
              <span className="departure-all__text">{t('departure.all')}</span>
            </button>
          )}
        </div>
        <div
          id="departure-detail"
          className={`departure-detail${showAll && promotions.length ? '' : ' hidden'}`}
        >
          {promotions.map(item => (
            <div key={item.id} className="departure-detail__item">
              <h3 className="departure-detail__title">{item.title}</h3>
              <p className="departure-detail__desc">{item.desc}</p>
              {item.terms?.length ? (
                <ul className="departure-detail__terms">
                  {item.terms.map(term => <li key={term}>{term}</li>)}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
