<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { consultEntryLabel } from '@/composables/useConsult'
import { consultTarget, dayTarget, featuredTrip, hasRoutes, heroClaim, routeCards, startHomeConsult } from '@/data/home'
import { scenerySlides, sceneryUi } from '@/data/scenery'
import { useRouteCarousel } from '@/composables/useRouteCarousel'
import HeroRouteCard from './HeroRouteCard.vue'
const {
  activeIndex, current, upcoming, progress, autoPlaying, setPaused,
  loading, imageFailed, goTo, previous, next, onKeydown, onPointerdown, onPointerup, cancelGesture, captureClick,
} = useRouteCarousel(scenerySlides)
const stage = ref<HTMLElement>()
const carousel = ref<HTMLElement>()
const nextButton = ref<HTMLButtonElement>()
const railViewport = ref<HTMLElement>()

/** 首屏主张跟随当前风景所属的路线：同一条路线的多屏文案不变，切到另一条路线才换主张。 */
const claim = computed(() => {
  const route = current.value?.route ?? featuredTrip
  const hero = route.hero
  const index = Math.max(1, routeCards.findIndex(item => item.slug === route.slug) + 1)
  return {
    eyebrow: `ROUTE ${String(index).padStart(2, '0')} · ${hero?.region ?? ''}`,
    titleLines: hero?.titleLines ?? heroClaim.titleLines,
    lede: hero?.lede ?? heroClaim.lede,
    facts: [
      `${route.days} 天 ${route.nights} 晚`,
      `${route.start} → ${route.end}`,
      route.maxAltitude ? `最高 ${route.maxAltitude.toLocaleString('zh-CN')} m` : '',
      route.price > 0 ? `¥${route.price.toLocaleString('zh-CN')} / 人` : '价格待定',
    ].filter(Boolean),
    primary: `看完整 ${route.days} 天行程`,
    /** P0-1：次按钮文案跟随当前路线是否有真实渠道（heroClaim.secondary 仅为首条路线的默认值） */
    secondary: route === featuredTrip ? heroClaim.secondary : consultEntryLabel(route.consultHref),
    consultHref: route.consultHref?.trim() ?? '',
    route,
    slug: route.slug,
  }
})

// 切换风景后队列重排，手机横滑过的轨道回到起点，避免停在空白处。
watch(activeIndex, () => {
  const rail = railViewport.value
  if (rail && rail.scrollLeft > 0) rail.scrollTo({ left: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
})
async function selectScene(index: number) {
  const focused = document.activeElement
  await goTo(index)
  if (focused && !focused.isConnected) (nextButton.value ?? carousel.value)?.focus({ preventScroll: true })
}
function hideLeavingCard(element: Element) {
  if (element.contains(document.activeElement)) nextButton.value?.focus({ preventScroll: true })
  element.setAttribute('inert', '')
  element.setAttribute('aria-hidden', 'true')
}
// 鼠标悬停 / 键盘焦点在首屏内时暂停自动轮播（触屏不触发，避免点一下就永久停住）。
function onPointerenter(event: PointerEvent) { if (event.pointerType === 'mouse') setPaused('hover', true) }
function onPointerleave(event: PointerEvent) { if (event.pointerType === 'mouse') setPaused('hover', false) }
function onFocusin() { setPaused('focus', true) }
function onFocusout(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  if (!next || !stage.value?.contains(next)) setPaused('focus', false)
}
defineExpose({ selectScene, setPaused })
</script>
<template>
  <!-- H-P1-16：没有风景时首屏仍保留路线主张与深色底，透明导航始终可读 -->
  <section ref="stage" class="hero" :class="{ 'hero--no-cover': imageFailed || !current }" :data-active-slide="current?.id" aria-labelledby="hero-title"
    @keydown="onKeydown" @pointerdown="onPointerdown" @pointerup="onPointerup" @pointercancel="cancelGesture" @lostpointercapture="cancelGesture" @click.capture="captureClick"
    @pointerenter="onPointerenter" @pointerleave="onPointerleave" @focusin="onFocusin" @focusout="onFocusout">
    <div class="hero-backdrop" aria-hidden="true"><Transition name="hero-cover"><img v-if="current && !imageFailed" :key="current.id" class="hero-cover" :src="current.presentation.cover.src" :srcset="current.presentation.cover.srcset" sizes="100vw" :width="current.presentation.cover.width" :height="current.presentation.cover.height" :style="{ objectPosition: current.presentation.cover.position }" alt="" fetchpriority="high" decoding="async" draggable="false" @error="imageFailed = true"/></Transition></div>
    <div class="hero-shade" aria-hidden="true"></div>

    <div class="container hero-content">
      <!-- 路线主张：跟随当前风景所属的路线 -->
      <div class="hero-copy">
        <p class="hero-eyebrow">{{ claim.eyebrow }}</p>
        <h1 id="hero-title"><span v-for="(line, index) in claim.titleLines" :key="index" class="hero-title-line">{{ line }}</span></h1>
        <p class="hero-lede">{{ claim.lede }}</p>
        <ul class="hero-facts" aria-label="路线概要">
          <li v-for="fact in claim.facts" :key="fact">{{ fact }}</li>
        </ul>
        <div v-if="hasRoutes" class="hero-actions">
          <RouterLink class="btn btn--primary" :to="{ name: 'trip-detail', params: { slug: claim.slug } }">{{ claim.primary }}</RouterLink>
          <a v-if="claim.consultHref" class="btn btn--on-dark" :href="claim.consultHref" target="_blank" rel="noopener noreferrer">{{ claim.secondary }}</a>
          <RouterLink v-else class="btn btn--on-dark" :to="consultTarget(claim.slug)" @click="startHomeConsult(claim.route)">{{ claim.secondary }}</RouterLink>
        </div>
      </div>

      <!-- 次层：沿途风景轮播 -->
      <div v-if="current" ref="carousel" class="hero-carousel" role="group" aria-roledescription="轮播" :aria-label="sceneryUi.stageLabel" tabindex="0">
        <div class="hero-discovery">
          <!-- H-P1-16：图片失败提示放在风景区顶部的文档流里，不再与底栏相撞 -->
          <p v-if="imageFailed" class="hero-image-failure" role="status"><span aria-hidden="true">!</span>背景图暂时无法加载，不影响查看行程。</p>
          <Transition name="hero-copy" mode="out-in">
            <p :key="current.id" class="hero-scene">
              <span class="hero-scene-meta"><template v-if="current.dayId">{{ current.dayId.toUpperCase() }} · </template>{{ current.presentation.region }}</span>
              <strong>{{ current.presentation.titleLines.join(' · ') }}</strong>
              <RouterLink class="scene-action" :to="dayTarget(current.dayId, current.route.slug)">{{ current.dayId ? `看 ${current.dayId.toUpperCase()} 安排` : '看完整行程' }} <span aria-hidden="true">→</span></RouterLink>
            </p>
          </Transition>
          <p class="hero-rail-heading"><span>NEXT LANDSCAPES</span><span>接下来的风景</span></p>
          <div ref="railViewport" class="hero-rail-viewport"><TransitionGroup name="hero-card" tag="div" class="hero-rail" @before-leave="hideLeavingCard"><HeroRouteCard v-for="item in upcoming" :key="item.slide.id" :slide="item.slide" :index="item.index" @select="selectScene"/></TransitionGroup></div>
        </div>
        <div class="hero-controls" :aria-busy="loading">
          <div class="hero-arrows">
            <button type="button" :aria-label="sceneryUi.previous" @click="previous"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></button>
            <button ref="nextButton" type="button" :aria-label="sceneryUi.next" @click="next"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg></button>
          </div>
          <div class="hero-progress" role="progressbar" aria-label="景观浏览进度" :aria-valuenow="activeIndex + 1" :aria-valuemin="1" :aria-valuemax="scenerySlides.length"><span :style="{ transform: `scaleX(${progress})` }"></span></div>
          <p class="hero-pagination"><strong>{{ String(activeIndex + 1).padStart(2, '0') }}</strong><span>/ {{ String(scenerySlides.length).padStart(2, '0') }}</span></p>
        </div>
      </div>
    </div>

    <div class="container hero-bottom">
      <a class="hero-scroll" href="#route-list"><span aria-hidden="true">↓</span>向下探索 <span class="hero-scroll-line" aria-hidden="true"></span></a>
      <p class="hero-collection">{{ sceneryUi.collection }} <span>／ {{ routeCards.length }} 条路线 · {{ scenerySlides.length }} 处风景</span></p>
      <details v-if="current" :key="current.id" class="hero-credit" @toggle="setPaused('credit', ($event.target as HTMLDetailsElement).open)"><summary>照片来源 <span aria-hidden="true">↗</span></summary><div class="hero-credit-panel"><p>{{ current.presentation.cover.caption }}</p><p>{{ current.presentation.cover.credit.author }} / Wikimedia Commons</p><p><a :href="current.presentation.cover.credit.sourceUrl" target="_blank" rel="noopener noreferrer">原作品</a> · <a :href="current.presentation.cover.credit.licenseUrl" target="_blank" rel="noopener noreferrer">{{ current.presentation.cover.credit.license }}</a></p><p>{{ sceneryUi.imageProcessing }}</p></div></details>
    </div>
    <p v-if="current" class="sr-only" role="status" :aria-live="autoPlaying ? 'off' : 'polite'" aria-atomic="true">{{ activeIndex + 1 }} / {{ scenerySlides.length }} · {{ current.presentation.titleLines[0] }}</p>
  </section>
</template>
