import { forwardRef } from 'react'
import { ShareMediaDialog, type ShareDialogHandle } from '@/components/trip/ShareMediaDialog'

export type QrDialogHandle = ShareDialogHandle

export const QrDialog = forwardRef<QrDialogHandle>(function QrDialog(_, ref) {
  return <ShareMediaDialog ref={ref} mode="qr" />
})
