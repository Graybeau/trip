import { useEffect, useRef, useState, type HTMLAttributes } from 'react'
import { prefersReducedMotion } from '@/composables/useScroll'
import { cn } from '@/lib/utils'

export interface NumberTickerProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  value: number
  /** 动画时长；reduced-motion / 打印时直接落到终值 */
  durationMs?: number
  /** 小数位 */
  decimals?: number
  /** 千分位分隔，默认开启 */
  group?: boolean
  /** 首次挂载是否从 0 滚动到初值，默认开启 */
  fromZero?: boolean
  prefix?: string
  suffix?: string
}

function formatValue(value: number, decimals: number, group: boolean) {
  const fixed = value.toFixed(decimals)
  if (!group) return fixed
  const [int, frac] = fixed.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return frac ? `${grouped}.${frac}` : grouped
}

/**
 * React Bits `NumberTicker` pattern (TS + Tailwind v4):
 * 纯 requestAnimationFrame 数字过渡，零 npm 依赖、无布局跳动（tabular-nums + min-width）。
 * 遵守 reduced-motion / print：直接进入终值；不依赖 IntersectionObserver，组件挂载即计数。
 */
export function NumberTicker({
  value,
  durationMs = 900,
  decimals = 0,
  group = true,
  fromZero = true,
  prefix = '',
  suffix = '',
  className,
  ...props
}: NumberTickerProps) {
  const [reducedMotion, setReducedMotion] = useState(() => typeof window === 'undefined' || prefersReducedMotion())
  const [display, setDisplay] = useState(() => (fromZero ? 0 : value))
  const previousRef = useRef(fromZero ? 0 : value)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (reducedMotion) {
      previousRef.current = value
      return
    }

    const from = previousRef.current
    if (from === value) return

    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      const eased = 1 - Math.pow(1 - t, 3)
      const next = from + (value - from) * eased
      previousRef.current = next
      setDisplay(next)
      if (t < 1) frame = requestAnimationFrame(tick)
      else {
        previousRef.current = value
        setDisplay(value)
      }
    }
    frame = requestAnimationFrame(tick)

    const printHandler = () => {
      cancelAnimationFrame(frame)
      previousRef.current = value
      setDisplay(value)
    }
    window.addEventListener('beforeprint', printHandler)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('beforeprint', printHandler)
    }
  }, [value, durationMs, reducedMotion])

  // reduced-motion / 打印时直接呈现终值，不经过 state，避免 effect 内同步 setState
  const shown = reducedMotion ? value : display
  const text = formatValue(shown, decimals, group)
  return (
    <span
      data-slot="number-ticker"
      className={cn('rb-number-ticker tabular-nums', className)}
      style={{ minWidth: `${formatValue(value, decimals, group).length}ch` }}
      {...props}
    >
      {prefix}{text}{suffix}
    </span>
  )
}
