import { Badge } from '@/components/ui/badge'
import { formatPrice } from '@/composables/useConsult'
import { formatPromotionWindow, promotionBasis, usePromotion } from '@/composables/usePromotion'
import { useTripData } from '@/composables/useTripData'
import { t, useLocale } from '@/i18n'

export function PromotionSection() {
  useLocale()
  const { trip } = useTripData()
  const { displayed: promo, phase } = usePromotion()
  const showCard = !!promo && promo.showCard !== false

  if (!showCard || !promo) return null

  const range = formatPromotionWindow(promo.departureStart, promo.departureEnd, promo.timeZone)
  const zone = promo.timeZone === 'Asia/Shanghai' ? t('promo.beijingTime') : promo.timeZone
  const windowText = t('promo.windowWithZone', { range, zone })
  const saving = trip.price - promo.price

  return (
    <section
      id={`promo-${promo.id}`}
      className={`promo promo--${phase}`}
      aria-label={t('promo.sectionAria')}
    >
      <div className="wrap">
        <div className="promo-card">
          <div className="promo-card__head flex items-center justify-between gap-3">
            <span className="promo-card__label font-semibold">{promo.label}</span>
            <Badge variant="unstyled" className="promo-card__status rounded-pill whitespace-nowrap">{t('promo.active')}</Badge>
          </div>

          <div className="promo-card__body items-start">
            <div className="promo-card__copy">
              <h2 className="promo-card__title">{promo.title}</h2>
              <p className="promo-card__desc">{promo.desc}</p>
              {promo.terms?.length ? (
                <ul className="promo-card__terms">
                  {promo.terms.map(term => <li key={term}>{term}</li>)}
                </ul>
              ) : null}
            </div>

            <dl className="promo-card__facts">
              <div className="promo-card__price">
                <dt>{t('promo.priceLabel')}</dt>
                <dd>
                  <b>{formatPrice(promo.price)}</b>
                  <span>{t('common.perPerson')}</span>
                  <s aria-label={t('promo.originalAria', { price: formatPrice(trip.price) })}>{formatPrice(trip.price)}</s>
                  {saving > 0 && <em>{t('promo.save', { amount: formatPrice(saving) })}</em>}
                </dd>
              </div>
              <div>
                <dt>{t('promo.windowLabel')}</dt>
                <dd>{windowText}</dd>
              </div>
              {promo.seatsPerCar && (
                <div>
                  <dt>{t('cost.basis')}</dt>
                  <dd>{promotionBasis(promo, undefined)}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}
