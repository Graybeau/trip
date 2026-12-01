import type { DialogHTMLAttributes, HTMLAttributes, Ref } from 'react'
import { cn } from '@/lib/utils'

export interface NativeDialogProps extends DialogHTMLAttributes<HTMLDialogElement> {
  ref?: Ref<HTMLDialogElement>
}

/**
 * shadcn/ui-inspired composition wrapper backed by native HTML5 `<dialog>`,
 * preserving `.showModal()`, `.close()`, `::backdrop`, and `dialog.open`.
 */
export function Dialog({ className, ref, ...props }: NativeDialogProps) {
  return <dialog ref={ref} data-slot="dialog" className={cn('p-0', className)} {...props} />
}

export function DialogContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="dialog-content" className={cn('relative', className)} {...props} />
}

export function DialogHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="dialog-header" className={cn('flex items-start justify-between gap-4', className)} {...props} />
}

export function DialogTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 data-slot="dialog-title" className={className} {...props} />
}

export function DialogDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p data-slot="dialog-description" className={className} {...props} />
}
