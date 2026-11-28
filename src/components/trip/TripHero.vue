<script setup lang="ts">
import { computed } from 'vue'
import BackButton from '@/components/trip/BackButton.vue'
import FlashDemoSection from '@/components/trip/FlashDemoSection.vue'
import HeroCarousel from '@/components/trip/HeroCarousel.vue'
import { formatPrice } from '@/composables/useConsult'
import { usePromotion } from '@/composables/usePromotion'
import { useTripData } from '@/composables/useTripData'
import { buildHeroSlides } from '@/data/heroSlides'
import { flashDemo } from '@/data/flashDemo'
import { t } from '@/i18n'
import '@/styles/trip-hero-carousel.css'

const { trip, presentation, detail } = useTripData()
/** 有效期内与底栏同步显示活动价 + 原价划线 */
const { price, originalPrice, active: activePromo } = usePromotion()

/** 「1100」+「— 4728 m」这类区间拆成同字号数字 + 小单位，避免后半段被 small 弱化 */
const metaItems = computed(() => trip.value.meta.map(item => {
  // 「用车」条目随特价口径切换（如特价 4 人 1 车），团期结束恢复路线原值
  const seats = activePromo.value?.seatsPerCar
  if (item.role === 'vehicle' && seats) {
    const value = t('promo.metaSeats', { n: seats })
    const small = t('promo.metaCar')
    return { k: item.k, v: value, small, label: `${value} ${small}`, role: item.role }
  }
  const range = item.v2?.match(/^[—–-]\s*(.+?)\s*([a-zA-Z]+)?$/)
  const value = range ? `${item.v}–${range[1]}` : item.v
  const small = range ? range[2] ?? '' : item.v2 ?? ''
  const label = /海拔|altitude/i.test(item.k)
    ? `${item.k.replace(/跨度|range/i, '').trim()} ${value}${small ? ` ${small}` : ''}`
    : `${value}${small ? ` ${small}` : ''}`
  return { k: item.k, v: value, small, label, role: item.role }
}))

/**
 * 首屏全宽轮播：封面固定第一张，其余按 info.heroSlides 或自动选图（src/data/heroSlides.ts）。
 * 没有 cover 也没有合格大图的路线不渲染轮播，避免串用其它路线素材；图片署名统一在页脚「图片来源」。
 */
const heroSlides = computed(() => buildHeroSlides(detail.value))
</script>

<template>
  <header class="hero trip-hero">
    <HeroCarousel
      v-if="heroSlides.length"
      class="trip-hero__layer trip-hero__layer--image"
      :slides="heroSlides"
      :label="t('trip.heroCarousel', { title: presentation.heroBrand })"
    >
      <template #top>
        <div class="trip-hero__back">
          <BackButton variant="hero" />
          <div class="trip-hero__brand">{{ presentation.heroBrand }}</div>
        </div>
      </template>
    </HeroCarousel>
    <!-- 没有可用大图（无 cover）时不渲染轮播，返回条放回纸底 -->
    <div v-else class="trip-hero__plain-top">
      <div class="trip-hero__back is-plain">
        <BackButton variant="hero" />
        <div class="trip-hero__brand">{{ presentation.heroBrand }}</div>
      </div>
    </div>

    <!-- 活动层由 flashDemo.enabled 数据开关决定；关闭时图片层直接接信息层。 -->
    <FlashDemoSection v-if="flashDemo.enabled" class="trip-hero__layer trip-hero__layer--coupon" />

    <div class="trip-hero__card trip-hero__layer trip-hero__layer--card" :class="{ 'is-flat': !heroSlides.length }">
      <div class="trip-hero__head">
        <div class="trip-hero__copy">
          <h1 id="trip-title" class="trip-hero__title">{{ trip.headline[0] }}<br>{{ presentation.heroLine.before }}<em>{{ presentation.heroLine.emphasis }}</em>{{ presentation.heroLine.after }}</h1>
          <p id="trip-intro" class="trip-hero__intro">{{ trip.intro }}</p>
        </div>

        <!-- 促销期：不显示角标，只在现价左边保留划线原价 -->
        <div class="trip-hero__price" :aria-label="t('trip.priceAria')">
          <s v-if="originalPrice" class="hero-price__was" :aria-label="t('promo.originalAria', { price: formatPrice(originalPrice) })">{{ formatPrice(originalPrice) }}</s>
          <span class="hero-price__num">{{ formatPrice(price) }}</span>
          <span v-if="price > 0" class="hero-price__unit">{{ t('common.perPerson') }}</span>
          <span v-else class="hero-price__unit">{{ t('price.hint') }}</span>
        </div>
      </div>

      <div class="hero-meta">
        <div v-for="item in metaItems" :key="item.k" class="hm" :data-role="item.role" :aria-label="item.k">
          <div class="v">{{ item.label }}</div>
        </div>
      </div>
    </div>
  </header>
</template>
