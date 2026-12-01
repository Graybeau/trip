import type { HTMLAttributes } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/** shadcn/ui-aligned Badge variants skin-mapped to Trip Design System chips & pills. */
export const badgeVariants = cva(
  'inline-flex items-center font-semibold',
  {
    variants: {
      variant: {
        outline: 'rounded-pill border border-line text-ink-2',
        glass: 'rounded-pill bg-(--surface-glass) text-dark-1 backdrop-blur-sm',
        solid: 'rounded-pill bg-ink text-white',
        accent: 'rounded-pill border border-(--accent-ring) bg-accent-soft text-accent',
        champagne: 'rounded-pill bg-champagne text-night-deep',
        unstyled: '',
      },
    },
    defaultVariants: {
      variant: 'outline',
    },
  },
)

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}
