import type { ButtonHTMLAttributes, Ref } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/**
 * shadcn/ui-aligned Button variants mapped onto Trip Design System tokens
 * (`--accent`, `--paper`, `--ink`, `--line`, `--surface-glass`, `--border-glass`).
 */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'rounded-pill border-0 bg-accent text-white hover:bg-accent-deep',
        outline: 'rounded-pill border border-line bg-transparent text-ink-2 hover:border-ink hover:text-ink',
        ghost: 'border-0 bg-transparent text-inherit',
        glass: 'rounded-pill border border-(--border-glass) bg-(--surface-glass) text-inherit backdrop-blur-md hover:border-(--border-glass-hover) hover:bg-(--surface-glass-raised)',
        pill: 'rounded-pill border-0',
        unstyled: '',
      },
      size: {
        default: 'min-h-11 px-5 text-sm',
        sm: 'min-h-9 px-3.5 text-[13px]',
        lg: 'min-h-12 px-8 text-[15px]',
        icon: 'h-11 w-11 shrink-0 rounded-full p-0',
        none: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  ref?: Ref<HTMLButtonElement>
}

export function Button({ className, variant, size, type = 'button', ref, ...props }: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
