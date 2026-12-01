import { useId, type HTMLAttributes, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/**
 * Lightweight shadcn/ui-style form field composition.
 * Keeps a single source of truth for label/control/hint/error wiring via useId,
 * without pulling in react-hook-form — form submission stays native.
 */
export interface FormFieldProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  children: (ids: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode
}

export function FormField({ label, hint, error, children, className, ...props }: FormFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const invalid = !!error
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined

  return (
    <div data-slot="form-field" className={cn('flex flex-col gap-2', className)} {...props}>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, describedBy, invalid })}
      {hint && <p id={hintId} className="text-[13px] text-ink-3">{hint}</p>}
      {error && <p id={errorId} role="alert" className="text-[13px] text-danger">{error}</p>}
    </div>
  )
}

/** shadcn/ui-aligned fieldset wrapper for grouped controls. */
export function FormGroup({ className, children, ...props }: HTMLAttributes<HTMLFieldSetElement>) {
  return (
    <fieldset data-slot="form-group" className={cn('flex flex-col gap-6', className)} {...props}>
      {children}
    </fieldset>
  )
}
