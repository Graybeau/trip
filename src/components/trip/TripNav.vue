<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

import BrandMark from '@/components/BrandMark.vue'
import LocaleSwitcher from '@/components/LocaleSwitcher.vue'
import BackButton from '@/components/trip/BackButton.vue'
import { useTripConsult } from '@/composables/useConsult'
import { scrollToId, useScrollProgress, useScrolledPast } from '@/composables/useScroll'
import { useScrollSpy } from '@/composables/useScrollSpy'
import { useTripData } from '@/composables/useTripData'
import { getLongform } from '@/data/longform'
import { currentLocale, t } from '@/i18n'

const { detail, presentation, trip } = useTripData()
/** 吸顶栏「咨询」：有渠道直接外链；无渠道复制咨询信息并滚到费用区 */
const { href: consultHref, goConsult } = useTripConsult()
const bar = ref<HTMLElement | null>(null)
const sentinel = ref<HTMLElement | null>(null)
const linksEl = ref<HTMLElement | null>(null)
const activeHref = ref('')

useScrollProgress(bar)

// 首屏不占位；滚过首屏底部后，导航才从顶部吸附出现。
const visible = useScrolledPast(sentinel)

// 路线总览只在有路线图 / 海拔数据时出现
const links = computed(() => [
  ...(detail.value.routeDiagram || detail.value.elevation ? [{ href: '#overview', label: t('trip.nav.overview') }] : []),
  { href: '#days', label: t('trip.nav.days') },
  // 只有配置了手帐长图的路线才出现「手帐」入口
  ...(getLongform(trip.value.slug) ? [{ href: '#route-story', label: t('trip.nav.story') }] : []),
  { href: '#cost', label: t('trip.nav.cost') },
  ...(detail.value.vehicles.length ? [{ href: '#cars', label: t('trip.nav.cars') }] : []),
  ...(detail.value.faqs.length ? [{ href: '#faq', label: t('trip.nav.faq') }] : []),
  ...(detail.value.tips.length ? [{ href: '#tips', label: t('trip.nav.tips') }] : []),
])

/**
 * P1-14 / P2-16：高亮判定线 = 锚点偏移 + 8，与点击落点一致；
 * 只用 IntersectionObserver，页底标记 #trip-end 进入视口时强制高亮最后一节。
 */
const spied = useScrollSpy(() => links.value.map(link => link.href.slice(1)), { endId: 'trip-end' })
watch(spied, id => { activeHref.value = id ? `#${id}` : '' }, { immediate: true })

/** P1-11：2px 陶土色下划线随当前项滑动；移动端横向章节条同步把当前项滚入视野 */
const indicator = ref({ x: 0, w: 0, on: false })
function placeIndicator() {
  const wrap = linksEl.value
  const active = wrap?.querySelector<HTMLElement>('a.active')
  if (!wrap || !active) {
    indicator.value = { ...indicator.value, on: false }
    return
  }
  indicator.value = { x: active.offsetLeft, w: active.offsetWidth, on: true }
  if (wrap.scrollWidth > wrap.clientWidth) {
    const target = active.offsetLeft - (wrap.clientWidth - active.offsetWidth) / 2
    wrap.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  }
}
watch(activeHref, async () => { await nextTick(); placeIndicator() })
// 切换语言后章节名宽度变化，下划线重新对齐
watch(currentLocale, async () => { await nextTick(); placeIndicator() })
onMounted(() => {
  window.addEventListener('resize', placeIndicator, { passive: true })
  // 宋体等字体加载后宽度会变
  void document.fonts?.ready.then(placeIndicator)
})
onUnmounted(() => window.removeEventListener('resize', placeIndicator))

function onNavClick(event: MouseEvent, href: string) {
  event.preventDefault()
  const id = href.slice(1)
  history.replaceState(history.state, '', href)
  scrollToId(id)
  activeHref.value = href
}

</script>

<template>
  <!-- 首屏结束标记：吸顶导航与底部价格栏共用（BottomNavbar 通过 id 读取），保证成对出现 -->
  <div id="hero-end" ref="sentinel" class="nav-sentinel" aria-hidden="true"></div>
  <nav class="nav" :class="{ 'is-on': visible }" :inert="visible ? undefined : true" :aria-label="t('trip.navAria')">
    <div class="wrap">
      <div class="nav__inner">
        <div class="nav-left">
          <BackButton variant="nav" />
          <BrandMark class="nav-brand" size="sm" :route="presentation.navBrand.join(' · ')" />
        </div>
        <div ref="linksEl" class="nav__links">
          <a
            v-for="link in links"
            :key="link.href"
            :href="link.href"
            :class="{ active: activeHref === link.href }"
            :aria-current="activeHref === link.href ? 'location' : undefined"
            @click="onNavClick($event, link.href)"
          >{{ link.label }}</a>
          <span
            class="nav-indicator"
            :class="{ on: indicator.on }"
            :style="{ transform: `translateX(${indicator.x}px)`, width: `${indicator.w}px` }"
            aria-hidden="true"
          ></span>
        </div>
        <div class="nav-cta">
          <LocaleSwitcher class="nav-locale" />
          <!-- 价格只在底部价格栏展示（两条栏同时出现），这里只保留咨询入口，避免重复 -->
          <a v-if="consultHref" class="nav-cta__btn" :href="consultHref" target="_blank" rel="noopener noreferrer">{{ t('consult.short') }}</a>
          <a v-else class="nav-cta__btn" href="#cost" @click="goConsult">{{ t('consult.short') }}</a>
        </div>
      </div>
    </div>
    <div class="nav__progress"><i ref="bar"></i></div>
  </nav>
</template>
