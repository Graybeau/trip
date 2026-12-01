import { useEffect } from 'react'

/**
 * 全站卡片的 Apple 式「连续曲率」超椭圆圆角（Squircle / G2 Curvature Continuity）。
 *
 * 原生方案是 CSS `corner-shape: squircle`（计算值 superellipse(2)，Chrome 139+，见 tokens.css 的全局 @supports 规则）。
 * 注意 CSS superellipse() 的数字参数越大越方、会渲染成近直角，故统一用 squircle 关键字；
 * 这里的兜底路径生成与 squircle 同轮廓的超椭圆，二者视觉一致。
 * iOS Safari / macOS Safari / 微信内置浏览器等 WebKit 内核目前尚未支持 corner-shape，只有普通圆弧；
 * 在这些浏览器上，通过本 composable 计算 n=4 的超椭圆 SVG 路径，动态生成 `-webkit-clip-path: path(...)` 兜底。
 *
 * 关键特性：
 * 1. 连续曲率：从直边平滑过渡到角落（κ=0 → κ_peak → κ=0），消除普通圆弧在切点处的曲率断突。
 * 2. 媒体与内容裁切：对于含有封面图、背景或溢出隐藏的卡片，将 clip-path 赋给元素本体（.sq-clip-self），
 *    确保卡片内部的图片/遮罩完全贴合连续曲率，不会溢出露出普通圆角。
 * 3. 阴影共存：对于带有外部柔光阴影（box-shadow）的面板，在内部构造 .sq-bg 与 .sq-shadow 双层，
 *    背景层承接超椭圆裁切，阴影层由外层高斯模糊自然羽化，既有连续曲率又保留景深投影。
 * 4. 异形/单向圆角支持：支持上下左右独立圆角半径（如顶部圆角、底部直角的卡片）。
 * 5. 响应式自适应：ResizeObserver + 窗口 resize 监听实时按 PC / H5 断点重测半径与重绘 path。
 * 6. 弹窗与动态 DOM：MutationObserver 监听 childList 及 open / class 属性变化，弹窗打开时自适应补绑。
 *
 * 支持原生 corner-shape 时完全不介入，保留原生硬件加速渲染与 CSS 断言口径。
 */

// 与 CSS `corner-shape: squircle`（计算值 superellipse(2)）同轮廓的超椭圆幂次。
// 幂次调大会让兜底路径比原生路径明显更方，两条渲染路径就对不上了。
const EXPONENT = 4
const SAMPLES = 16

/**
 * 生成带连续曲率（Apple 式超椭圆，匹配 CSS squircle）圆角矩形的 SVG path 数据。
 * 支持四个角落具有不同圆角半径（如顶部圆角、底部直角）。
 */
export function superellipsePath(
  w: number,
  h: number,
  rtl: number,
  rtr: number,
  rbr: number,
  rbl: number
): string {
  const maxAllowed = Math.min(w / 2, h / 2)
  rtl = Math.min(Math.max(0, rtl), maxAllowed)
  rtr = Math.min(Math.max(0, rtr), maxAllowed)
  rbr = Math.min(Math.max(0, rbr), maxAllowed)
  rbl = Math.min(Math.max(0, rbl), maxAllowed)

  const k = 2 / EXPONENT
  const p = (v: number) => Math.pow(Math.max(0, v), k)
  const pts: string[] = []

  // 1. 起点：左上角圆角终点，向右绘制顶边
  pts.push(`M ${rtl.toFixed(2)},0`)
  pts.push(`L ${(w - rtr).toFixed(2)},0`)

  // 2. 右上角圆角 (从 PI/2 到 0)
  if (rtr > 0.5) {
    const cx = w - rtr
    const cy = rtr
    const half = Math.PI / 2
    for (let i = 1; i <= SAMPLES; i++) {
      const th = half * (1 - i / SAMPLES)
      const x = cx + rtr * p(Math.cos(th))
      const y = cy - rtr * p(Math.sin(th))
      pts.push(`L ${x.toFixed(2)},${y.toFixed(2)}`)
    }
  } else {
    pts.push(`L ${w.toFixed(2)},0`)
  }

  // 3. 右侧边：向下拉到右下角圆角起点
  pts.push(`L ${w.toFixed(2)},${(h - rbr).toFixed(2)}`)

  // 4. 右下角圆角 (从 0 到 PI/2)
  if (rbr > 0.5) {
    const cx = w - rbr
    const cy = h - rbr
    const half = Math.PI / 2
    for (let i = 1; i <= SAMPLES; i++) {
      const th = half * (i / SAMPLES)
      const x = cx + rbr * p(Math.cos(th))
      const y = cy + rbr * p(Math.sin(th))
      pts.push(`L ${x.toFixed(2)},${y.toFixed(2)}`)
    }
  } else {
    pts.push(`L ${w.toFixed(2)},${h.toFixed(2)}`)
  }

  // 5. 底边：向左拉到左下角圆角起点
  pts.push(`L ${rbl.toFixed(2)},${h.toFixed(2)}`)

  // 6. 左下角圆角 (从 PI/2 到 0)
  if (rbl > 0.5) {
    const cx = rbl
    const cy = h - rbl
    const half = Math.PI / 2
    for (let i = 1; i <= SAMPLES; i++) {
      const th = half * (1 - i / SAMPLES)
      const x = cx - rbl * p(Math.cos(th))
      const y = cy + rbl * p(Math.sin(th))
      pts.push(`L ${x.toFixed(2)},${y.toFixed(2)}`)
    }
  } else {
    pts.push(`L 0,${h.toFixed(2)}`)
  }

  // 7. 左侧边：向上拉到左上角圆角起点
  pts.push(`L 0,${rtl.toFixed(2)}`)

  // 8. 左上角圆角 (从 0 到 PI/2)
  if (rtl > 0.5) {
    const cx = rtl
    const cy = rtl
    const half = Math.PI / 2
    for (let i = 1; i <= SAMPLES; i++) {
      const th = half * (i / SAMPLES)
      const x = cx - rtl * p(Math.cos(th))
      const y = cy - rtl * p(Math.sin(th))
      pts.push(`L ${x.toFixed(2)},${y.toFixed(2)}`)
    }
  } else {
    pts.push(`L 0,0`)
  }

  pts.push('Z')
  return pts.join(' ')
}

/** 调试开关：?forceSquircle=1 可在支持原生属性的浏览器里强制走兜底路径，便于回归验证。 */
const forcedFallback =
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('forceSquircle')

const supportsNative =
  !forcedFallback &&
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('corner-shape', 'squircle')

/** 全站需要连续曲率的块状卡片/面板/弹窗（pill、圆形图标、吸顶导航不在其列）。 */
export const CARD_SELECTORS = [
  // 首页卡片与浮层
  '.home-page .trip-card-plate',
  '.home-page .trip-card-face',
  '.home-page .trip-card-frame',
  '.home-page .hero-route-card',
  '.home-page .trip-empty',
  '.home-page .winter-empty',
  '.home-page .explore-dialog',
  '.home-page .about-dialog',
  // 详情页独立卡片、面板与弹层；首屏信息层自行管理圆角和 z-index。
  '.trip-page .itinerary-card',
  '.trip-page .cost-panel',
  '.trip-page .refund-card',
  '.trip-page .trip-faq',
  '.trip-page .tip',
  '.trip-page .promo-card',
  '.trip-page .poster-panel',
  '.trip-page .poster-stage',
  '.trip-page .gallery-panel',
  '.trip-page .gallery-stage',
  '.trip-page .group-dialog-content',
  '.trip-page .highlight-gallery',
  '.trip-page .qr-dialog',
  '.trip-page .route-variant__item',
  '.trip-page .variant-menu',
  '.trip-page .car',
  '.trip-page .itinerary-highlight',
  '.trip-page .highlight-visual',
  '.trip-page .highlight-stats',
  '.trip-page .story-figure',
  '.trip-page .day-badge',
].join(',')

interface Snapshot {
  radiusTopLeft: number
  radiusTopRight: number
  radiusBottomRight: number
  radiusBottomLeft: number
  radius: number
  bg: string
  bgImage: string
  border: string
  blur: string
  shadow: string
  position: string
  hasShadowLayer: boolean
  isMediaOrOverflow: boolean
}

const snapshots = new WeakMap<HTMLElement, Snapshot>()
const clipKeys = new WeakMap<HTMLElement, string>()
const targets = new Set<HTMLElement>()
let resizeObserver: ResizeObserver | null = null
let mutationObserver: MutationObserver | null = null
let frame = 0
let started = false

function readSnapshot(cs: CSSStyleDeclaration, el: HTMLElement): Snapshot | null {
  const rtl = parseFloat(cs.borderTopLeftRadius) || 0
  const rtr = parseFloat(cs.borderTopRightRadius) || 0
  const rbr = parseFloat(cs.borderBottomRightRadius) || 0
  const rbl = parseFloat(cs.borderBottomLeftRadius) || 0
  const maxRadius = Math.max(rtl, rtr, rbr, rbl)
  if (!Number.isFinite(maxRadius) || maxRadius <= 0) return null

  const shadow = cs.boxShadow
  const overflowHidden = /hidden|clip|scroll|auto/.test(cs.overflow)
  const hasImg = el.querySelector('img, picture, video') !== null || el.tagName === 'IMG'
  const hasShadowLayer = shadow !== 'none' && !overflowHidden

  return {
    radiusTopLeft: rtl,
    radiusTopRight: rtr,
    radiusBottomRight: rbr,
    radiusBottomLeft: rbl,
    radius: maxRadius,
    bg: cs.backgroundColor,
    bgImage: cs.backgroundImage,
    border: `${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor}`,
    blur:
      cs.backdropFilter ||
      (cs as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter ||
      'none',
    shadow,
    position: cs.position,
    hasShadowLayer,
    isMediaOrOverflow: overflowHidden || hasImg,
  }
}

function decorate(el: HTMLElement, snap: Snapshot): void {
  if (el.classList.contains('sq-fallback')) return
  const bg = document.createElement('span')
  bg.className = 'sq-bg'
  bg.setAttribute('aria-hidden', 'true')
  el.prepend(bg)

  if (snap.hasShadowLayer) {
    const shadow = document.createElement('span')
    shadow.className = 'sq-shadow'
    shadow.setAttribute('aria-hidden', 'true')
    el.prepend(shadow)
  }

  el.style.setProperty('--sq-radius', `${snap.radius}px`)
  el.style.setProperty('--sq-bg', snap.bg)
  el.style.setProperty('--sq-bg-image', snap.bgImage)
  el.style.setProperty('--sq-border', snap.border)
  el.style.setProperty('--sq-blur', snap.blur)
  el.style.setProperty('--sq-shadow', snap.shadow)

  // 背景/描边/阴影移交给 sq-bg 层，卡片本体负责内容布局。
  // 不能无条件改成 relative：.trip-card-face 等元素是 absolute + inset:0，
  // 若改成 relative 会塌成 0 高。只有 static 元素才需补定位来承载负 z-index 子层。
  if (snap.position === 'static') el.style.position = 'relative'
  el.style.zIndex = '0'

  if (snap.hasShadowLayer) {
    el.style.background = 'transparent'
    el.style.border = '0'
    el.style.boxShadow = 'none'
    el.style.backdropFilter = 'none'
    ;(el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter = 'none'
  } else {
    // 媒体卡片 / 满铺图片卡片 / 无外部阴影卡片：本体直接裁切超椭圆，确保图片完全获得 Apple 式平滑角
    el.classList.add('sq-clip-self')
  }

  el.classList.add('sq-fallback')
}

function apply(): void {
  if (supportsNative) return
  targets.forEach((el) => {
    const w = el.offsetWidth
    const h = el.offsetHeight
    if (!w || !h) return
    const cs = getComputedStyle(el)
    let snap = snapshots.get(el)
    if (!snap) {
      const read = readSnapshot(cs, el)
      if (!read) return
      snap = read
      snapshots.set(el, snap)
      decorate(el, snap)
    }

    // 圆角半径在 PC / H5 断点可能不同，需按实际样式重测。
    // 每次测量重读各角半径，确保响应式切换时 path 即时更新。
    // 注意不能用 `|| snap.radiusXxx` 兜底：响应式把某角半径改成 0 时 parseFloat 返回 0，
    // 会被 `||` 当成假值而退回旧快照，导致方角/异形角卡在旧半径上不更新。
    const readRadius = (raw: string, fallback: number) => {
      const value = parseFloat(raw)
      return Number.isFinite(value) ? value : fallback
    }
    const rtl = readRadius(cs.borderTopLeftRadius, snap.radiusTopLeft)
    const rtr = readRadius(cs.borderTopRightRadius, snap.radiusTopRight)
    const rbr = readRadius(cs.borderBottomRightRadius, snap.radiusBottomRight)
    const rbl = readRadius(cs.borderBottomLeftRadius, snap.radiusBottomLeft)
    const maxR = Math.max(rtl, rtr, rbr, rbl)

    if (Math.abs(maxR - snap.radius) > 0.1) {
      snap.radius = maxR
      snap.radiusTopLeft = rtl
      snap.radiusTopRight = rtr
      snap.radiusBottomRight = rbr
      snap.radiusBottomLeft = rbl
      el.style.setProperty('--sq-radius', `${maxR}px`)
    }

    const key = `${w}x${h}:${rtl},${rtr},${rbr},${rbl}`
    if (clipKeys.get(el) === key) return
    clipKeys.set(el, key)

    const pathData = superellipsePath(w, h, rtl, rtr, rbr, rbl)
    const clipVal = `path("${pathData}")`
    el.style.setProperty('--sq-clip', clipVal)
    if (el.classList.contains('sq-clip-self')) {
      el.style.clipPath = clipVal
      ;(el.style as CSSStyleDeclaration & { webkitClipPath?: string }).webkitClipPath = clipVal
    }
  })
}

function schedule(): void {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(apply)
}

function bind(): void {
  document.querySelectorAll<HTMLElement>(CARD_SELECTORS).forEach((el) => {
    if (targets.has(el)) return
    targets.add(el)
    resizeObserver?.observe(el)
  })
  targets.forEach((el) => {
    if (!el.isConnected) {
      resizeObserver?.unobserve(el)
      snapshots.delete(el)
      clipKeys.delete(el)
      targets.delete(el)
    }
  })
  schedule()
}

function scheduleBind(): void {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(bind)
}

/** 全局启动一次；路由切换或弹窗打开时由 MutationObserver 自动补绑。 */
export function startContinuousCorners(): void {
  if (started || supportsNative || typeof document === 'undefined' || !document.body) return
  started = true
  resizeObserver = new ResizeObserver(schedule)
  window.addEventListener('resize', schedule, { passive: true })
  mutationObserver = new MutationObserver(scheduleBind)
  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['open', 'class'],
  })
  bind()
}

/** 兼容旧调用：产品卡组件 refresh 变化时重新测量。 */
export function useSquircleClip(refresh?: unknown): void {
  useEffect(() => {
    startContinuousCorners()
    scheduleBind()
  }, [refresh])
}
