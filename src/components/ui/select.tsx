import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import type { ComponentPropsWithoutRef, Ref } from 'react'
import { cn } from '@/lib/utils'

/** shadcn/ui Select primitives (Radix), themed with Trip form / overlay tokens. */
export const Select = SelectPrimitive.Root
export const SelectGroup = SelectPrimitive.Group
export const SelectValue = SelectPrimitive.Value

export interface SelectTriggerProps extends ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger> {
  ref?: Ref<HTMLButtonElement>
}

export function SelectTrigger({ className, children, ref, ...props }: SelectTriggerProps) {
  return (
    <SelectPrimitive.Trigger
      ref={ref}
      data-slot="select-trigger"
      className={cn(
        'flex min-h-11 w-full items-center justify-between gap-2 rounded-sm border border-(--field-line) bg-(--field-bg) px-4 py-2 text-base text-ink outline-none transition-colors',
        'data-[placeholder]:text-ink-4 focus-visible:border-(--field-line-focus) focus-visible:shadow-(--ring-focus)',
        'disabled:cursor-not-allowed disabled:bg-(--field-bg-disabled) disabled:opacity-60',
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown aria-hidden="true" focusable="false" strokeWidth={1.7} className="shrink-0 text-ink-3" style={{ width: 16, height: 16 }} />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

export interface SelectContentProps extends ComponentPropsWithoutRef<typeof SelectPrimitive.Content> {
  ref?: Ref<HTMLDivElement>
}

export function SelectContent({ className, children, position = 'popper', ref, ...props }: SelectContentProps) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        ref={ref}
        position={position}
        data-slot="select-content"
        className={cn(
          'z-(--z-overlay) max-h-80 min-w-(--radix-select-trigger-width) overflow-hidden rounded-sm border border-line bg-surface text-ink shadow-(--shadow-overlay)',
          className,
        )}
        {...props}
      >
        <SelectPrimitive.ScrollUpButton className="flex h-7 items-center justify-center text-ink-3">
          <ChevronUp aria-hidden="true" focusable="false" strokeWidth={1.7} style={{ width: 16, height: 16 }} />
        </SelectPrimitive.ScrollUpButton>
        <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
        <SelectPrimitive.ScrollDownButton className="flex h-7 items-center justify-center text-ink-3">
          <ChevronDown aria-hidden="true" focusable="false" strokeWidth={1.7} style={{ width: 16, height: 16 }} />
        </SelectPrimitive.ScrollDownButton>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

export interface SelectItemProps extends ComponentPropsWithoutRef<typeof SelectPrimitive.Item> {
  ref?: Ref<HTMLDivElement>
}

export function SelectItem({ className, children, ref, ...props }: SelectItemProps) {
  return (
    <SelectPrimitive.Item
      ref={ref}
      data-slot="select-item"
      className={cn(
        'relative flex min-h-10 cursor-pointer select-none items-center rounded-xs py-2 pr-9 pl-3 text-[15px] text-ink-2 outline-none',
        'data-[highlighted]:bg-paper-3 data-[highlighted]:text-ink data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        'focus-visible:shadow-(--ring-focus)',
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <span className="absolute right-3 flex items-center text-accent">
        <SelectPrimitive.ItemIndicator>
          <Check aria-hidden="true" focusable="false" strokeWidth={2.2} style={{ width: 15, height: 15 }} />
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  )
}

export const SelectSeparator = SelectPrimitive.Separator
export const SelectLabel = SelectPrimitive.Label
