import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type React from 'react'
import type { ScenerySlide } from '@/data/scenery'

/** 景观 id 与路线 slug 分离；背景、文案、队列共享一个状态。 */
export function useRouteCarousel(slides: ScenerySlide[]) {
  if (new Set(slides.map(slide => slide.id)).size !== slides.length) throw new Error('轮播景观标识不能重复')

  const [activeIndex, setActiveIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [holdCount, setHoldCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)

  const canNavigate = slides.length > 1
  const current = slides[activeIndex]
  const upcoming = Array.from({ length: Math.max(0, slides.length - 1) }, (_, offset) => {
    const index = (activeIndex + offset + 1) % slides.length
    return { slide: slides[index]!, index }
  })
  const progress = slides.length ? (activeIndex + 1) / slides.length : 0
  const autoPlaying = canNavigate && playing && !userPaused

  const stateRef = useRef({
    activeIndex,
    autoPlaying,
    loading,
    canNavigate,
    slides,
  })
  useLayoutEffect(() => {
    stateRef.current = { activeIndex, autoPlaying, loading, canNavigate, slides }
  })

  const reasonsRef = useRef(new Set<string>())
  const pendingRef = useRef(new Set<() => void>())
  const decodesRef = useRef(new Map<string, Promise<boolean>>())
  const requestedIndexRef = useRef(0)
  const requestIdRef = useRef(0)
  const disposedRef = useRef(false)
  const clickBlockedUntilRef = useRef(0)
  const gestureRef = useRef<{ x: number; y: number; id: number; target: Element | null } | null>(null)
  const elapsedRef = useRef(0)
  const lastTimeRef = useRef(0)
  const duration = 8000

  const setPaused = useCallback((reason: string, paused: boolean) => {
    const reasons = reasonsRef.current
    if (paused) reasons.add(reason)
    else reasons.delete(reason)
    setHoldCount(reasons.size)
  }, [])

  const togglePlay = useCallback(() => {
    if (!stateRef.current.canNavigate) return
    if (stateRef.current.autoPlaying) {
      setUserPaused(true)
      return
    }
    reasonsRef.current.delete('hover')
    reasonsRef.current.delete('focus')
    setHoldCount(reasonsRef.current.size)
    setUserPaused(false)
    setPlaying(true)
  }, [])

  const decodeCover = useCallback((slide: ScenerySlide): Promise<boolean> => {
    if (disposedRef.current || !slide.presentation.cover.src) return Promise.resolve(false)
    const decodes = decodesRef.current
    const cached = decodes.get(slide.id)
    if (cached) return cached
    const decoded = new Promise<boolean>(resolve => {
      const image = new Image()
      let settled = false
      const finish = (ok = false) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        image.onload = null
        image.onerror = null
        pendingRef.current.delete(cancel)
        resolve(ok)
      }
      const cancel = () => {
        finish(false)
        image.removeAttribute('srcset')
        image.removeAttribute('src')
      }
      const timer = setTimeout(cancel, 8000)
      pendingRef.current.add(cancel)
      image.onload = () => {
        if (typeof image.decode === 'function') image.decode().then(() => finish(true), () => finish(true))
        else finish(true)
      }
      image.onerror = cancel
      image.sizes = '100vw'
      if (slide.presentation.cover.srcset) image.srcset = slide.presentation.cover.srcset
      image.src = slide.presentation.cover.src
    })
    decodes.set(slide.id, decoded)
    void decoded.then(ok => {
      if (!ok && decodes.get(slide.id) === decoded) decodes.delete(slide.id)
    })
    return decoded
  }, [])

  const warmNext = useCallback((index: number) => {
    const list = stateRef.current.slides
    if (list.length > 1 && !disposedRef.current) {
      void decodeCover(list[(index + 1) % list.length]!)
    }
  }, [decodeCover])

  const goTo = useCallback(async (index: number) => {
    const list = stateRef.current.slides
    if (list.length <= 1 || disposedRef.current) return
    const nextIndex = ((index % list.length) + list.length) % list.length
    requestedIndexRef.current = nextIndex
    const id = ++requestIdRef.current
    if (nextIndex === stateRef.current.activeIndex) {
      setLoading(false)
      return
    }
    setLoading(true)
    const decoded = await decodeCover(list[nextIndex]!)
    if (disposedRef.current || id !== requestIdRef.current) return
    setImageFailed(!decoded)
    setActiveIndex(nextIndex)
    setLoading(false)
    elapsedRef.current = 0
    setPaused('credit', false)
    warmNext(nextIndex)
  }, [decodeCover, setPaused, warmNext])

  const previous = useCallback(() => goTo(requestedIndexRef.current - 1), [goTo])
  const next = useCallback(() => goTo(requestedIndexRef.current + 1), [goTo])

  const onKeydown = useCallback((event: React.KeyboardEvent) => {
    const list = stateRef.current.slides
    if (list.length <= 1 || event.altKey || event.ctrlKey || event.metaKey) return
    if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"], dialog')) return
    if (event.key === 'ArrowLeft') { event.preventDefault(); void previous() }
    if (event.key === 'ArrowRight') { event.preventDefault(); void next() }
    if (event.key === 'Home') { event.preventDefault(); void goTo(0) }
    if (event.key === 'End') { event.preventDefault(); void goTo(list.length - 1) }
  }, [goTo, next, previous])

  const cancelGesture = useCallback(() => {
    const saved = gestureRef.current
    gestureRef.current = null
    if (saved?.target?.hasPointerCapture(saved.id)) saved.target.releasePointerCapture(saved.id)
  }, [])

  const onPointerdown = useCallback((event: React.PointerEvent) => {
    if (!stateRef.current.canNavigate || disposedRef.current || !event.isPrimary || event.button !== 0) return
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest('input, textarea, select, summary, .hero-credit, dialog')) return
    const rail = target?.closest('.hero-rail-viewport')
    if (event.pointerType === 'touch' && rail && getComputedStyle(rail).overflowX !== 'hidden' && rail.scrollWidth > rail.clientWidth + 1) return
    const card = target?.closest('.hero-route-card')
    if (target?.closest('button, a') && !(event.pointerType === 'touch' && card)) return
    cancelGesture()
    const captureTarget = event.pointerType === 'touch' ? null : (event.currentTarget as Element)
    gestureRef.current = { x: event.clientX, y: event.clientY, id: event.pointerId, target: captureTarget }
    captureTarget?.setPointerCapture(event.pointerId)
  }, [cancelGesture])

  const onPointerup = useCallback((event: React.PointerEvent) => {
    const gesture = gestureRef.current
    if (!gesture || gesture.id !== event.pointerId) return
    const dx = event.clientX - gesture.x
    const dy = event.clientY - gesture.y
    cancelGesture()
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return
    clickBlockedUntilRef.current = performance.now() + 450
    if (dx < 0) void next()
    else void previous()
  }, [cancelGesture, next, previous])

  const captureClick = useCallback((event: React.MouseEvent) => {
    if (performance.now() >= clickBlockedUntilRef.current) return
    event.preventDefault()
    event.nativeEvent.stopImmediatePropagation?.()
    event.stopPropagation()
  }, [])

  useEffect(() => {
    disposedRef.current = false
    let frame = 0
    const reqId = requestIdRef
    const pending = pendingRef.current
    const decodes = decodesRef.current
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const motionChanged = () => {
      if (motion.matches) {
        setPlaying(false)
        setUserPaused(false)
      }
    }
    const visibilityChanged = () => setPaused('visibility', document.hidden)
    motion.addEventListener('change', motionChanged)
    document.addEventListener('visibilitychange', visibilityChanged)
    visibilityChanged()

    let observer: IntersectionObserver | null = null
    const stage = document.querySelector('.home-page .hero')
    if (stage && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(entries => setPaused('offscreen', !entries[0]?.isIntersecting), { threshold: .2 })
      observer.observe(stage)
    }

    warmNext(stateRef.current.activeIndex)

    const tick = (time: number) => {
      if (disposedRef.current) return
      const delta = lastTimeRef.current ? Math.min(time - lastTimeRef.current, 100) : 0
      lastTimeRef.current = time
      if (stateRef.current.autoPlaying && !reasonsRef.current.size && !stateRef.current.loading) {
        elapsedRef.current += delta
        if (elapsedRef.current >= duration) {
          elapsedRef.current = 0
          void next()
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      disposedRef.current = true
      reqId.current++
      cancelAnimationFrame(frame)
      observer?.disconnect()
      document.removeEventListener('visibilitychange', visibilityChanged)
      motion.removeEventListener('change', motionChanged)
      pending.forEach(cancel => cancel())
      pending.clear()
      decodes.clear()
      cancelGesture()
    }
  }, [cancelGesture, next, setPaused, warmNext])

  return {
    activeIndex,
    current,
    upcoming,
    progress,
    playing,
    userPaused,
    autoPlaying,
    holdCount,
    togglePlay,
    setPaused,
    canNavigate,
    loading,
    imageFailed,
    setImageFailed,
    goTo,
    previous,
    next,
    onKeydown,
    onPointerdown,
    onPointerup,
    cancelGesture,
    captureClick,
  }
}
