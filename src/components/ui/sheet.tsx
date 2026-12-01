import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef, Ref } from 'react'
import { cn } from '@/lib/utils'

/** shadcn/ui Sheet (drawer) primitives (Radix Dialog), themed with Trip surface / scrim tokens. */
export const Sheet = DialogPrimitive.Root
export const SheetTrigger = DialogPrimitive.Trigger
export const SheetClose = DialogPrimitive.Close
export const SheetTitle = DialogPrimitive.Title
export const SheetDescription = DialogPrimitive.Description

export const sheetVariants = cva(
  'fixed z-(--z-overlay) flex flex-col gap-4 bg-surface p-6 text-ink shadow-(--shadow-overlay)',
  {
    variants: {
      side: {
        top: 'inset-x-0 top-0 max-h-[85vh] border-b border-line',
        bottom: 'inset-x-0 bottom-0 max-h-[85vh] rounded-t-md border-t border-line',
        left: 'inset-y-0 left-0 h-full w-[min(88vw,400px)] border-r border-line',
        right: 'inset-y-0 right-0 h-full w-[min(88vw,400px)] border-l border-line',
      },
    },
    defaultVariants: { side: 'right' },
  },
)

export interface SheetContentProps
  extends ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
    VariantProps<typeof sheetVariants> {
  ref?: Ref<HTMLDivElement>
  showClose?: boolean
}

export function SheetContent({ className, side, showClose = true, children, ref, ...props }: SheetContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay data-slot="sheet-overlay" className="fixed inset-0 z-(--z-overlay) bg-(--scrim) backdrop-blur-sm" />
      <DialogPrimitive.Content
        ref={ref}
        data-slot="sheet-content"
        className={cn(sheetVariants({ side }), className)}
        {...props}
      >
        {children}
        {showClose && (
          <DialogPrimitive.Close
            data-slot="sheet-close"
            aria-label="关闭"
            className="absolute top-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-transparent text-ink-2 transition-colors hover:border-ink hover:text-ink focus-visible:shadow-(--ring-focus)"
          >
            <X aria-hidden="true" focusable="false" strokeWidth={1.7} style={{ width: 18, height: 18 }} />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}
