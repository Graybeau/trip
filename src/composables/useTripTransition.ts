import { useEffect, useLayoutEffect } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import { prefersReducedMotion } from '@/composables/useScroll'
import { buildHeroSlides } from '@/data/heroSlides'
import { getCachedTrip, preloadTrip } from '@/data/trips'
import { routeVariantGroup } from '@/data/home'
import type { ItineraryImage, TripDetail } from '@/data/types'
import { currentLocale, type AppLocale } from '@/i18n'
import { createStore } from '@/lib/store'

export type HomeCategory = 'all' | 'enter' | 'winter' | 'chuanxi' | 'xinjiang'

/** 首页路线分类选区（全局轻存储）：返回详情后保持原本选中的 Tab，避免退场时找不到对应卡片。 */
export const homeCategoryStore = createStore<HomeCategory>('all')

interface Rect {
  left: number
  top: number
  width: number
  height: number
}

interface TitleStyleSnap {
  fontFamily: string
  fontSize: string
  fontWeight: string
  lineHeight: string
  letterSpacing: string
  color: string
  width: number
  height: number
}

interface HomeOriginRecord {
  slug: string
  groupKey: string
  category: HomeCategory
  scrollY: number
  railScrollLeft: number
  historyIdx: number
}

interface PendingEnter {
  token: number
  started: boolean
  slug: string
  groupKey: string
  cardFaceRect: Rect
  cardFrameRect: Rect
  cardRadius: number
  coverSrc: string
  coverSrcset?: string
  coverPosition: string
  natWidth: number
  natHeight: number
  cardTitleRect: Rect
  cardTitleText: string
  cardTitleStyle: TitleStyleSnap
}

interface PendingReturn {
  token: number
  started: boolean
  origin: HomeOriginRecord
  heroImgRect: Rect
  heroClipBottom: number
  carouselRect: Rect
  backdropSrc: string
  backdropPosition: string
  natWidth: number
  natHeight: number
  coverSrc: string
  coverSrcset?: string
  coverPosition: string
  heroTitleRect: Rect
  heroTitleFontSize: number
  heroTitleClone: HTMLElement | null
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

const ENTER_MS = 460
const RETURN_MS = 420
const PRELOAD_TIMEOUT_MS = 900
const WATCHDOG_MS = 1400
const TRANSITION_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

let tripViewLoader: (() => Promise<unknown>) | null = null
const decodedSrcCache = new Set<string>()
const inflightDecode = new Map<string, Promise<void>>()

let seq = 0
let forwardSeq = 0
let pendingEnter: PendingEnter | null = null
let pendingReturn: PendingReturn | null = null
let activeOrigin: HomeOriginRecord | null = null
let pendingRailRestore: number | null = null

let activeLayer: HTMLElement | null = null
let activeAnimations: Animation[] = []
let activeHiddenTargets: HTMLElement[] = []
let watchdogId = 0

export function registerTripViewLoader(loader: () => Promise<unknown>) {
  tripViewLoader = loader
}

function isReducedMotion(): boolean {
  return typeof window === 'undefined' || prefersReducedMotion()
}

function isModifiedClick(event: React.MouseEvent): boolean {
  return (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
}

function normalizePath(pathname: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  const stripped = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname
  return stripped || '/'
}

export function isHomePathname(pathname: string): boolean {
  return normalizePath(pathname) === '/'
}

function decodeImageSrc(src: string | undefined): Promise<void> {
  if (!src || typeof Image === 'undefined') return Promise.resolve()
  if (decodedSrcCache.has(src)) return Promise.resolve()
  const existing = inflightDecode.get(src)
  if (existing) return existing

  const task = new Promise<void>(resolve => {
    const img = new Image()
    img.decoding = 'async'
    const done = () => {
      decodedSrcCache.add(src)
      inflightDecode.delete(src)
      resolve()
    }
    img.src = src
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img.decode().then(done, done)
      } else {
        done()
      }
      return
    }
    img.addEventListener('load', () => {
      if (typeof img.decode === 'function') {
        img.decode().then(done, done)
      } else {
        done()
      }
    }, { once: true })
    img.addEventListener('error', () => {
      inflightDecode.delete(src)
      resolve()
    }, { once: true })
  })

  inflightDecode.set(src, task)
  return task
}

export function preloadTripAssets(
  slug: string,
  locale?: string,
  cover?: Pick<ItineraryImage, 'src'> | null,
) {
  if (typeof window === 'undefined') return
  const resolvedLocale = (locale ?? currentLocale.value) as AppLocale
  void tripViewLoader?.()
  void preloadTrip(slug, resolvedLocale)
  if (cover?.src) void decodeImageSrc(cover.src)
}

function parseAxisPosition(token: string | undefined, fallback: number): number {
  if (!token) return fallback
  const value = token.trim().toLowerCase()
  if (value === 'center') return 0.5
  if (value === 'left' || value === 'top') return 0
  if (value === 'right' || value === 'bottom') return 1
  if (value.endsWith('%')) {
    const pct = parseFloat(value)
    return Number.isFinite(pct) ? Math.min(1, Math.max(0, pct / 100)) : fallback
  }
  return fallback
}

function parseObjectPosition(position?: string): [number, number] {
  if (!position) return [0.5, 0.5]
  const parts = position.trim().split(/\s+/)
  if (parts.length === 1) {
    const single = parts[0]!.toLowerCase()
    if (single === 'top' || single === 'bottom') return [0.5, parseAxisPosition(single, 0.5)]
    if (single === 'left' || single === 'right') return [parseAxisPosition(single, 0.5), 0.5]
    const val = parseAxisPosition(single, 0.5)
    return [val, 0.5]
  }
  return [parseAxisPosition(parts[0], 0.5), parseAxisPosition(parts[1], 0.5)]
}

function computeContainRect(box: Rect, natW: number, natH: number, objectPosition?: string): Rect {
  if (box.width <= 0 || box.height <= 0 || natW <= 0 || natH <= 0) return { ...box }
  const scale = Math.min(box.width / natW, box.height / natH)
  const width = natW * scale
  const height = natH * scale
  const [px, py] = parseObjectPosition(objectPosition)
  return {
    left: box.left + (box.width - width) * px,
    top: box.top + (box.height - height) * py,
    width,
    height,
  }
}

function computeUniformCoverKeyframes(
  cardRect: Rect,
  cardRadius: number,
  heroRect: Rect,
  coverPosition?: string,
  heroClipBottom = 0,
) {
  const tw = Math.max(1, heroRect.width)
  const th = Math.max(1, heroRect.height)
  const sCover = Math.max(cardRect.width / tw, cardRect.height / th)
  const [px, py] = parseObjectPosition(coverPosition)

  const excessX = Math.max(0, tw * sCover - cardRect.width)
  const excessY = Math.max(0, th * sCover - cardRect.height)

  const x0 = cardRect.left - excessX * px
  const y0 = cardRect.top - excessY * py
  const inL = (excessX * px) / sCover
  const inR = (excessX * (1 - px)) / sCover
  const inT = (excessY * py) / sCover
  const inB = (excessY * (1 - py)) / sCover
  const r0 = sCover > 0 ? cardRadius / sCover : cardRadius

  return {
    width: tw,
    height: th,
    cardTransform: `translate3d(${x0}px, ${y0}px, 0) scale(${sCover})`,
    cardClip: `inset(${inT}px ${inR}px ${inB}px ${inL}px round ${r0}px)`,
    heroTransform: `translate3d(${heroRect.left}px, ${heroRect.top}px, 0) scale(1)`,
    heroClip: `inset(0px 0px ${Math.max(0, heroClipBottom)}px 0px round 0px)`,
  }
}

function readTitleStyle(el: HTMLElement, rect: DOMRect): TitleStyleSnap {
  const cs = getComputedStyle(el)
  return {
    fontFamily: cs.fontFamily,
    fontSize: cs.fontSize,
    fontWeight: cs.fontWeight,
    lineHeight: cs.lineHeight,
    letterSpacing: cs.letterSpacing,
    color: cs.color,
    width: rect.width,
    height: rect.height,
  }
}

function cloneHeroTitleWithStyles(titleEl: HTMLElement): HTMLElement {
  const clone = titleEl.cloneNode(true) as HTMLElement
  clone.removeAttribute('id')
  const rect = titleEl.getBoundingClientRect()
  const cs = getComputedStyle(titleEl)
  clone.className = 'trip-transition-title-ghost'
  clone.style.width = `${rect.width}px`
  clone.style.fontFamily = cs.fontFamily
  clone.style.fontSize = cs.fontSize
  clone.style.fontWeight = cs.fontWeight
  clone.style.lineHeight = cs.lineHeight
  clone.style.letterSpacing = cs.letterSpacing
  clone.style.color = cs.color
  clone.style.wordBreak = cs.wordBreak

  const origEm = titleEl.querySelectorAll('em')
  const cloneEm = clone.querySelectorAll('em')
  origEm.forEach((em, idx) => {
    const target = cloneEm[idx]
    if (!target) return
    const emCs = getComputedStyle(em)
    target.style.fontStyle = emCs.fontStyle
    target.style.color = emCs.color
  })
  return clone
}

function createCardTitleGhost(text: string, style: TitleStyleSnap): HTMLElement {
  const el = document.createElement('div')
  el.className = 'trip-transition-title-ghost trip-transition-title-ghost--card'
  el.textContent = text
  el.style.width = `${style.width}px`
  el.style.fontFamily = style.fontFamily
  el.style.fontSize = style.fontSize
  el.style.fontWeight = style.fontWeight
  el.style.lineHeight = style.lineHeight
  el.style.letterSpacing = style.letterSpacing
  el.style.color = style.color
  return el
}

function rectFromDom(domRect: DOMRect): Rect {
  return {
    left: domRect.left,
    top: domRect.top,
    width: domRect.width,
    height: domRect.height,
  }
}

interface Bounds extends Rect {
  right: number
  bottom: number
}

function isRectVisible(rect: Bounds): boolean {
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.right > 0 &&
    rect.left < window.innerWidth &&
    rect.bottom > 0 &&
    rect.top < window.innerHeight
  )
}

function toBounds(rect: Rect): Bounds {
  return {
    ...rect,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
  }
}

function clearWatchdog() {
  if (watchdogId) {
    window.clearTimeout(watchdogId)
    watchdogId = 0
  }
}

function armWatchdog(token: number) {
  clearWatchdog()
  watchdogId = window.setTimeout(() => {
    if (pendingEnter?.token === token || pendingReturn?.token === token || activeLayer) {
      cleanupTransition()
    }
  }, WATCHDOG_MS)
}

export function cleanupTransition() {
  clearWatchdog()
  if (typeof document !== 'undefined') {
    delete document.documentElement.dataset.tripTransition
  }

  for (const el of activeHiddenTargets) {
    el.removeAttribute('data-trip-return-target')
  }
  activeHiddenTargets = []

  for (const anim of activeAnimations) {
    try { anim.cancel() } catch { /* noop */ }
  }
  activeAnimations = []

  if (typeof document !== 'undefined') {
    document.querySelectorAll('.trip-transition-layer').forEach(el => el.remove())
  }
  activeLayer = null
  pendingEnter = null
  pendingReturn = null
}

export function consumePendingRailRestore(): number | null {
  const value = pendingRailRestore
  pendingRailRestore = null
  return value
}

export function matchesActiveOrigin(slug: string): boolean {
  if (!activeOrigin) return false
  if (activeOrigin.slug === slug) return true
  const group = routeVariantGroup(slug)
  return group.some(item => item.slug === activeOrigin?.slug)
}

export function isReturningToHomeHistory(state: { idx?: number; back?: string } | null | undefined): boolean {
  if (!activeOrigin) return false
  if (state?.back && isHomePathname(state.back)) return true
  if (typeof state?.idx === 'number') {
    return state.idx === activeOrigin.historyIdx + 1
  }
  return false
}

/**
 * 首页卡片点击导航：预热详情 chunk / JSON / 首图后触发共享元素进入转场。
 */
export async function startHomeToTripTransition(params: {
  event: React.MouseEvent<HTMLElement>
  navigate: NavigateFunction
  to: string
  slug: string
  groupKey: string
  title: string
  cover?: Pick<ItineraryImage, 'src' | 'srcset' | 'width' | 'height' | 'position'>
  locale?: string
}) {
  const { event, navigate, to, slug, groupKey, title, cover, locale } = params
  const resolvedLocale = (locale ?? currentLocale.value) as AppLocale
  if (isModifiedClick(event)) return

  // 无封面或减弱动效：走常规即时跳转
  if (isReducedMotion() || !cover?.src) {
    activeOrigin = null
    return
  }

  const cardEl = event.currentTarget.closest<HTMLElement>('.trip-card')
  const faceEl = cardEl?.querySelector<HTMLElement>('.trip-card-face')
  const frameEl = cardEl?.querySelector<HTMLElement>('.trip-card-frame')
  const imgEl = cardEl?.querySelector<HTMLImageElement>('.trip-card-refine img')
  const titleEl = cardEl?.querySelector<HTMLElement>('.trip-card-title-text') ?? cardEl?.querySelector<HTMLElement>('h3')
  const railEl = cardEl?.closest<HTMLElement>('.trip-list')

  if (!cardEl || !faceEl || !frameEl || !titleEl) {
    activeOrigin = null
    return
  }

  event.preventDefault()

  // 快速连续点击另一张卡时覆盖旧预加载并中止旧转场
  cleanupTransition()
  const myForward = ++forwardSeq

  // 在等待异步预热前先冻结卡片“FIRST”视觉坐标
  const faceRect = rectFromDom(faceEl.getBoundingClientRect())
  const frameRect = rectFromDom(frameEl.getBoundingClientRect())
  const titleDomRect = titleEl.getBoundingClientRect()
  const titleRect = rectFromDom(titleDomRect)
  const radiusRaw = parseFloat(getComputedStyle(frameEl).borderTopLeftRadius)
  const cardRadius = Number.isFinite(radiusRaw) ? radiusRaw : 18
  const titleStyle = readTitleStyle(titleEl, titleDomRect)

  const origin: HomeOriginRecord = {
    slug,
    groupKey,
    category: homeCategoryStore.get(),
    scrollY: window.scrollY,
    railScrollLeft: railEl?.scrollLeft ?? 0,
    historyIdx: (window.history.state as { idx?: number } | null)?.idx ?? 0,
  }

  const readyPromise = Promise.all([
    tripViewLoader ? tripViewLoader().catch(() => null) : Promise.resolve(null),
    preloadTrip(slug, resolvedLocale),
    decodeImageSrc(cover.src),
  ]).then(([, detail]) => detail)

  let detail: TripDetail | null = getCachedTrip(slug, resolvedLocale)
  if (!detail) {
    detail = await Promise.race([
      readyPromise,
      new Promise<null>(resolve => window.setTimeout(() => resolve(null), PRELOAD_TIMEOUT_MS)),
    ])
  } else {
    // JSON 已缓存时也确保 TripView 模块与封面图解码就绪
    await Promise.race([
      readyPromise,
      new Promise<null>(resolve => window.setTimeout(() => resolve(null), PRELOAD_TIMEOUT_MS)),
    ])
  }

  if (myForward !== forwardSeq) return

  // 若目标路线数据未在预算内就绪或无首屏图，跳过动画直接正常跳转，避免闪烁或卡顿
  if (!detail || buildHeroSlides(detail).length === 0) {
    activeOrigin = origin
    navigate(to)
    return
  }

  const token = ++seq
  activeOrigin = origin
  pendingEnter = {
    token,
    started: false,
    slug,
    groupKey,
    cardFaceRect: faceRect,
    cardFrameRect: frameRect,
    cardRadius,
    coverSrc: imgEl?.currentSrc || cover.src,
    coverSrcset: cover.srcset,
    coverPosition: cover.position ?? 'center',
    natWidth: imgEl?.naturalWidth || cover.width,
    natHeight: imgEl?.naturalHeight || cover.height,
    cardTitleRect: titleRect,
    cardTitleText: title,
    cardTitleStyle: titleStyle,
  }

  document.documentElement.dataset.tripTransition = 'entering'
  armWatchdog(token)
  navigate(to)
}

/**
 * 详情页挂入时在首帧完成布局测量并播放进入转场。
 */
export function useTripEnterTransition(slug: string | undefined) {
  useIsomorphicLayoutEffect(() => {
    if (!slug || !pendingEnter || pendingEnter.slug !== slug) return

    const job = pendingEnter
    if (isReducedMotion()) {
      cleanupTransition()
      return
    }

    // 在读取目标矩形前确保页面已回到顶部（否则 hero 元素矩形仍含首页 scrollY 偏移）
    window.scrollTo({ top: 0, behavior: 'instant' })

    let cancelled = false
    const rafId = window.requestAnimationFrame(() => {
      if (cancelled || pendingEnter?.token !== job.token || job.started) return
      job.started = true

      const carousel = document.querySelector<HTMLElement>('.trip-hero .hero-carousel')
      const heroSlide = carousel?.querySelector<HTMLElement>('.hero-carousel__slide')
      const heroImg = heroSlide?.querySelector<HTMLImageElement>('.hero-carousel__img')
      const heroTitle = document.querySelector<HTMLElement>('#trip-title')
      const heroCard = document.querySelector<HTMLElement>('.trip-hero__card')

      if (!carousel || !heroImg || !heroTitle || !heroCard) {
        cleanupTransition()
        return
      }

      const heroBox = rectFromDom(heroImg.getBoundingClientRect())
      const natW = heroImg.naturalWidth || job.natWidth
      const natH = heroImg.naturalHeight || job.natHeight
      const targetImgRect = computeContainRect(heroBox, natW, natH, getComputedStyle(heroImg).objectPosition)
      const heroTitleRect = rectFromDom(heroTitle.getBoundingClientRect())

      if (targetImgRect.width <= 0 || targetImgRect.height <= 0 || heroTitleRect.width <= 0) {
        cleanupTransition()
        return
      }

      const layer = document.createElement('div')
      layer.className = 'trip-transition-layer'
      layer.setAttribute('aria-hidden', 'true')
      activeLayer = layer

      // 1) 轻淡出的卡片底板（徽标/价格迅速隐去，避免拖影）
      const cardShell = document.createElement('div')
      cardShell.className = 'trip-transition-card-shell'
      cardShell.style.left = `${job.cardFaceRect.left}px`
      cardShell.style.top = `${job.cardFaceRect.top}px`
      cardShell.style.width = `${job.cardFaceRect.width}px`
      cardShell.style.height = `${job.cardFaceRect.height}px`
      layer.appendChild(cardShell)

      // 2) 共享封面图（uniform scale + clipPath inset 从圆角裁切框平滑展开至详情首图）
      const frames = computeUniformCoverKeyframes(
        job.cardFrameRect,
        job.cardRadius,
        targetImgRect,
        job.coverPosition,
      )
      const imgWrap = document.createElement('div')
      imgWrap.className = 'trip-transition-image-wrap'
      imgWrap.style.width = `${frames.width}px`
      imgWrap.style.height = `${frames.height}px`

      const img = document.createElement('img')
      img.className = 'trip-transition-image'
      img.src = job.coverSrc
      if (job.coverSrcset) img.srcset = job.coverSrcset
      img.alt = ''
      img.style.objectPosition = job.coverPosition
      imgWrap.appendChild(img)
      layer.appendChild(imgWrap)

      // 3) 标题双层交叉过渡：白字短标题微放大淡出 + 墨色两行主标题从卡片起点缩放飞入
      const outgoingTitle = createCardTitleGhost(job.cardTitleText, job.cardTitleStyle)
      const incomingTitle = cloneHeroTitleWithStyles(heroTitle)
      layer.appendChild(outgoingTitle)
      layer.appendChild(incomingTitle)

      document.body.appendChild(layer)

      const easing = TRANSITION_EASE
      const anims: Animation[] = []

      anims.push(cardShell.animate(
        [
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(1.03)' },
        ],
        { duration: 170, easing: 'ease-out', fill: 'forwards' },
      ))

      // 在末尾 26% 柔和交叉淡出，让 .trip-hero__card 顶圆角自然压回图片底边
      anims.push(imgWrap.animate(
        [
          { transform: frames.cardTransform, clipPath: frames.cardClip, opacity: 1, offset: 0 },
          { transform: frames.heroTransform, clipPath: frames.heroClip, opacity: 1, offset: 0.74 },
          { transform: frames.heroTransform, clipPath: frames.heroClip, opacity: 0, offset: 1 },
        ],
        { duration: ENTER_MS, easing, fill: 'forwards' },
      ))

      // 真实首图在浮层淡出前提前就位
      anims.push(heroImg.animate(
        [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.56 },
          { opacity: 1, offset: 0.76 },
          { opacity: 1, offset: 1 },
        ],
        { duration: ENTER_MS, easing: 'linear', fill: 'forwards' },
      ))

      const cardFontPx = parseFloat(job.cardTitleStyle.fontSize) || 20
      const heroFontPx = parseFloat(getComputedStyle(heroTitle).fontSize) || 54
      const s0 = Math.min(0.72, Math.max(0.36, cardFontPx / heroFontPx))
      const outEndScale = Math.min(1.48, Math.max(1.16, (heroFontPx / cardFontPx) * 0.52))

      const outEndX = heroTitleRect.left
      const outEndY = heroTitleRect.top + Math.max(0, (heroTitleRect.height - job.cardTitleRect.height * outEndScale) * 0.32)
      anims.push(outgoingTitle.animate(
        [
          { transform: `translate3d(${job.cardTitleRect.left}px, ${job.cardTitleRect.top}px, 0) scale(1)`, opacity: 1, offset: 0 },
          { transform: `translate3d(${outEndX}px, ${outEndY}px, 0) scale(${outEndScale})`, opacity: 0, offset: 0.48 },
          { transform: `translate3d(${outEndX}px, ${outEndY}px, 0) scale(${outEndScale})`, opacity: 0, offset: 1 },
        ],
        { duration: ENTER_MS, easing, fill: 'forwards' },
      ))

      const inStartX = job.cardTitleRect.left
      const inStartY = job.cardTitleRect.top + (job.cardTitleRect.height - heroTitleRect.height * s0) * 0.5
      anims.push(incomingTitle.animate(
        [
          { transform: `translate3d(${inStartX}px, ${inStartY}px, 0) scale(${s0})`, opacity: 0, offset: 0 },
          { transform: `translate3d(${inStartX + (heroTitleRect.left - inStartX) * 0.25}px, ${inStartY + (heroTitleRect.top - inStartY) * 0.25}px, 0) scale(${s0 + (1 - s0) * 0.25})`, opacity: 0.1, offset: 0.16 },
          { transform: `translate3d(${heroTitleRect.left}px, ${heroTitleRect.top}px, 0) scale(1)`, opacity: 1, offset: 0.84 },
          { transform: `translate3d(${heroTitleRect.left}px, ${heroTitleRect.top}px, 0) scale(1)`, opacity: 1, offset: 1 },
        ],
        { duration: ENTER_MS, easing, fill: 'forwards' },
      ))

      // 周边元素协调淡入（注意不动 .trip-hero__card 自身的 top/transform，保持验证脚本 seam 测量不变）
      const heroBackdrops = carousel.querySelectorAll<HTMLElement>('.hero-carousel__backdrop, .hero-carousel__shade')
      heroBackdrops.forEach(el => {
        anims.push(el.animate(
          [{ opacity: 0, offset: 0 }, { opacity: el.classList.contains('hero-carousel__backdrop') ? 0.68 : 1, offset: 0.85 }, { opacity: el.classList.contains('hero-carousel__backdrop') ? 0.68 : 1, offset: 1 }],
          { duration: ENTER_MS, easing: 'ease-out', fill: 'forwards' },
        ))
      })

      const heroChrome = carousel.querySelectorAll<HTMLElement>('.hero-carousel__top, .hero-carousel__arrow, .hero-carousel__dots')
      heroChrome.forEach(el => {
        anims.push(el.animate(
          [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 1 }],
          { duration: ENTER_MS, easing: 'ease-out', fill: 'forwards' },
        ))
      })

      anims.push(heroCard.animate(
        [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.26 }, { opacity: 1, offset: 0.86 }, { opacity: 1, offset: 1 }],
        { duration: ENTER_MS, easing: 'ease-out', fill: 'forwards' },
      ))

      const heroSubCopy = document.querySelectorAll<HTMLElement>('.trip-hero__intro, .trip-hero__price, .trip-hero .hero-meta')
      heroSubCopy.forEach(el => {
        anims.push(el.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 14px, 0)', offset: 0 },
            { opacity: 0, transform: 'translate3d(0, 14px, 0)', offset: 0.34 },
            { opacity: 1, transform: 'translate3d(0, 0, 0)', offset: 1 },
          ],
          { duration: ENTER_MS, easing, fill: 'forwards' },
        ))
      })

      const lowerSections = document.querySelectorAll<HTMLElement>('.trip-hero__layer--coupon, .trip-hero ~ *')
      lowerSections.forEach(el => {
        anims.push(el.animate(
          [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.36 }, { opacity: 1, offset: 1 }],
          { duration: ENTER_MS, easing: 'ease-out', fill: 'forwards' },
        ))
      })

      armWatchdog(job.token)
      activeAnimations = anims
      Promise.allSettled(anims.map(a => a.finished)).then(() => {
        if (pendingEnter?.token === job.token) {
          cleanupTransition()
        }
      })
    })

    return () => {
      cancelled = true
      window.cancelAnimationFrame(rafId)
    }
  }, [slug])
}

/**
 * 捕获详情页首屏当前帧用于返回首页（由 BackButton 或 popstate 捕获阶段调用）。
 */
export function captureTripForReturn(slug?: string): boolean {
  if (typeof window === 'undefined' || isReducedMotion() || !activeOrigin) return false
  if (pendingReturn) return true
  if (slug && !matchesActiveOrigin(slug)) return false

  const carousel = document.querySelector<HTMLElement>('.trip-page .trip-hero .hero-carousel')
  const heroTitle = document.querySelector<HTMLElement>('.trip-page #trip-title')
  if (!carousel || !heroTitle) return false

  const activeIdx = Math.max(0, Number(carousel.dataset.index || '0'))
  const slides = carousel.querySelectorAll<HTMLElement>('.hero-carousel__slide')
  const slideEl = slides[activeIdx] ?? slides[0]
  const heroImg = slideEl?.querySelector<HTMLImageElement>('.hero-carousel__img')
  const backdropEl = slideEl?.querySelector<HTMLElement>('.hero-carousel__backdrop')
  const heroCard = document.querySelector<HTMLElement>('.trip-page .trip-hero__card')
  if (!heroImg) return false

  const carouselRect = rectFromDom(carousel.getBoundingClientRect())
  const heroBox = rectFromDom(heroImg.getBoundingClientRect())
  const natW = heroImg.naturalWidth || Number(heroImg.getAttribute('width')) || heroBox.width
  const natH = heroImg.naturalHeight || Number(heroImg.getAttribute('height')) || heroBox.height
  const heroImgRect = computeContainRect(heroBox, natW, natH, getComputedStyle(heroImg).objectPosition)
  const heroTitleRect = rectFromDom(heroTitle.getBoundingClientRect())

  // 若用户已下滑远离首屏，跳过飞回动画，避免从视口外飞入造成失控感
  const heroBounds = toBounds(heroImgRect)
  const titleBounds = toBounds(heroTitleRect)
  if (!isRectVisible(heroBounds) || titleBounds.bottom <= 0) {
    return false
  }

  const carouselBottom = carouselRect.top + carouselRect.height
  const heroCardTop = heroCard ? heroCard.getBoundingClientRect().top : carouselBottom
  const heroVisibleBottom = Math.min(carouselBottom, heroCardTop)
  const heroClipBottom = Math.max(0, heroImgRect.top + heroImgRect.height - heroVisibleBottom)

  const bgImage = backdropEl?.style.backgroundImage ?? ''
  const backdropMatch = bgImage.match(/url\(["']?(.*?)["']?\)/)

  cleanupTransition()
  const token = ++seq
  pendingRailRestore = activeOrigin.railScrollLeft
  pendingReturn = {
    token,
    started: false,
    origin: activeOrigin,
    heroImgRect,
    heroClipBottom,
    carouselRect,
    backdropSrc: backdropMatch?.[1] || heroImg.currentSrc || heroImg.src,
    backdropPosition: backdropEl?.style.backgroundPosition || 'center',
    natWidth: natW,
    natHeight: natH,
    coverSrc: heroImg.currentSrc || heroImg.src,
    coverSrcset: heroImg.getAttribute('srcset') ?? undefined,
    coverPosition: getComputedStyle(heroImg).objectPosition || 'center',
    heroTitleRect,
    heroTitleFontSize: parseFloat(getComputedStyle(heroTitle).fontSize) || 54,
    heroTitleClone: cloneHeroTitleWithStyles(heroTitle),
  }

  homeCategoryStore.set(activeOrigin.category)
  document.documentElement.dataset.tripTransition = 'returning'
  armWatchdog(token)
  return true
}

let popStateInstalled = false

/**
 * 监听浏览器原生后退（必须在 BrowserRouter 挂载前注册，确保 AT_TARGET 阶段先于 React Router 读取当前详情页 DOM）。
 */
export function installPopStateReturnCapture() {
  if (typeof window === 'undefined' || popStateInstalled) return () => {}
  popStateInstalled = true
  const onPopStateCapture = () => {
    if (!isHomePathname(window.location.pathname)) return
    if (!document.querySelector('.trip-page .trip-hero')) return
    captureTripForReturn()
  }
  window.addEventListener('popstate', onPopStateCapture, { capture: true })
  return () => {
    popStateInstalled = false
    window.removeEventListener('popstate', onPopStateCapture, { capture: true })
  }
}

/**
 * 首页挂载时执行返回退场：先即时恢复滚动位置与货架横滑位置，再把首屏图与标题收回目标卡片。
 */
export function useHomeReturnTransition() {
  useEffect(() => {
    activeOrigin = null
  }, [])

  useIsomorphicLayoutEffect(() => {
    const job = pendingReturn
    if (!job) return

    if (isReducedMotion()) {
      cleanupTransition()
      return
    }

    window.scrollTo({ top: job.origin.scrollY, behavior: 'instant' })
    const rail = document.querySelector<HTMLElement>('#route-list .trip-list')
    if (rail) rail.scrollLeft = job.origin.railScrollLeft

    // 强制让卡片立即可见，避免 .reveal 拦截目标测量
    document.querySelectorAll<HTMLElement>('#route-list .trip-card.reveal').forEach(el => {
      el.classList.add('in')
    })

    let cancelled = false
    const rafId = window.requestAnimationFrame(() => {
      if (cancelled || pendingReturn?.token !== job.token || job.started) return
      job.started = true

      const cardEl =
        document.querySelector<HTMLElement>(`.trip-card[data-trip-slug="${job.origin.slug}"]`) ??
        document.querySelector<HTMLElement>(`.trip-card[data-trip-group="${job.origin.groupKey}"]`)
      const frameEl = cardEl?.querySelector<HTMLElement>('.trip-card-frame')
      const refineEl = cardEl?.querySelector<HTMLElement>('.trip-card-refine')
      const headerEl = cardEl?.querySelector<HTMLElement>('.trip-card-header')
      const badgesEl = cardEl?.querySelector<HTMLElement>('.trip-card-media-badges')
      const titleEl = cardEl?.querySelector<HTMLElement>('.trip-card-title-text') ?? cardEl?.querySelector<HTMLElement>('h3')

      if (!cardEl || !frameEl || !titleEl) {
        cleanupTransition()
        return
      }

      const cardFrameRect = rectFromDom(frameEl.getBoundingClientRect())
      const cardTitleDomRect = titleEl.getBoundingClientRect()
      const cardTitleRect = rectFromDom(cardTitleDomRect)

      if (!isRectVisible(toBounds(cardFrameRect))) {
        cleanupTransition()
        return
      }

      cardEl.setAttribute('data-trip-return-target', 'true')
      activeHiddenTargets = [cardEl]

      const radiusRaw = parseFloat(getComputedStyle(frameEl).borderTopLeftRadius)
      const cardRadius = Number.isFinite(radiusRaw) ? radiusRaw : 18
      const cardTitleStyle = readTitleStyle(titleEl, cardTitleDomRect)

      const layer = document.createElement('div')
      layer.className = 'trip-transition-layer'
      layer.setAttribute('aria-hidden', 'true')
      activeLayer = layer

      // 1) 柔和淡出的详情页模糊衬底
      const backdrop = document.createElement('div')
      backdrop.className = 'trip-transition-backdrop'
      backdrop.style.left = `${job.carouselRect.left}px`
      backdrop.style.top = `${job.carouselRect.top}px`
      backdrop.style.width = `${job.carouselRect.width}px`
      backdrop.style.height = `${job.carouselRect.height}px`

      const backdropFill = document.createElement('div')
      backdropFill.className = 'trip-transition-backdrop-fill'
      backdropFill.style.backgroundImage = `url("${job.backdropSrc}")`
      backdropFill.style.backgroundPosition = job.backdropPosition
      backdrop.appendChild(backdropFill)
      layer.appendChild(backdrop)

      // 2) 收拢回卡片的封面图
      const frames = computeUniformCoverKeyframes(
        cardFrameRect,
        cardRadius,
        job.heroImgRect,
        job.coverPosition,
        job.heroClipBottom,
      )
      const imgWrap = document.createElement('div')
      imgWrap.className = 'trip-transition-image-wrap'
      imgWrap.style.width = `${frames.width}px`
      imgWrap.style.height = `${frames.height}px`

      const img = document.createElement('img')
      img.className = 'trip-transition-image'
      img.src = job.coverSrc
      if (job.coverSrcset) img.srcset = job.coverSrcset
      img.alt = ''
      img.style.objectPosition = job.coverPosition
      imgWrap.appendChild(img)
      layer.appendChild(imgWrap)

      // 3) 反向交叉标题：大号详情标题缩放淡出 + 卡片白字标题回落显现
      const outgoingHeroTitle = job.heroTitleClone
      if (outgoingHeroTitle) layer.appendChild(outgoingHeroTitle)

      const incomingCardTitle = createCardTitleGhost(titleEl.textContent ?? '', cardTitleStyle)
      layer.appendChild(incomingCardTitle)

      document.body.appendChild(layer)

      const easing = TRANSITION_EASE
      const anims: Animation[] = []

      anims.push(backdrop.animate(
        [{ opacity: 1, offset: 0 }, { opacity: 0, offset: 0.52 }, { opacity: 0, offset: 1 }],
        { duration: RETURN_MS, easing: 'ease-out', fill: 'forwards' },
      ))

      anims.push(imgWrap.animate(
        [
          { transform: frames.heroTransform, clipPath: frames.heroClip, opacity: 1, offset: 0 },
          { transform: frames.cardTransform, clipPath: frames.cardClip, opacity: 1, offset: 0.78 },
          { transform: frames.cardTransform, clipPath: frames.cardClip, opacity: 0, offset: 1 },
        ],
        { duration: RETURN_MS, easing, fill: 'forwards' },
      ))

      if (refineEl) {
        anims.push(refineEl.animate(
          [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1, offset: 0.94 }, { opacity: 1, offset: 1 }],
          { duration: RETURN_MS, easing: 'linear', fill: 'forwards' },
        ))
      }

      if (headerEl) {
        anims.push(headerEl.animate(
          [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.56 }, { opacity: 1, offset: 0.96 }, { opacity: 1, offset: 1 }],
          { duration: RETURN_MS, easing: 'ease-out', fill: 'forwards' },
        ))
      }

      if (badgesEl) {
        anims.push(badgesEl.animate(
          [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.56 }, { opacity: 1, offset: 1 }],
          { duration: RETURN_MS, easing: 'ease-out', fill: 'forwards' },
        ))
      }

      const cardFontPx = parseFloat(cardTitleStyle.fontSize) || 20
      const heroFontPx = job.heroTitleFontSize
      const s0 = Math.min(0.72, Math.max(0.36, cardFontPx / heroFontPx))
      const outEndX = cardTitleRect.left
      const outEndY = cardTitleRect.top + (cardTitleRect.height - job.heroTitleRect.height * s0) * 0.5

      if (outgoingHeroTitle) {
        anims.push(outgoingHeroTitle.animate(
          [
            { transform: `translate3d(${job.heroTitleRect.left}px, ${job.heroTitleRect.top}px, 0) scale(1)`, opacity: 1, offset: 0 },
            { transform: `translate3d(${outEndX}px, ${outEndY}px, 0) scale(${s0})`, opacity: 0, offset: 0.5 },
            { transform: `translate3d(${outEndX}px, ${outEndY}px, 0) scale(${s0})`, opacity: 0, offset: 1 },
          ],
          { duration: RETURN_MS, easing, fill: 'forwards' },
        ))
      }

      const inStartScale = Math.min(1.48, Math.max(1.16, (heroFontPx / cardFontPx) * 0.52))
      const inStartX = job.heroTitleRect.left
      const inStartY = job.heroTitleRect.top + Math.max(0, (job.heroTitleRect.height - cardTitleRect.height * inStartScale) * 0.32)
      anims.push(incomingCardTitle.animate(
        [
          { transform: `translate3d(${inStartX}px, ${inStartY}px, 0) scale(${inStartScale})`, opacity: 0, offset: 0 },
          { transform: `translate3d(${inStartX}px, ${inStartY}px, 0) scale(${inStartScale})`, opacity: 0, offset: 0.16 },
          { transform: `translate3d(${cardTitleRect.left}px, ${cardTitleRect.top}px, 0) scale(1)`, opacity: 1, offset: 0.7 },
          { transform: `translate3d(${cardTitleRect.left}px, ${cardTitleRect.top}px, 0) scale(1)`, opacity: 0, offset: 0.94 },
          { transform: `translate3d(${cardTitleRect.left}px, ${cardTitleRect.top}px, 0) scale(1)`, opacity: 0, offset: 1 },
        ],
        { duration: RETURN_MS, easing, fill: 'forwards' },
      ))

      armWatchdog(job.token)
      activeAnimations = anims
      Promise.allSettled(anims.map(a => a.finished)).then(() => {
        if (pendingReturn?.token === job.token) {
          cleanupTransition()
        }
      })
    })

    return () => {
      cancelled = true
      window.cancelAnimationFrame(rafId)
    }
  }, [])
}
