import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { drawTripPoster, drawTripQr, isLocalHost, tripShareUrl, usePoster } from '@/composables/usePoster'
import { useTripData } from '@/composables/useTripData'
import { useAnimatedDialog } from '@/hooks/useAnimatedDialog'
import { t, useLocale } from '@/i18n'
import { ShareLink, type ShareLinkHandle } from '@/components/trip/ShareLink'

export interface ShareDialogHandle {
  open: () => void
}

const MODE_CONFIG = {
  poster: {
    draw: drawTripPoster,
    dialogClass: 'poster-dialog',
    stageClass: 'poster-stage',
    imageClass: 'poster-image',
    titleId: 'poster-dialog-title',
    suffix: 'poster.jpg',
    keyPrefix: 'poster',
  },
  qr: {
    draw: drawTripQr,
    dialogClass: 'poster-dialog qr-dialog',
    stageClass: 'poster-stage qr-stage',
    imageClass: 'poster-image qr-image',
    titleId: 'qr-dialog-title',
    suffix: 'qrcode.png',
    keyPrefix: 'qr',
  },
} as const

export const ShareMediaDialog = forwardRef<ShareDialogHandle, { mode: 'poster' | 'qr' }>(
  function ShareMediaDialog({ mode }, ref) {
    useLocale()
    const cfg = MODE_CONFIG[mode]
    const { trip } = useTripData()
    const { status, imageUrl, error, generate } = usePoster(cfg.draw)
    const { dialogRef, shown, openDialog, closeDialog, onCancel, onBackdrop, onClose } = useAnimatedDialog()
    const shareLinkRef = useRef<ShareLinkHandle | null>(null)
    const [localOnly, setLocalOnly] = useState(false)

    const pageUrl = tripShareUrl(trip.slug)
    const fileName = `${trip.slug}-${cfg.suffix}`

    function open() {
      openDialog(() => {
        setLocalOnly(isLocalHost())
        shareLinkRef.current?.reset()
      })
      void generate({ trip, url: pageUrl })
    }

    function retry() {
      void generate({ trip, url: pageUrl })
    }

    useImperativeHandle(ref, () => ({ open }))

    return (
      <Dialog
        ref={dialogRef}
        className={`${cfg.dialogClass}${shown ? ' is-open' : ''}`}
        aria-labelledby={cfg.titleId}
        onClick={onBackdrop}
        onCancel={onCancel}
        onClose={onClose}
      >
        <DialogContent className="poster-panel flex max-h-full flex-col">
          <DialogHeader className="poster-head items-center">
            <div>
              <DialogTitle id={cfg.titleId}>{t(`${cfg.keyPrefix}.title`)}</DialogTitle>
            </div>
            <Button variant="unstyled" size="icon" className="poster-close rounded-full border-0 text-2xl leading-none font-normal" aria-label={t(`${cfg.keyPrefix}.close`)} onClick={closeDialog}>×</Button>
          </DialogHeader>

          <div className={`${cfg.stageClass} place-items-center overflow-hidden`} aria-busy={status === 'loading'}>
            {status === 'ready' && imageUrl ? (
              <img className={`${cfg.imageClass} block h-auto max-w-full object-contain`} src={imageUrl} alt={t(`${cfg.keyPrefix}.alt`, { title: trip.title })} />
            ) : status === 'error' ? (
              <p className="poster-state text-center" role="alert">
                {t(`${cfg.keyPrefix}.failed`, { error })}
                <Button variant="pill" size="none" className="poster-retry" onClick={retry}>{t('common.retry')}</Button>
              </p>
            ) : (
              <p className="poster-state text-center" role="status">{t(`${cfg.keyPrefix}.loading`)}</p>
            )}
          </div>

          {localOnly && (
            <p className="poster-warn" role="note">
              {t(`${cfg.keyPrefix}.localWarn`, { url: pageUrl })}
            </p>
          )}

          <div className="poster-actions flex flex-wrap items-center justify-between gap-3">
            <p className="poster-tip">{t('common.longPressTip')}</p>
            <a
              className={`poster-save${status !== 'ready' ? ' is-disabled' : ''}`}
              href={status === 'ready' ? imageUrl : undefined}
              download={fileName}
              aria-disabled={status !== 'ready'}
            >
              {t('common.saveImage')}
            </a>
          </div>
          <ShareLink ref={shareLinkRef} url={pageUrl} />
        </DialogContent>
      </Dialog>
    )
  },
)
