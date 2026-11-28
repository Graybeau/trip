<script setup lang="ts">
import { computed } from 'vue'
import { formatPrice } from '@/composables/useConsult'
import { formatPromotionWindow, promotionBasis, usePromotion } from '@/composables/usePromotion'
import { useTripData } from '@/composables/useTripData'
import { t } from '@/i18n'

const { trip } = useTripData()
/** displayed：即日起至团期结束（含最后出发日）展示；团期结束后为空，整块不渲染 */
const { displayed: promo, phase } = usePromotion()
/** 价格与团期块已展示早鸟信息时，数据可关闭顶部活动卡；展示价逻辑不受影响 */
const showCard = computed(() => !!promo.value && promo.value.showCard !== false)

const windowText = computed(() => {
  const item = promo.value
  if (!item) return ''
  const range = formatPromotionWindow(item.departureStart, item.departureEnd, item.timeZone)
  const zone = item.timeZone === 'Asia/Shanghai' ? t('promo.beijingTime') : item.timeZone
  return t('promo.windowWithZone', { range, zone })
})
const saving = computed(() => (promo.value ? trip.value.price - promo.value.price : 0))
</script>

<template>
  <section
    v-if="showCard && promo"
    :id="`promo-${promo.id}`"
    class="promo"
    :class="`promo--${phase}`"
    :aria-label="t('promo.sectionAria')"
  >
    <div class="wrap">
      <div class="promo-card">
        <div class="promo-card__head">
          <span class="promo-card__label">{{ promo.label }}</span>
          <span class="promo-card__status">{{ t('promo.active') }}</span>
        </div>

        <div class="promo-card__body">
          <div class="promo-card__copy">
            <h2 class="promo-card__title">{{ promo.title }}</h2>
            <p class="promo-card__desc">{{ promo.desc }}</p>
            <ul v-if="promo.terms?.length" class="promo-card__terms">
              <li v-for="term in promo.terms" :key="term">{{ term }}</li>
            </ul>
          </div>

          <dl class="promo-card__facts">
            <div class="promo-card__price">
              <dt>{{ t('promo.priceLabel') }}</dt>
              <dd>
                <b>{{ formatPrice(promo.price) }}</b><span>{{ t('common.perPerson') }}</span>
                <s :aria-label="t('promo.originalAria', { price: formatPrice(trip.price) })">{{ formatPrice(trip.price) }}</s>
                <em v-if="saving > 0">{{ t('promo.save', { amount: formatPrice(saving) }) }}</em>
              </dd>
            </div>
            <div>
              <dt>{{ t('promo.windowLabel') }}</dt>
              <dd>{{ windowText }}</dd>
            </div>
            <div v-if="promo.seatsPerCar">
              <dt>{{ t('cost.basis') }}</dt>
              <dd>{{ promotionBasis(promo, undefined) }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  </section>
</template>
