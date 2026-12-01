import { forwardRef, useImperativeHandle, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useAnimatedDialog } from '@/hooks/useAnimatedDialog'
import { t, useLocale } from '@/i18n'

export interface GroupDialogHandle {
  open: (from?: HTMLElement) => void
}

export const GroupBookingSection = forwardRef<GroupDialogHandle>(function GroupBookingSection(_, ref) {
  useLocale()
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  const { dialogRef, shown, openDialog, closeDialog, onCancel, onBackdrop, onClose } = useAnimatedDialog({
    onAfterOpen: () => {
      closeButtonRef.current?.focus()
    },
    onAfterClose: () => {
      triggerRef.current?.focus()
      triggerRef.current = null
    },
  })

  function open(from?: HTMLElement) {
    if (dialogRef.current?.open) return
    openDialog(() => {
      triggerRef.current = from ?? null
    })
  }

  useImperativeHandle(ref, () => ({ open }))

  return (
    <Dialog
      id="group-dialog"
      ref={dialogRef}
      className={`group-dialog${shown ? ' is-open' : ''}`}
      aria-labelledby="group-dialog-title"
      aria-describedby="group-dialog-subtitle"
      onClick={onBackdrop}
      onCancel={onCancel}
      onClose={onClose}
    >
      <DialogContent className="group-dialog-content">
        <Button ref={closeButtonRef} variant="unstyled" size="icon" className="dialog-close group-dialog__close rounded-full border-0 text-2xl leading-none font-normal" aria-label={t('group.close')} onClick={closeDialog}>×</Button>
        <DialogTitle id="group-dialog-title" className="group-dialog__title font-semibold">{t('group.title')}</DialogTitle>
        <DialogDescription id="group-dialog-subtitle" className="group-dialog__subtitle text-ink-3">{t('group.subtitle')}</DialogDescription>

        <div className="group-dialog__body">
          <p className="group-dialog__intro text-ink-2">{t('group.intro')}</p>
          <dl className="group-rules">
            <div className="group-rule">
              <dt>{t('group.ageLabel')}</dt>
              <dd>{t('group.ageText')}</dd>
            </div>
            <div className="group-rule">
              <dt>{t('group.sizeLabel')}</dt>
              <dd>{t('group.sizeLarge')}<br />{t('group.sizeSmall')}</dd>
            </div>
            <div className="group-rule">
              <dt>{t('group.timeLabel')}</dt>
              <dd>{t('group.timeText')}</dd>
            </div>
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  )
})
