import type { InputHTMLAttributes, Ref, TextareaHTMLAttributes } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/**
 * shadcn/ui-aligned form controls mapped onto Trip Design System form tokens
 * (`--field-bg`, `--field-line`, `--field-line-focus`, `--ring-focus`, `--radius-sm`).
 */
export const fieldVariants = cva(
  'w-full min-h-11 rounded-sm border px-4 py-2 text-base text-ink outline-none transition-colors placeholder:text-ink-4 disabled:cursor-not-allowed disabled:bg-(--field-bg-disabled) disabled:opacity-60',
  {
    variants: {
      variant: {
        default: 'border-(--field-line) bg-(--field-bg) focus-visible:border-(--field-line-focus) focus-visible:shadow-(--ring-focus)',
        glass: 'border-(--border-glass) bg-(--surface-glass) text-inherit backdrop-blur-sm focus-visible:border-(--color-champagne) focus-visible:shadow-(--ring-focus)',
        // 嵌入已有容器（如搜索框）时只借用组件契约，样式完全交给页面样式
        unstyled: '',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export interface InputProps
  extends InputHTMLAttributes<HTMLInputElement>,
    VariantProps<typeof fieldVariants> {
  ref?: Ref<HTMLInputElement>
}

export function Input({ className, variant, type = 'text', ref, ...props }: InputProps) {
  return <input ref={ref} type={type} data-slot="input" className={cn(fieldVariants({ variant }), className)} {...props} />
}

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>,
    VariantProps<typeof fieldVariants> {
  ref?: Ref<HTMLTextAreaElement>
}

export function Textarea({ className, variant, rows = 3, ref, ...props }: TextareaProps) {
  return <textarea ref={ref} rows={rows} data-slot="textarea" className={cn(fieldVariants({ variant }), 'resize-y', className)} {...props} />
}
