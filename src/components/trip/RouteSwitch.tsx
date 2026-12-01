import { useEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { formatPrice } from '@/composables/useConsult'
import { routePricingNow, usePromotionNow } from '@/composables/usePromotion'
import { tripHref } from '@/composables/shareUrl'
import { markVariantSwitch, ROUTE_VARIANT_ID, useRouteVariants } from '@/composables/useRouteVariants'
import { useTripData } from '@/composables/useTripData'
import type { TripSummary } from '@/data/home'
import { t, useLocale } from '@/i18n'

function VariantCardContent({ item }: { item: TripSummary }) {
  const pricing = routePricingNow(item)
  return (
    <>
      <b>{item.variant?.label} · {item.variant?.note}</b>
      {item.variant?.summary && <span className="route-variant__desc">{item.variant.summary}</span>}
      <span className="route-variant__price flex flex-wrap items-baseline tabular-nums" aria-label={t('trip.priceAria')}>
        {pricing.price > 0 ? (
          <>
            <strong>¥{formatPrice(pricing.price)}</strong>
            {pricing.originalPrice && <s>¥{formatPrice(pricing.originalPrice)}</s>}
            <small>{t('price.perPersonShort')}</small>
          </>
        ) : (
          formatPrice(pricing.price)
        )}
      </span>
    </>
  )
}

export function RouteSwitch() {
  useLocale()
  usePromotionNow()
  const { trip } = useTripData()
  const { siblings, enabled } = useRouteVariants()
  const listRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const box = listRef.current
    const card = box?.querySelector<HTMLElement>('.is-current')
    if (!box || !card || box.scrollWidth <= box.clientWidth) return
    const gutter = parseFloat(getComputedStyle(box).paddingLeft) || 0
    const delta = card.getBoundingClientRect().left - box.getBoundingClientRect().left - gutter
    box.scrollTo({ left: box.scrollLeft + delta, behavior: 'instant' })
  }, [trip.slug])

  if (!enabled) return null

  return (
    <div id={ROUTE_VARIANT_ID} className="route-variant-wrap">
      <nav
        ref={listRef}
        className={`route-variant${siblings.length > 2 ? ' route-variant--scroll' : ''}`}
        style={{ '--route-variant-cols': Math.min(siblings.length, 3) } as CSSProperties}
        aria-label={t('trip.routeVariant')}
      >
        {siblings.map(item => (
          item.slug === trip.slug ? (
            <span
              key={item.slug}
              className="route-variant__item is-current"
              aria-current="page"
              tabIndex={-1}
            >
              <VariantCardContent item={item} />
            </span>
          ) : (
            <Link
              key={item.slug}
              className="route-variant__item"
              to={tripHref(item.slug, `#${ROUTE_VARIANT_ID}`)}
              title={item.title}
              replace
              onClick={() => markVariantSwitch(item.slug, 'overview')}
            >
              <VariantCardContent item={item} />
            </Link>
          )
        ))}
      </nav>
    </div>
  )
}
