<script setup lang="ts">
import { computed } from 'vue'
import BackButton from '@/components/trip/BackButton.vue'
import { consultActionLabel, formatPrice, useTripConsult } from '@/composables/useConsult'
import { scrollToId } from '@/composables/useScroll'
import { useTripData } from '@/composables/useTripData'

const { trip, presentation } = useTripData()
/** P0-1：有 consultHref 才出现「预约」并直接打开外链；没有则「复制咨询信息」，复制后滚到费用区展示结果 */
const { href: consultHref, goConsult } = useTripConsult()

/** 「1100」+「— 4728 m」这类区间拆成同字号数字 + 小单位，避免后半段被 small 弱化 */
const metaItems = computed(() => trip.value.meta.map(item => {
  const range = item.v2?.match(/^[—–-]\s*(.+?)\s*([a-zA-Z]+)?$/)
  if (!range) return { k: item.k, v: item.v, small: item.v2 ?? '' }
  return { k: item.k, v: `${item.v} – ${range[1]}`, small: range[2] ?? '' }
}))

/** 封面随路线数据自带；没有 cover 的路线不渲染，避免串用其它路线素材 */
const heroImage = computed(() => {
  const cover = trip.value.cover
  if (!cover) return null
  return {
    src: cover.src,
    srcset: cover.srcset,
    sizes: '(min-width: 1024px) 600px, 100vw',
    alt: cover.alt,
    caption: cover.caption ?? cover.alt,
    author: cover.author,
    license: cover.license,
    sourceUrl: cover.source,
    licenseUrl: cover.licenseUrl,
    width: cover.width,
    height: cover.height,
  }
})

function onItinerary(event: MouseEvent) {
  event.preventDefault()
  history.replaceState(null, '', '#days')
  scrollToId('days')
}
</script>

<template>
  <header class="hero">
    <div class="wrap hero-inner">
      <div class="topbar">
        <div class="topbar-left">
          <BackButton variant="hero" />
          <div class="trip-brand">{{ presentation.heroBrand }}</div>
        </div>
        <div class="topbar-right">{{ trip.subtitle }}</div>
      </div>

      <div class="hero-grid">
        <div class="hero-copy">
          <h1 id="trip-title">{{ trip.headline[0] }}<br>{{ presentation.heroLine.before }}<em>{{ presentation.heroLine.emphasis }}</em>{{ presentation.heroLine.after }}</h1>
          <p id="trip-intro" class="sub">{{ trip.intro }}</p>

          <div class="hero-price" aria-label="价格">
            <span class="hero-price__num">{{ formatPrice(trip.price) }}</span>
            <span v-if="trip.price > 0" class="hero-price__unit">元 / 人</span>
            <span v-else class="hero-price__unit">咨询获取报价</span>
            <span class="hero-price__meta">{{ trip.days }} 天 {{ trip.nights }} 晚<template v-if="presentation.costBasis"> · {{ presentation.costBasis }}</template></span>
          </div>

          <div class="hero-actions">
            <a v-if="consultHref" class="btn btn--primary" :href="consultHref" target="_blank" rel="noopener noreferrer">{{ consultActionLabel(consultHref) }}</a>
            <a v-else class="btn btn--primary" href="#cost" @click="goConsult">{{ consultActionLabel(consultHref) }}</a>
            <a class="btn btn--ghost" href="#days" @click="onItinerary">看 {{ trip.days }} 天行程 ↓</a>
          </div>

          <div class="hero-meta">
            <div v-for="item in metaItems" :key="item.k" class="hm">
              <div class="k">{{ item.k }}</div>
              <div class="v">{{ item.v }} <small v-if="item.small">{{ item.small }}</small></div>
            </div>
          </div>
        </div>

        <figure v-if="heroImage" class="hero-visual">
          <img
            :src="heroImage.src"
            :srcset="heroImage.srcset"
            :sizes="heroImage.sizes"
            :alt="heroImage.alt"
            :width="heroImage.width"
            :height="heroImage.height"
            fetchpriority="high"
            decoding="async"
          >
          <figcaption>
            <span>{{ heroImage.caption }}</span>
            <!-- 署名随路线数据自带，与首页封面一致 -->
            <a :href="heroImage.sourceUrl" target="_blank" rel="noopener noreferrer">{{ heroImage.author }} · {{ heroImage.license }}</a>
          </figcaption>
        </figure>
      </div>
    </div>
  </header>
</template>
