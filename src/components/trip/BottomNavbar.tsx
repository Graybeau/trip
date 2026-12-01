import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { formatPrice } from '@/composables/useConsult'
import { useHeroPassed } from '@/composables/useScroll'
import { usePromotion } from '@/composables/usePromotion'
import { useTripData } from '@/composables/useTripData'
import { PosterDialog, type PosterDialogHandle } from '@/components/trip/PosterDialog'
import { QrDialog, type QrDialogHandle } from '@/components/trip/QrDialog'
import { GroupBookingSection, type GroupDialogHandle } from '@/components/trip/GroupBookingSection'
import { t, useLocale } from '@/i18n'

export function BottomNavbar() {
  useLocale()
  const { trip } = useTripData()
  const { price, originalPrice } = usePromotion()
  const visible = useHeroPassed(() => document.getElementById('hero-end'))

  const posterRef = useRef<PosterDialogHandle | null>(null)
  const qrRef = useRef<QrDialogHandle | null>(null)
  const groupRef = useRef<GroupDialogHandle | null>(null)

  return (
    <>
      <div className={`bottom-bar fixed inset-x-0 bottom-0${visible ? ' on' : ''}`} inert={visible ? undefined : true}>
        <div className="wrap bottom-bar-inner flex items-center justify-between gap-4">
          <div className="bb-price min-w-0">
            <div className="bb-num">
              {formatPrice(price)}
              {price > 0 ? (
                <small>
                  <span className="bb-unit__full">{t('common.perPerson')}</span>
                  <span className="bb-unit__short">{t('common.perPersonBar')}</span>
                </small>
              ) : (
                <small>{t('price.hint')}</small>
              )}
              {originalPrice && (
                <s className="bb-was" aria-label={t('promo.originalAria', { price: formatPrice(originalPrice) })}>
                  {formatPrice(originalPrice)}
                </s>
              )}
            </div>
            <div className="bb-sub truncate">{t('common.daysNights', { days: trip.days, nights: trip.nights })} · {trip.start} → {trip.end}</div>
          </div>
          <div className="bb-actions flex shrink-0 items-center gap-2">
            <Button variant="unstyled" size="none" className="bb-poster min-h-11 rounded-pill border font-normal" aria-haspopup="dialog" onClick={() => posterRef.current?.open()}>
              <svg className="bb-poster-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                <rect x="4" y="3" width="16" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="M4 14l4.5-4 4 3.5 2.5-2 5 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                <circle cx="15.5" cy="7.5" r="1.5" fill="currentColor" />
              </svg>
              <span className="bb-poster-label">{t('trip.poster')}</span>
            </Button>
            <Button variant="unstyled" size="none" className="bb-poster bb-qr min-h-11 rounded-pill border font-normal" aria-haspopup="dialog" onClick={() => qrRef.current?.open()}>
              <svg className="bb-poster-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                <rect x="3.5" y="3.5" width="7" height="7" rx="1" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <rect x="13.5" y="3.5" width="7" height="7" rx="1" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <rect x="3.5" y="13.5" width="7" height="7" rx="1" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <rect x="6" y="6" width="2" height="2" fill="currentColor" />
                <rect x="16" y="6" width="2" height="2" fill="currentColor" />
                <rect x="6" y="16" width="2" height="2" fill="currentColor" />
                <path d="M13.5 13.5h3v3h-3zM17.5 17.5h3v3h-3zM17.5 13.5h3M13.5 20.5h2" fill="none" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              <span className="bb-poster-label">{t('trip.qr')}</span>
            </Button>
            <Button
              variant="unstyled"
              size="none"
              className="bb-poster bb-group min-h-11 rounded-pill border font-normal"
              aria-haspopup="dialog"
              aria-controls="group-dialog"
              onClick={event => groupRef.current?.open(event.currentTarget)}
            >
              <svg className="bb-poster-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M6 21V4" />
                <path d="M6 5c3.5-2 6.5 2 11 0v8c-4.5 2-7.5-2-11 0" />
              </svg>
              <span className="bb-poster-label">{t('group.entry')}</span>
            </Button>
          </div>
        </div>
      </div>
      <PosterDialog ref={posterRef} />
      <QrDialog ref={qrRef} />
      <GroupBookingSection ref={groupRef} />
    </>
  )
}
