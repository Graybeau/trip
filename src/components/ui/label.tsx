import { Label as LabelPrimitive } from '@radix-ui/react-label'
import type { ComponentPropsWithoutRef, Ref } from 'react'
import { cn } from '@/lib/utils'

/** shadcn/ui Label primitive (Radix), themed with Trip ink tokens. */
export interface LabelProps extends ComponentPropsWithoutRef<typeof LabelPrimitive> {
  ref?: Ref<HTMLLabelElement>
}

export function Label({ className, ref, ...props }: LabelProps) {
  return (
    <LabelPrimitive
      ref={ref}
      data-slot="label"
      className={cn('text-sm font-semibold text-ink-2 peer-disabled:opacity-60', className)}
      {...props}
    />
  )
}
