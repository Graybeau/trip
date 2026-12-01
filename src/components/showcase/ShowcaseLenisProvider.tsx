import { useEffect, useRef, type ReactNode } from 'react'
import Lenis from 'lenis'
import {
  updateShowcaseScroll,
  useShowcaseIntroDone,
  useShowcaseReducedMotion,
} from './showcaseStore'

export function ShowcaseLenisProvider({ children }: { children: ReactNode }) {
  const introDone = useShowcaseIntroDone()
  const reducedMotion = useShowcaseReducedMotion()
  const lenisRef = useRef<Lenis | null>(null)

  useEffect(() => {
    const syncNativeScroll = () => {
      const scrollY = window.scrollY
      const limit = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      updateShowcaseScroll({
        scrollY,
        limit,
        progress: scrollY / limit,
        velocity: 0,
      })
    }

    if (reducedMotion) {
      syncNativeScroll()
      window.addEventListener('scroll', syncNativeScroll, { passive: true })
      window.addEventListener('resize', syncNativeScroll, { passive: true })
      return () => {
        window.removeEventListener('scroll', syncNativeScroll)
        window.removeEventListener('resize', syncNativeScroll)
      }
    }

    const lenis = new Lenis({
      duration: 1.6,
      easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 2,
    })

    lenisRef.current = lenis
    lenis.stop()

    lenis.on('scroll', instance => {
      const limit = Math.max(1, instance.limit)
      updateShowcaseScroll({
        scrollY: instance.scroll,
        limit,
        progress: instance.progress,
        velocity: instance.velocity,
      })
    })

    let rafId = 0
    const raf = (time: number) => {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)

    const onAnchorClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest('a[href^="#"]')
      if (!anchor) return
      const href = anchor.getAttribute('href')
      if (!href || href === '#') return
      const dest = document.querySelector(href)
      if (dest instanceof HTMLElement) {
        event.preventDefault()
        lenis.scrollTo(dest, { offset: -100 })
      }
    }

    document.addEventListener('click', onAnchorClick)

    return () => {
      document.removeEventListener('click', onAnchorClick)
      cancelAnimationFrame(rafId)
      lenisRef.current = null
      lenis.destroy()
    }
  }, [reducedMotion])

  useEffect(() => {
    const lenis = lenisRef.current
    if (!lenis) return
    if (introDone) {
      lenis.start()
    } else {
      lenis.stop()
    }
  }, [introDone])

  return <>{children}</>
}
