<script setup lang="ts">
import { computed } from 'vue'
import BackButton from '@/components/trip/BackButton.vue'
import { formatPrice } from '@/composables/useConsult'
import { usePromotion } from '@/composables/usePromotion'
import { useTripData } from '@/composables/useTripData'
import { hasPublicCredit, creditText } from '@/data/credit'
import { t } from '@/i18n'

const { trip, presentation } = useTripData()
/** 有效期内与底栏同步显示活动价 + 原价划线 */
const { price, originalPrice, active: activePromo, basis } = usePromotion()

/** 「1100」+「— 4728 m」这类区间拆成同字号数字 + 小单位，避免后半段被 small 弱化 */
const metaItems = computed(() => trip.value.meta.map(item => {
  // 「用车」条目随特价口径切换（如特价 4 人 1 车），团期结束恢复路线原值
  const seats = activePromo.value?.seatsPerCar
  if (item.role === 'vehicle' && seats) return { k: item.k, v: t('promo.metaSeats', { n: seats }), small: t('promo.metaCar') }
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

          <div class="hero-price" :aria-label="t('trip.priceAria')">
            <span v-if="activePromo" class="hero-price__tag">{{ activePromo.label }}</span>
            <span class="hero-price__num">{{ formatPrice(price) }}</span>
            <span v-if="price > 0" class="hero-price__unit">{{ t('common.perPerson') }}</span>
            <span v-else class="hero-price__unit">{{ t('price.hint') }}</span>
            <s v-if="originalPrice" class="hero-price__was" :aria-label="t('promo.originalAria', { price: formatPrice(originalPrice) })">{{ formatPrice(originalPrice) }}</s>
            <span class="hero-price__meta">{{ t('common.daysNights', { days: trip.days, nights: trip.nights }) }}<template v-if="basis"> · {{ basis }}</template></span>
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
            <template v-if="hasPublicCredit(heroImage)">
              <a v-if="heroImage.sourceUrl" :href="heroImage.sourceUrl" target="_blank" rel="noopener noreferrer">{{ creditText(heroImage.author) }} · {{ creditText(heroImage.license) }}</a>
              <span v-else>{{ creditText(heroImage.author) }} · {{ creditText(heroImage.license) }}</span>
            </template>
          </figcaption>
        </figure>
      </div>
    </div>
  </header>
</template>
