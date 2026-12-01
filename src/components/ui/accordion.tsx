import * as AccordionPrimitive from '@radix-ui/react-accordion'
import { ChevronDown } from 'lucide-react'
import type { ComponentPropsWithoutRef, Ref } from 'react'
import { cn } from '@/lib/utils'

/** shadcn/ui Accordion primitives (Radix), themed with Trip line / ink tokens. */
export const Accordion = AccordionPrimitive.Root

export interface AccordionItemProps extends ComponentPropsWithoutRef<typeof AccordionPrimitive.Item> {
  ref?: Ref<HTMLDivElement>
}

export function AccordionItem({ className, ref, ...props }: AccordionItemProps) {
  return <AccordionPrimitive.Item ref={ref} data-slot="accordion-item" className={cn('border-b border-line-soft', className)} {...props} />
}

export interface AccordionTriggerProps extends ComponentPropsWithoutRef<typeof AccordionPrimitive.Trigger> {
  ref?: Ref<HTMLButtonElement>
}

export function AccordionTrigger({ className, children, ref, ...props }: AccordionTriggerProps) {
  return (
    <AccordionPrimitive.Header className="flex">
      <AccordionPrimitive.Trigger
        ref={ref}
        data-slot="accordion-trigger"
        className={cn(
          'group flex min-h-11 flex-1 items-center justify-between gap-4 py-4 text-left text-[15px] font-semibold text-ink transition-colors hover:text-accent',
          'focus-visible:shadow-(--ring-focus)',
          className,
        )}
        {...props}
      >
        {children}
        <ChevronDown
          aria-hidden="true"
          focusable="false"
          strokeWidth={1.7}
          className="shrink-0 text-ink-3 transition-transform duration-(--dur-base) motion-reduce:transition-none group-data-[state=open]:rotate-180"
          style={{ width: 16, height: 16 }}
        />
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  )
}

export interface AccordionContentProps extends ComponentPropsWithoutRef<typeof AccordionPrimitive.Content> {
  ref?: Ref<HTMLDivElement>
}

export function AccordionContent({ className, children, ref, ...props }: AccordionContentProps) {
  return (
    <AccordionPrimitive.Content ref={ref} data-slot="accordion-content" className="overflow-hidden" {...props}>
      <div className={cn('pb-4 text-[15px] leading-(--lh-body) text-ink-2', className)}>{children}</div>
    </AccordionPrimitive.Content>
  )
}
