import { forwardRef } from 'react'
import { ShareMediaDialog, type ShareDialogHandle } from '@/components/trip/ShareMediaDialog'

export type PosterDialogHandle = ShareDialogHandle

export const PosterDialog = forwardRef<PosterDialogHandle>(function PosterDialog(_, ref) {
  return <ShareMediaDialog ref={ref} mode="poster" />
})
