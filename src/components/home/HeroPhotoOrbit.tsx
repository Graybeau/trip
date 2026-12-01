import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react'
import { useScrollFrame } from '@/composables/useScroll'
import { heroOrbitPhotos, type HeroOrbitPhoto } from '@/data/home'

type OrbitRing = HeroOrbitPhoto['ring']

interface RingSpec {
  speed: number
  rVmax: number
  rMaxPx: number
  parallaxX: number
  parallaxY: number
  angleOffset: number
}

interface OrbitCardMeta {
  photo: HeroOrbitPhoto
  ring: OrbitRing
  baseAngle: number
}

const RINGS: readonly OrbitRing[] = ['outer', 'middle', 'inner']

const RING_CONFIG: Record<OrbitRing, RingSpec> = {
  outer: { speed: 0.018, rVmax: 56, rMaxPx: 830, parallaxX: 20, parallaxY: 15, angleOffset: -Math.PI / 2 },
  middle: { speed: -0.026, rVmax: 38, rMaxPx: 545, parallaxX: 12, parallaxY: 9, angleOffset: -Math.PI / 2 + Math.PI / 8 },
  inner: { speed: 0.036, rVmax: 19.5, rMaxPx: 270, parallaxX: 5, parallaxY: 4, angleOffset: -Math.PI / 2 + Math.PI / 6 },
}

/**
 * 首屏三层正圆环绕转图（无全局 Loading 遮罩）：
 * 外层、中层、内层三圈正圆轨道缓慢公转，并带轻微指针景深视差；
 * 卡片外框沿圆心半径辐射朝向（转到不同方位呈现横向/斜向/竖向变化），内部照片逆向回正始终正向朝上；
 * 越靠近中心越柔淡消隐，既露出外缘轮廓，又保证标题区通透可读。
 */
export function HeroPhotoOrbit({
  heroRef,
}: {
  heroRef: RefObject<HTMLElement | null>
}) {
  const orbitRef = useRef<HTMLDivElement | null>(null)
  const cardRefs = useRef<(HTMLDivElement | null)[]>([])
  const imgRefs = useRef<(HTMLImageElement | null)[]>([])
  const sizeRef = useRef({ width: 1280, height: 800 })
  const pointerTargetRef = useRef({ x: 0, y: 0 })
  const pointerCurrentRef = useRef({ x: 0, y: 0 })
  const scrollProgressRef = useRef(0)
  const scrollVelocityRef = useRef(0)
  const lastScrollYRef = useRef(0)
  const lastScrollTimeRef = useRef(0)
  const reducedMotionRef = useRef(false)
  const elapsedRef = useRef(0)
  const rafIdRef = useRef<number | null>(null)
  const lastFrameRef = useRef<number | null>(null)

  const cards = useMemo<OrbitCardMeta[]>(() =>
    RINGS.flatMap((ring) => {
      const list = heroOrbitPhotos.filter(photo => photo.ring === ring)
      const { angleOffset } = RING_CONFIG[ring]
      return list.map((photo, index) => ({
        photo,
        ring,
        baseAngle: angleOffset + (index / list.length) * Math.PI * 2,
      }))
    }), [])

  const layoutCards = useCallback((elapsedSec: number) => {
    const { width, height } = sizeRef.current
    if (!width || !height) return

    const vmax = Math.max(width, height) / 100
    const px = pointerCurrentRef.current.x
    const py = pointerCurrentRef.current.y

    for (let i = 0; i < cards.length; i += 1) {
      const el = cardRefs.current[i]
      const imgEl = imgRefs.current[i]
      const meta = cards[i]
      if (!el || !meta) continue

      const spec = RING_CONFIG[meta.ring]
      // 使用纯正圆半径（rx === ry === r），在桌面与窄屏下保持等距同心圆环
      const r = Math.min(spec.rVmax * vmax, spec.rMaxPx)
      const angle = meta.baseAngle + elapsedSec * spec.speed

      const x = Math.cos(angle) * r + px * spec.parallaxX
      const y = Math.sin(angle) * r + py * spec.parallaxY
      // 卡片外框沿半径辐射朝向圆心（radial spoke），内部图片反向旋转回正保持正向朝上
      const radialDeg = (angle * 180) / Math.PI

      el.style.transform = `translate3d(calc(-50% + ${x.toFixed(2)}px), calc(-50% + ${y.toFixed(2)}px), 0) rotate(${radialDeg.toFixed(2)}deg)`
      if (imgEl) {
        imgEl.style.transform = `translate(-50%, -50%) rotate(${(-radialDeg).toFixed(2)}deg)`
      }
    }
  }, [cards])

  const startLoop = useCallback(() => {
    if (rafIdRef.current !== null || reducedMotionRef.current || scrollProgressRef.current >= 0.995) return
    lastFrameRef.current = null
    const tick = (now: number) => {
      if (reducedMotionRef.current || scrollProgressRef.current >= 0.995) {
        rafIdRef.current = null
        lastFrameRef.current = null
        return
      }
      if (lastFrameRef.current !== null) {
        const dt = Math.min((now - lastFrameRef.current) / 1000, 0.1)
        // 滚动速度加成：滚得越快，轨道转得越快（对标 rbp-ai-app-template 的 scroll-velocity acceleration）
        const velocityBoost = 1 + Math.min(scrollVelocityRef.current / 300, 6) * 0.8
        elapsedRef.current += dt * velocityBoost
        // 速度指数衰减（无滚动时平滑回落到 1x）
        scrollVelocityRef.current *= Math.exp(-dt * 3.5)
        const ease = 1 - Math.exp(-dt * 5.5)
        pointerCurrentRef.current.x += (pointerTargetRef.current.x - pointerCurrentRef.current.x) * ease
        pointerCurrentRef.current.y += (pointerTargetRef.current.y - pointerCurrentRef.current.y) * ease
      }
      lastFrameRef.current = now
      layoutCards(elapsedRef.current)
      rafIdRef.current = requestAnimationFrame(tick)
    }
    rafIdRef.current = requestAnimationFrame(tick)
  }, [layoutCards])

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
    }
    lastFrameRef.current = null
  }, [])

  useEffect(() => {
    cardRefs.current.length = cards.length
    imgRefs.current.length = cards.length
    const orbitEl = orbitRef.current
    const heroEl = heroRef.current ?? orbitEl
    if (!orbitEl || !heroEl) return

    const syncSize = () => {
      const rect = heroEl.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        sizeRef.current = { width: rect.width, height: rect.height }
        layoutCards(elapsedRef.current)
      }
    }
    syncSize()

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null
    ro?.observe(heroEl)

    const finePointer = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const handlePointerMove = (event: PointerEvent) => {
      if (reducedMotionRef.current || scrollProgressRef.current >= 0.995) return
      const { width, height } = sizeRef.current
      if (!width || !height) return
      pointerTargetRef.current.x = Math.max(-1, Math.min(1, (event.clientX / width - 0.5) * 2))
      pointerTargetRef.current.y = Math.max(-1, Math.min(1, (event.clientY / height - 0.5) * 2))
    }
    const handlePointerLeave = () => {
      pointerTargetRef.current.x = 0
      pointerTargetRef.current.y = 0
    }
    if (finePointer) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true })
      document.addEventListener('mouseleave', handlePointerLeave)
    }

    const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
    const syncMotion = () => {
      reducedMotionRef.current = Boolean(mq?.matches)
      if (reducedMotionRef.current) {
        stopLoop()
        pointerTargetRef.current = { x: 0, y: 0 }
        pointerCurrentRef.current = { x: 0, y: 0 }
        layoutCards(0)
      } else {
        startLoop()
      }
    }
    syncMotion()
    mq?.addEventListener('change', syncMotion)

    return () => {
      stopLoop()
      ro?.disconnect()
      if (finePointer) {
        window.removeEventListener('pointermove', handlePointerMove)
        document.removeEventListener('mouseleave', handlePointerLeave)
      }
      mq?.removeEventListener('change', syncMotion)
    }
  }, [cards.length, heroRef, layoutCards, startLoop, stopLoop])

  useScrollFrame(() => {
    const orbitEl = orbitRef.current
    if (!orbitEl) return
    const heroHeight = sizeRef.current.height || heroRef.current?.offsetHeight || 800
    const fadeDistance = Math.max(300, heroHeight * 0.65)
    const progress = Math.min(1, Math.max(0, window.scrollY / fadeDistance))
    scrollProgressRef.current = progress

    // 追踪滚动速度
    const now = performance.now()
    const dtScroll = now - lastScrollTimeRef.current
    if (dtScroll > 0) {
      const rawV = Math.abs(window.scrollY - lastScrollYRef.current) / (dtScroll / 1000)
      scrollVelocityRef.current = Math.max(scrollVelocityRef.current, rawV)
    }
    lastScrollYRef.current = window.scrollY
    lastScrollTimeRef.current = now

    const opacity = progress >= 0.995 ? 0 : Math.pow(1 - progress, 1.45)
    const scale = reducedMotionRef.current ? 1 : 1 + progress * 0.06
    const shiftY = reducedMotionRef.current ? 0 : -progress * 20

    orbitEl.style.setProperty('--hero-orbit-opacity', opacity.toFixed(4))
    orbitEl.style.setProperty('--hero-orbit-scale', scale.toFixed(4))
    orbitEl.style.setProperty('--hero-orbit-shift', `${shiftY.toFixed(2)}px`)
    heroRef.current?.style.setProperty('--hero-fade', opacity.toFixed(4))

    if (progress >= 0.995) {
      stopLoop()
    } else if (!reducedMotionRef.current) {
      startLoop()
    }
  })

  return (
    <div ref={orbitRef} className="hero-orbit" aria-hidden="true">
      <div className="hero-orbit-stage">
        {cards.map((meta, index) => (
          <div
            key={`${meta.ring}-${index}-${meta.photo.src}`}
            ref={el => { cardRefs.current[index] = el }}
            className={`hero-orbit-card hero-orbit-card--${meta.ring}`}
            style={{ '--orbit-stagger': `${index * 26}ms` } as React.CSSProperties}
          >
            <img
              ref={el => { imgRefs.current[index] = el }}
              src={meta.photo.src}
              alt=""
              loading="eager"
              decoding="async"
              draggable={false}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
