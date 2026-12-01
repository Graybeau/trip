import { forwardRef, useImperativeHandle } from 'react'
import { Button } from '@/components/ui/button'
import { t, useLocale } from '@/i18n'
import { useShareLink } from '@/composables/useShareLink'

export interface ShareLinkHandle {
  reset: () => void
}

export const ShareLink = forwardRef<ShareLinkHandle, { url: string }>(function ShareLink({ url }, ref) {
  useLocale()
  const { status, fallbackUrl, copy, reset } = useShareLink()

  useImperativeHandle(ref, () => ({ reset }), [reset])

  return (
    <div className="share-link flex flex-col gap-2">
      <Button variant="pill" size="none" className="share-link__btn font-normal" onClick={() => void copy(url)}>{t('trip.copyShare')}</Button>
      {status === 'copied' ? (
        <p className="share-link__status" role="status" aria-live="polite">{t('trip.shareCopied')}</p>
      ) : status === 'manual' ? (
        <>
          <p className="share-link__status" role="status" aria-live="polite">{t('trip.shareFailed')}</p>
          <input
            className="share-link__fallback"
            type="text"
            readOnly
            value={fallbackUrl}
            aria-label={t('trip.shareUrlAria')}
            onFocus={event => event.currentTarget.select()}
          />
        </>
      ) : null}
    </div>
  )
})
