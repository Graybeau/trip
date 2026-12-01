import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ElementType, type ReactNode, type Ref } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

type Direction = 'vertical' | 'horizontal'
type StaggerFrom = 'start' | 'end' | 'center' | 'edges' | 'random'
type Wipe = 'none' | 'up' | 'down' | 'left' | 'right' | 'center'

const WIPES: Record<Exclude<Wipe, 'none'>, string> = {
  up: 'linear-gradient(to top, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))',
  down: 'linear-gradient(to bottom, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))',
  left: 'linear-gradient(to left, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))',
  right: 'linear-gradient(to right, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))',
  center:
    'radial-gradient(farthest-corner at 50% 50%, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))',
}

export interface AnimatedContentProps {
  children?: ReactNode
  container?: string | HTMLElement | null
  distance?: number
  direction?: Direction
  reverse?: boolean
  duration?: number
  ease?: string
  initialOpacity?: number
  animateOpacity?: boolean
  scale?: number
  blur?: number
  rotate?: number
  tilt?: number
  wipe?: Wipe
  threshold?: number
  delay?: number
  stagger?: number
  staggerFrom?: StaggerFrom
  trigger?: 'scroll' | 'mount'
  once?: boolean
  scrub?: boolean | number
  disappearAfter?: number
  disappearDuration?: number
  disappearEase?: string
  onStart?: () => void
  onComplete?: () => void
  onDisappearanceComplete?: () => void
  className?: string
  style?: CSSProperties
  /** 直接渲染成目标标签（如 h2），避免额外 DOM 包裹破坏布局/回归契约。默认 div。 */
  as?: ElementType
  id?: string
  role?: string
  'aria-hidden'?: boolean
  'aria-labelledby'?: string
}

/**
 * React Bits `AnimatedContent` 官方组件（GSAP + ScrollTrigger）：滚动进入视口时位移/淡入/错峰入场。
 * 本地适配：TS 类型、`as` 标签与 `data-slot` 契约；callbacks 改在 effect 写入（react-hooks v7）；
 * reduced-motion 与打印下由 CSS 强制静态可见，避免 ScrollTrigger 未触发时内容隐藏。
 */
export function AnimatedContent({
  children,
  container,
  distance = 100,
  direction = 'vertical',
  reverse = false,
  duration = 0.8,
  ease = 'power3.out',
  initialOpacity = 0,
  animateOpacity = true,
  scale = 1,
  blur = 0,
  rotate = 0,
  tilt = 0,
  wipe = 'none',
  threshold = 0.1,
  delay = 0,
  stagger = 0,
  staggerFrom = 'start',
  trigger = 'scroll',
  once = true,
  scrub = false,
  disappearAfter = 0,
  disappearDuration = 0.5,
  disappearEase = 'power3.in',
  onStart,
  onComplete,
  onDisappearanceComplete,
  className = '',
  style,
  as: Tag = 'div',
  id,
  role,
  ...rest
}: AnimatedContentProps) {
  const ref = useRef<HTMLElement>(null)
  const callbacksRef = useRef({ onStart, onComplete, onDisappearanceComplete })

  useEffect(() => {
    callbacksRef.current = { onStart, onComplete, onDisappearanceComplete }
  }, [onStart, onComplete, onDisappearanceComplete])

  useIsomorphicLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined

    const scroller: Element | null = container
      ? typeof container === 'string' ? document.querySelector(container) : container
      : document.getElementById('snap-main-container')

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    const ctx = gsap.context(() => {
      const targets = stagger > 0 && el.children.length ? Array.from(el.children) : [el]
      const horizontal = direction === 'horizontal'
      const axis = horizontal ? 'x' : 'y'
      const sign = reverse ? -1 : 1
      const mask = WIPES[wipe as Exclude<Wipe, 'none'>]

      gsap.set(el, { visibility: 'visible' })

      if (reduce) {
        callbacksRef.current.onComplete?.()
        return
      }

      const from: gsap.TweenVars = {
        [axis]: distance * sign,
        scale,
        opacity: animateOpacity ? initialOpacity : 1,
      }
      const to: gsap.TweenVars = {
        [axis]: 0,
        scale: 1,
        opacity: 1,
        duration,
        ease,
      }

      if (blur > 0) {
        from.filter = `blur(${blur}px)`
        to.filter = 'blur(0px)'
      }
      if (rotate) {
        from.rotation = rotate * sign
        to.rotation = 0
      }
      if (tilt) {
        const tiltAxis = horizontal ? 'rotationY' : 'rotationX'
        from[tiltAxis] = horizontal ? -tilt * sign : tilt * sign
        to[tiltAxis] = 0
        from.transformPerspective = 900
        to.transformPerspective = 900
      }
      if (mask) {
        gsap.set(targets, { maskImage: mask, webkitMaskImage: mask })
        from['--ac-wipe'] = 0
        to['--ac-wipe'] = 1
      }
      if (stagger > 0) to.stagger = { each: stagger, from: staggerFrom }

      const settle = () => {
        if (scrub) return
        gsap.set(targets, { clearProps: mask ? 'filter,transform,maskImage,webkitMaskImage' : 'filter,transform' })
      }

      const disappear = () => {
        if (disappearAfter <= 0) return
        const out: gsap.TweenVars = {
          [axis]: -distance * sign,
          scale: 0.8,
          opacity: animateOpacity ? initialOpacity : 0,
          delay: disappearAfter,
          duration: disappearDuration,
          ease: disappearEase,
          onComplete: () => callbacksRef.current.onDisappearanceComplete?.(),
        }
        if (blur > 0) out.filter = `blur(${blur}px)`
        if (stagger > 0) out.stagger = { each: stagger, from: staggerFrom }
        gsap.to(targets, out)
      }

      const tl = gsap.timeline({
        paused: true,
        onStart: () => callbacksRef.current.onStart?.(),
        onComplete: () => {
          callbacksRef.current.onComplete?.()
          settle()
          if (once && !scrub) disappear()
        },
      })
      tl.fromTo(targets, from, to, scrub ? 0 : Math.max(delay, 0))

      if (trigger === 'mount') {
        tl.play()
        return
      }

      const start = `top ${(1 - threshold) * 100}%`

      if (scrub) {
        ScrollTrigger.create({
          trigger: el,
          scroller: scroller ?? undefined,
          start,
          end: `top ${Math.max((1 - threshold) * 100 - 45, 5)}%`,
          scrub: scrub === true ? true : Math.max(Number(scrub) || 0, 0.01),
          animation: tl,
        })
        return
      }

      ScrollTrigger.create({
        trigger: el,
        scroller: scroller ?? undefined,
        start,
        once,
        onEnter: () => tl.play(),
        onLeaveBack: once
          ? undefined
          : () => {
              if (mask) gsap.set(targets, { maskImage: mask, webkitMaskImage: mask })
              tl.reverse()
            },
      })
    }, el)

    return () => ctx.revert()
  }, [
    container,
    distance,
    direction,
    reverse,
    duration,
    ease,
    initialOpacity,
    animateOpacity,
    scale,
    blur,
    rotate,
    tilt,
    wipe,
    threshold,
    delay,
    stagger,
    staggerFrom,
    trigger,
    once,
    scrub,
    disappearAfter,
    disappearDuration,
    disappearEase,
  ])

  const Element = Tag as ElementType
  return (
    <Element
      ref={ref as Ref<HTMLElement>}
      id={id}
      role={role}
      className={`rb-animated-content${className ? ` ${className}` : ''}`}
      data-slot="animated-content"
      style={{ visibility: 'hidden', ...style }}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </Element>
  )
}

export default AnimatedContent;
