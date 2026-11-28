<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TripPromotion } from '@/data/types'
import { formatPrice } from '@/composables/useConsult'
import { promotionNow } from '@/composables/usePromotion'
import { isEarlyBirdWindow, promotionPhase } from '@/data/promotion'
import { useTripData } from '@/composables/useTripData'
import { currentLocale, t } from '@/i18n'

const { detail } = useTripData()
const originalPrice = computed(() => detail.value?.info.price ?? 0)
/** 只显示当前生效的团期；已结束的自动隐藏，未配置团期的路线显示占位文案，不编造日期。
 *  注意：早鸟价窗口过期 ≠ 团期过期，临近集合日时卡片仍显示，只是价格恢复原价、隐藏早鸟标识 */
const promotions = computed<TripPromotion[]>(() =>
  (detail.value.promotions ?? []).filter(item => promotionPhase(item, promotionNow.value) === 'active'),
)
const showAll = ref(false)
/** 当前是否仍在早鸟价提前报名窗口内；到临界时刻随 promotionNow 自动切换 */
const earlyBird = (item: TripPromotion) => isEarlyBirdWindow(item, promotionNow.value)

/** 出发日是带时区偏移的 ISO 字符串，月 / 日直接取字符串，避免访客本地时区把 12/19 算成 12/18 */
const dayText = (item: TripPromotion) => `${item.departureStart.slice(5, 7)}/${item.departureStart.slice(8, 10)}`
const weekdayText = (item: TripPromotion) =>
  new Intl.DateTimeFormat(currentLocale.value === 'en' ? 'en-US' : 'zh-CN', {
    weekday: 'short',
    timeZone: item.timeZone,
  }).format(new Date(item.departureStart))
</script>

<template>
  <section id="departure" class="departure" :aria-label="t('departure.aria')">
    <div class="wrap">
      <div class="departure-card">
        <div class="departure-card__main">
          <h2 class="departure-card__title">{{ t('departure.title') }}</h2>
          <p v-if="!promotions.length" class="departure-card__text">{{ t('departure.placeholder') }}</p>
          <ul v-else class="departure-grid">
            <li v-for="item in promotions" :key="item.id" class="departure-slot">
              <span class="departure-slot__tag">{{ item.theme || item.label }}</span>
              <span class="departure-slot__weekday">{{ weekdayText(item) }}</span>
              <strong class="departure-slot__date">{{ dayText(item) }}</strong>
              <span v-if="earlyBird(item)" class="departure-slot__early-tag">{{ t('departure.earlyBird') }}</span>
              <span class="departure-slot__price">
                <strong>¥{{ formatPrice(earlyBird(item) ? item.price : originalPrice) }}</strong>
                <s v-if="earlyBird(item)">¥{{ formatPrice(originalPrice) }}</s>
              </span>
              <span class="departure-slot__status">{{ t('promo.active') }}</span>
            </li>
          </ul>
        </div>
        <button
          v-if="promotions.length"
          type="button"
          class="departure-all"
          :aria-expanded="showAll"
          aria-controls="departure-detail"
          @click="showAll = !showAll"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
            <path d="M8 14h2M8 18h6" />
          </svg>
          <span class="departure-all__text">{{ t('departure.all') }}</span>
        </button>
      </div>
      <div v-show="showAll && promotions.length" id="departure-detail" class="departure-detail">
        <div v-for="item in promotions" :key="item.id" class="departure-detail__item">
          <h3 class="departure-detail__title">{{ item.title }}</h3>
          <p class="departure-detail__desc">{{ item.desc }}</p>
          <ul v-if="item.terms?.length" class="departure-detail__terms">
            <li v-for="term in item.terms" :key="term">{{ term }}</li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>
