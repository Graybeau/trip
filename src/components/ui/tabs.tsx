import { createContext, forwardRef, useContext, type HTMLAttributes, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface TabsContextValue {
  value: string
  onValueChange: (next: string) => void
}

const TabsContext = createContext<TabsContextValue | null>(null)

/** shadcn/ui-style accessible Tabs primitives using native button triggers. */
export function Tabs({
  value,
  onValueChange,
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { value: string; onValueChange: (next: string) => void }) {
  return (
    <TabsContext.Provider value={{ value, onValueChange }}>
      <div data-slot="tabs" className={className} {...props}>
        {children}
      </div>
    </TabsContext.Provider>
  )
}

export const TabsList = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function TabsList(
  { className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      data-slot="tabs-list"
      role="tablist"
      className={cn('relative flex items-center', className)}
      {...props}
    />
  )
})

export function TabsTrigger({
  value,
  className,
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { value: string }) {
  const ctx = useContext(TabsContext)
  const selected = ctx?.value === value

  return (
    <button
      data-slot="tabs-trigger"
      type="button"
      role="tab"
      aria-selected={selected}
      data-state={selected ? 'active' : 'inactive'}
      className={cn('relative cursor-pointer border-0', !selected && 'bg-transparent', selected && 'is-active', className)}
      onClick={event => {
        ctx?.onValueChange(value)
        onClick?.(event)
      }}
      {...props}
    />
  )
}
