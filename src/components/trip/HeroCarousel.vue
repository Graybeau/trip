<script lang="ts">
/** 本次访问（页面生命周期）内用户手动切换过一次，就不再自动播放；切路线 / 语言导致组件重挂也保持 */
let interactedThisVisit = false
</script>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { HeroSlide } from '@/data/heroSlides'
import { t } from '@/i18n'

/**
 * 详情页首屏全宽轮播。
 * - 只负责图片、圆点、箭头和左上角返回条的叠放容器（slot #top）；信息卡由 TripHero 渲染并用负 margin 压住底边，
 *   压住的高度通过 CSS 变量 --hero-card-overlap 告诉本组件（PC 24 / ≤640 16），圆点与箭头据此避开卡片。
 * - 容器用固定宽高比、按当前图方向自适应：横图 16:9、竖图 3:4；图片 object-fit: cover 填满裁切，
 *   比例取数据里的 width/height（不依赖图片加载），所以加载前后不跳动；切图时高度随目标图变化。
 * - 切换：只有「当前 + 目标」两张参与横向平移，其余隐藏，所以首尾循环不会倒着扫过全部图片。
 */
const props = defineProps<{
  slides: HeroSlide[]
  /** 整个轮播的可访问名称，如「藏东秘境 图片轮播」 */
  label: string
}>()

const AUTOPLAY_MS = 5000
const SLIDE_MS = 480
const SWIPE_DISTANCE = 48
/** 快速轻扫：末段速度 ≥ 0.45 px/ms 且位移 ≥ 12px */
const FLICK_VELOCITY = 0.45
const FLICK_MIN = 12
/** 先移动 8px 再判定横 / 竖方向，竖向交给浏览器滚动 */
const AXIS_LOCK = 8

const root = ref<HTMLElement | null>(null)
const index = ref(0)
const count = computed(() => props.slides.length)
const multiple = computed(() => count.value > 1)

/**
 * 容器与图片形态固定：统一 3:4 画布（按视口高度定尺寸，见 CSS），图片 object-fit: contain 居中——
 * 竖图正好填满，横图上下留白，切换不跳动。方向仅作 data 标注（回归断言可读），不驱动样式。
 */
const currentSlide = computed(() => props.slides[index.value] ?? props.slides[0])
const orientation = computed(() => {
  const slide = currentSlide.value
  return slide && slide.height > 0 && slide.width / slide.height >= 1.3 ? 'landscape' : 'portrait'
})

/** 参与渲染的幻灯片 → 偏移（单位：一屏宽）。不在表里的隐藏 */
const layout = ref<Record<number, number>>({ 0: 0 })
const animating = ref(false)
const dragX = ref(0)
const dragging = ref(false)

const interacted = ref(interactedThisVisit)
const hovering = ref(false)
const focusWithin = ref(false)
const pageVisible = ref(true)
const inView = ref(true)
const reducedMotion = ref(false)

const autoplayEnabled = computed(() => multiple.value && !reducedMotion.value && !interacted.value)
const autoplayRunning = computed(() =>
  autoplayEnabled.value && !hovering.value && !focusWithin.value && pageVisible.value && inView.value && !dragging.value,
)

const wrapIndex = (value: number) => ((value % count.value) + count.value) % count.value
const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))

let token = 0
let settleTimer = 0

function settle(target: number) {
  window.clearTimeout(settleTimer)
  animating.value = false
  dragX.value = 0
  layout.value = { [target]: 0 }
}

/** dir: 1 = 目标从右侧进入（下一张），-1 = 从左侧进入（上一张） */
async function goTo(rawTarget: number, dir: 1 | -1) {
  if (!multiple.value) return
  const target = wrapIndex(rawTarget)
  const from = index.value
  const job = ++token
  window.clearTimeout(settleTimer)
  if (target === from) return snapBack()
  if (reducedMotion.value) {
    index.value = target
    settle(target)
    return
  }
  // 先把目标摆到进入侧（无过渡），拖动中则保持跟手位置，再统一开过渡平移到位
  animating.value = false
  layout.value = { [from]: 0, [target]: dir }
  await nextFrame()
  await nextFrame()
  if (job !== token) return
  animating.value = true
  dragX.value = 0
  layout.value = { [from]: -dir, [target]: 0 }
  index.value = target
  settleTimer = window.setTimeout(() => { if (job === token) settle(target) }, SLIDE_MS + 40)
}

function snapBack() {
  const job = ++token
  const current = index.value
  if (reducedMotion.value || dragX.value === 0) return settle(current)
  animating.value = true
  dragX.value = 0
  settleTimer = window.setTimeout(() => { if (job === token) settle(current) }, SLIDE_MS + 40)
}

function markInteracted() {
  interacted.value = true
  interactedThisVisit = true
}

function next(manual = true) {
  if (manual) markInteracted()
  void goTo(index.value + 1, 1)
}
function prev() {
  markInteracted()
  void goTo(index.value - 1, -1)
}
function goToDot(target: number) {
  markInteracted()
  if (target === index.value) return
  void goTo(target, target > index.value ? 1 : -1)
}

function onKeydown(event: KeyboardEvent) {
  if (!multiple.value || event.altKey || event.ctrlKey || event.metaKey) return
  if (event.key === 'ArrowRight') { event.preventDefault(); next() }
  else if (event.key === 'ArrowLeft') { event.preventDefault(); prev() }
}

/* ---------- 指针拖动 ---------- */
interface PointerTrack { id: number; x: number; y: number; axis: 'x' | 'y' | null; lastX: number; lastT: number; prevX: number; prevT: number }
let pointer: PointerTrack | null = null
let suppressClick = false
let suppressClickTimer = 0

/**
 * 拖拽后抑制紧随其后的 click（防止拖拽末尾误触子元素）。
 * 关键：click 并非总会到来——触摸轻扫、pointercancel、位移过大被判为拖拽时，浏览器不会派发 click。
 * 若只靠 onClickCapture 清除，标志会残留并吞掉用户下一次真实点击。故用宏任务定时器兜底解除：
 * click 若如期在该任务内派发会先被消费并清定时器；没来则由定时器自动复位。
 */
function armClickSuppression() {
  suppressClick = true
  window.clearTimeout(suppressClickTimer)
  suppressClickTimer = window.setTimeout(() => { suppressClick = false }, 0)
}

function onPointerDown(event: PointerEvent) {
  if (!multiple.value || !event.isPrimary || event.button !== 0) return
  if ((event.target as Element | null)?.closest('button, a')) return
  const now = performance.now()
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: null, lastX: event.clientX, lastT: now, prevX: event.clientX, prevT: now }
}

function onPointerMove(event: PointerEvent) {
  if (!pointer || event.pointerId !== pointer.id) return
  const dx = event.clientX - pointer.x
  const dy = event.clientY - pointer.y
  if (!pointer.axis) {
    if (Math.abs(dx) < AXIS_LOCK && Math.abs(dy) < AXIS_LOCK) return
    pointer.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    if (pointer.axis === 'y') { pointer = null; return }
    root.value?.setPointerCapture?.(event.pointerId)
    token++
    window.clearTimeout(settleTimer)
    animating.value = false
    dragging.value = true
    markInteracted()
  }
  event.preventDefault()
  const now = performance.now()
  pointer.prevX = pointer.lastX
  pointer.prevT = pointer.lastT
  pointer.lastX = event.clientX
  pointer.lastT = now
  const dir = dx < 0 ? 1 : -1
  layout.value = { [index.value]: 0, [wrapIndex(index.value + dir)]: dir }
  dragX.value = dx
}

function onPointerEnd(event: PointerEvent) {
  if (!pointer || event.pointerId !== pointer.id) return
  const track = pointer
  pointer = null
  if (!dragging.value) return
  dragging.value = false
  armClickSuppression()
  root.value?.releasePointerCapture?.(event.pointerId)
  const dx = event.clientX - track.x
  const dt = Math.max(1, performance.now() - track.prevT)
  const velocity = (event.clientX - track.prevX) / dt
  const flick = Math.abs(velocity) >= FLICK_VELOCITY && Math.abs(dx) >= FLICK_MIN && Math.sign(velocity) === Math.sign(dx)
  if (event.type !== 'pointercancel' && (Math.abs(dx) > SWIPE_DISTANCE || flick)) {
    const dir = dx < 0 ? 1 : -1
    void goTo(index.value + dir, dir)
  } else {
    snapBack()
  }
}

function onClickCapture(event: MouseEvent) {
  if (!suppressClick) return
  suppressClick = false
  window.clearTimeout(suppressClickTimer)
  event.preventDefault()
  event.stopPropagation()
}

/* ---------- 暂停条件 ---------- */
function onPointerEnter(event: PointerEvent) { if (event.pointerType === 'mouse') hovering.value = true }
function onPointerLeave(event: PointerEvent) { if (event.pointerType === 'mouse') hovering.value = false }
function onFocusIn() { focusWithin.value = true }
function onFocusOut(event: FocusEvent) {
  const nextTarget = event.relatedTarget as Node | null
  if (!nextTarget || !root.value?.contains(nextTarget)) focusWithin.value = false
}
const onVisibility = () => { pageVisible.value = document.visibilityState !== 'hidden' }

let motionQuery: MediaQueryList | null = null
const onMotionChange = () => { reducedMotion.value = !!motionQuery?.matches }
let io: IntersectionObserver | null = null
let autoplayTimer = 0

function scheduleAutoplay() {
  window.clearTimeout(autoplayTimer)
  if (autoplayRunning.value) autoplayTimer = window.setTimeout(() => next(false), AUTOPLAY_MS)
}
watch([autoplayRunning, index], scheduleAutoplay)

// 换路线 / 换语言后图片列表变化：回到第一张，停掉进行中的动画
watch(() => props.slides.map(slide => slide.src).join('|'), () => {
  token++
  index.value = 0
  settle(0)
  void nextTick(scheduleAutoplay)
})

onMounted(() => {
  motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null
  onMotionChange()
  motionQuery?.addEventListener?.('change', onMotionChange)
  onVisibility()
  document.addEventListener('visibilitychange', onVisibility)
  if (root.value && typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(([entry]) => { if (entry) inView.value = entry.isIntersecting })
    io.observe(root.value)
  }
  scheduleAutoplay()
})

onUnmounted(() => {
  token++
  window.clearTimeout(autoplayTimer)
  window.clearTimeout(settleTimer)
  window.clearTimeout(suppressClickTimer)
  motionQuery?.removeEventListener?.('change', onMotionChange)
  document.removeEventListener('visibilitychange', onVisibility)
  io?.disconnect()
})

function slideStyle(i: number) {
  const offset = layout.value[i]
  if (offset === undefined) return { visibility: 'hidden' as const, transform: 'translate3d(100%, 0, 0)', transition: 'none' }
  return {
    transform: `translate3d(calc(${offset * 100}% + ${dragX.value}px), 0, 0)`,
    transition: animating.value && !reducedMotion.value ? `transform ${SLIDE_MS}ms cubic-bezier(0, 0, .2, 1)` : 'none',
  }
}

const slideLabel = (i: number) => t('trip.heroSlide', { n: i + 1, total: count.value })
/** 主图按宽度撑满；同图做柔化背景，兜住宽高比差异带来的上下空档 */
const backdropStyle = (slide: HeroSlide) => ({ backgroundImage: `url("${slide.src}")`, backgroundPosition: slide.objectPosition })
</script>

<template>
  <div
    ref="root"
    class="hero-carousel"
    :class="{ 'is-single': !multiple, 'is-dragging': dragging }"
    role="region"
    aria-roledescription="carousel"
    :aria-label="label"
    :tabindex="multiple ? 0 : undefined"
    :data-count="count"
    :data-index="index"
    :data-orientation="orientation"
    :data-autoplay="autoplayEnabled ? (autoplayRunning ? 'running' : 'paused') : 'off'"
    @keydown="onKeydown"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerEnd"
    @pointercancel="onPointerEnd"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
    @click.capture="onClickCapture"
  >
    <div class="hero-carousel__track" aria-live="off">
      <div
        v-for="(slide, i) in slides"
        :key="slide.src"
        class="hero-carousel__slide"
        role="group"
        aria-roledescription="slide"
        :aria-label="slideLabel(i)"
        :aria-hidden="i === index ? undefined : 'true'"
        :inert="i !== index || undefined"
        :style="slideStyle(i)"
      >
        <div
          class="hero-carousel__backdrop"
          aria-hidden="true"
          :style="backdropStyle(slide)"
        ></div>
        <img
          class="hero-carousel__img"
          :src="slide.src"
          :srcset="slide.srcset"
          :sizes="slide.srcset ? slide.sizes : undefined"
          :alt="slide.alt"
          :width="slide.width"
          :height="slide.height"
          :loading="i === 0 ? 'eager' : 'lazy'"
          :fetchpriority="i === 0 ? 'high' : undefined"
          decoding="async"
          draggable="false"
          :style="{ objectPosition: slide.objectPosition }"
        >
      </div>
    </div>

    <!-- 图片文字保护层：只为左上角返回条，不是装饰渐变 -->
    <div class="hero-carousel__shade" aria-hidden="true"></div>

    <div v-if="$slots.top" class="hero-carousel__top">
      <div class="hero-carousel__top-inner">
        <slot name="top" />
      </div>
    </div>

    <template v-if="multiple">
      <button type="button" class="hero-carousel__arrow hero-carousel__arrow--prev" :aria-label="t('trip.heroPrev')" @click="prev">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <button type="button" class="hero-carousel__arrow hero-carousel__arrow--next" :aria-label="t('trip.heroNext')" @click="next()">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>

      <div class="hero-carousel__dots">
        <button
          v-for="(slide, i) in slides"
          :key="slide.src"
          type="button"
          class="hero-carousel__dot"
          :class="{ 'is-active': i === index }"
          :aria-label="slideLabel(i)"
          :aria-current="i === index ? 'true' : undefined"
          @click="goToDot(i)"
        ><span aria-hidden="true"></span></button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.hero-carousel {
  /* 内容区（TripHero 的 .trip-hero__card）顶部圆角轻压图片底边的高度：PC 24 / ≤640 16；圆点、箭头据此避开 */
  --hero-card-overlap: 24px;
  /* 全宽画布、高度按视口定；图片按比例 contain 居中（横图上下留白、竖图左右留白），不裁切不拉伸 */
  --hero-h: min(88vh, 900px);
  position: relative;
  width: 100%;
  height: var(--hero-h);
  overflow: hidden;
  background: var(--paper-2, #efe8dc);
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.hero-carousel:focus { outline: none; }
.hero-carousel:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; }
.hero-carousel:not(.is-single) { cursor: grab; }
.hero-carousel.is-dragging { cursor: grabbing; }

.hero-carousel__track,
.hero-carousel__slide {
  position: absolute;
  inset: 0;
}
.hero-carousel__slide { will-change: transform; }
.hero-carousel__backdrop {
  position: absolute;
  inset: -24px;
  background-position: center;
  background-size: cover;
  filter: blur(26px) saturate(.82) brightness(.78);
  opacity: .68;
  transform: scale(1.06);
}
.hero-carousel__img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  /* 固定 3:4 画布里 contain 居中：竖图填满，横图上下留白，都不裁切、不拉伸 */
  object-fit: contain;
  -webkit-user-drag: none;
  pointer-events: none;
}

.hero-carousel__shade {
  position: absolute;
  inset: 0 0 auto;
  height: 160px;
  background: linear-gradient(to bottom, rgba(0, 0, 0, .45), rgba(0, 0, 0, 0));
  pointer-events: none;
}

.hero-carousel__top {
  position: absolute;
  top: 24px;
  left: 0;
  right: 0;
  z-index: 2;
  pointer-events: none;
}
/* 与 .wrap 同宽同左缘（1280 下 1200） */
.hero-carousel__top-inner {
  width: min(calc(100% - 48px), var(--container, 1200px));
  margin: 0 auto;
  pointer-events: auto;
}

.hero-carousel__arrow {
  position: absolute;
  top: calc((100% - var(--hero-card-overlap)) / 2);
  z-index: 2;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, .9);
  color: var(--ink);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: translateY(-50%);
  transition: opacity .2s ease;
}
.hero-carousel__arrow--prev { left: 32px; }
.hero-carousel__arrow--next { right: 32px; }
@media (hover: hover) and (pointer: fine) {
  .hero-carousel:hover .hero-carousel__arrow {
    opacity: 1;
    pointer-events: auto;
  }
}
.hero-carousel__arrow:focus-visible {
  opacity: 1;
  pointer-events: auto;
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

.hero-carousel__dots {
  position: absolute;
  left: 50%;
  bottom: calc(var(--hero-card-overlap) + 16px);
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 8px;
  transform: translateX(-50%);
}
/* 视觉 6×6 / 20×6，按钮本身 24 高、伪元素把横向点击区补到 ≥24 */
.hero-carousel__dot {
  position: relative;
  display: grid;
  place-items: center;
  width: 6px;
  height: 24px;
  margin: -9px 0;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  transition: width 240ms ease;
}
.hero-carousel__dot::after {
  content: "";
  position: absolute;
  inset: 0 -9px;
}
.hero-carousel__dot.is-active { width: 20px; }
.hero-carousel__dot.is-active::after { inset: 0 -2px; }
.hero-carousel__dot span {
  display: block;
  width: 100%;
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, .5);
  /* 亮图（雪景）上也看得见：细描边 + 轻投影，不加底板 */
  box-shadow: 0 0 0 1px rgba(0, 0, 0, .12), 0 1px 3px rgba(0, 0, 0, .25);
  transition: background-color 240ms ease;
}
.hero-carousel__dot.is-active span { background: #fff; }
.hero-carousel__dot:focus-visible { outline: none; }
.hero-carousel__dot:focus-visible span { box-shadow: 0 0 0 2px var(--accent), 0 1px 3px rgba(0, 0, 0, .25); }

@media (max-width: 640px) {
  .hero-carousel {
    --hero-card-overlap: 16px;
    /* 手机全宽 3:4（390 宽 → 520 高），仍固定画布 + contain 居中 */
    width: 100%;
    height: auto;
    aspect-ratio: 3 / 4;
  }
  .hero-carousel__top { top: 16px; }
  .hero-carousel__top-inner { width: auto; margin: 0 16px; }
  .hero-carousel__arrow { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .hero-carousel { transition: none; }
  .hero-carousel__dot,
  .hero-carousel__dot span,
  .hero-carousel__arrow { transition: none; }
}
</style>
