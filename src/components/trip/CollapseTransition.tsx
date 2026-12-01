import { useLayoutEffect, useRef, type HTMLAttributes, type ReactNode } from 'react'
import { prefersReducedMotion } from '@/composables/useScroll'

const DURATION = 250
const HIDDEN_STYLE = { display: 'none' } as const

function clearStyles(node: HTMLElement) {
  node.style.height = ''
  node.style.opacity = ''
  node.style.overflow = ''
  node.style.transition = ''
}

interface CollapseTransitionProps extends HTMLAttributes<HTMLDivElement> {
  show: boolean
  children: ReactNode
}

/**
 * P1-9：高度 + 透明度展开 / 收起（约 250ms）。
 * 保持子节点挂载并在收起态维持 display:none，与 SSR / 无 JS 表现及校验脚本对齐；减少动态效果时直接切换。
 */
export function CollapseTransition({ show, children, style, ...rest }: CollapseTransitionProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const prevShow = useRef<boolean | null>(null)
  const timerRef = useRef(0)

  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    if (prevShow.current === null) {
      prevShow.current = show
      return
    }
    if (prevShow.current === show) return
    prevShow.current = show

    window.clearTimeout(timerRef.current)
    if (prefersReducedMotion()) {
      clearStyles(node)
      node.style.display = show ? '' : 'none'
      return
    }

    if (show) {
      node.style.display = ''
      clearStyles(node)
      const target = node.scrollHeight
      node.style.overflow = 'hidden'
      node.style.height = '0px'
      node.style.opacity = '0'
      void node.offsetHeight
      node.style.transition = `height ${DURATION}ms cubic-bezier(.4,0,.2,1), opacity ${DURATION}ms ease`
      node.style.height = `${target}px`
      node.style.opacity = '1'
      timerRef.current = window.setTimeout(() => {
        clearStyles(node)
      }, DURATION + 20)
    } else {
      node.style.display = ''
      const currentHeight = node.getBoundingClientRect().height || node.scrollHeight
      node.style.overflow = 'hidden'
      node.style.height = `${currentHeight}px`
      node.style.opacity = '1'
      void node.offsetHeight
      node.style.transition = `height ${DURATION}ms cubic-bezier(.4,0,.2,1), opacity ${DURATION * 0.8}ms ease`
      node.style.height = '0px'
      node.style.opacity = '0'
      timerRef.current = window.setTimeout(() => {
        clearStyles(node)
        node.style.display = 'none'
      }, DURATION + 20)
    }
  }, [show])

  useLayoutEffect(() => () => window.clearTimeout(timerRef.current), [])

  const mergedStyle = show ? style : (style ? { ...style, ...HIDDEN_STYLE } : HIDDEN_STYLE)

  return (
    <div ref={ref} style={mergedStyle} {...rest}>
      {children}
    </div>
  )
}
