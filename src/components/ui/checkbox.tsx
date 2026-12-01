import * as CheckboxPrimitive from '@radix-ui/react-checkbox'
import { Check } from 'lucide-react'
import type { ComponentPropsWithoutRef, Ref } from 'react'
import { cn } from '@/lib/utils'

/** shadcn/ui Checkbox primitive (Radix), themed with Trip accent / form tokens. */
export interface CheckboxProps extends ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> {
  ref?: Ref<HTMLButtonElement>
}

export function Checkbox({ className, ref, ...props }: CheckboxProps) {
  return (
    <CheckboxPrimitive.Root
      ref={ref}
      data-slot="checkbox"
      className={cn(
        'peer inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-xs border border-(--field-line) bg-(--field-bg) transition-colors',
        'focus-visible:shadow-(--ring-focus)',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-white',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" className="flex items-center justify-center text-current">
        <Check aria-hidden="true" focusable="false" strokeWidth={2.4} style={{ width: 14, height: 14 }} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}
