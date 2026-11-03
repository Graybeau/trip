<script setup lang="ts">
import {
  CONSULT_ID, consultActionLabel, consultCopiedText, consultManualText, formatPrice, useTripConsult,
} from '@/composables/useConsult'
import { t } from '@/i18n'
import { usePromotion } from '@/composables/usePromotion'
import { useTripData } from '@/composables/useTripData'

const { excluded, included, presentation, trip } = useTripData()
/** 有 consultHref → 外链 +「立即咨询 / 预约名额」；没有 → 「复制咨询信息」，复制结果与吸顶栏 / 底栏 / 页脚 / 首页入口触发的共用一份状态 */
const { href, shownMessage, status, copy } = useTripConsult()
/** 有效期内费用汇总卡与 Hero / 底栏同步显示活动价 */
const { price, originalPrice, active: activePromo, basis } = usePromotion()
</script>

<template>
  <section id="cost">
    <div class="wrap">
      <div v-reveal class="eyebrow">Price &amp; Included</div>
      <h2 v-reveal="60">{{ t('cost.title') }}</h2>

      <div class="cost-layout">
        <aside class="cost-summary" aria-labelledby="cost-summary-title" v-reveal>
          <p id="cost-summary-title" class="cost-summary__k">{{ t('cost.perPerson') }}</p>
          <p class="cost-summary__price"><b>{{ formatPrice(price) }}</b><span v-if="price > 0">{{ t('common.perPerson') }}</span><span v-else>{{ t('price.hint') }}</span></p>
          <p v-if="activePromo && originalPrice" class="cost-summary__promo">
            <span class="cost-summary__promo-tag">{{ activePromo.label }}</span>
            <s :aria-label="t('promo.originalAria', { price: formatPrice(originalPrice) })">{{ t('promo.original') }} {{ formatPrice(originalPrice) }}</s>
          </p>
          <dl class="cost-summary__facts">
            <div v-if="basis"><dt>{{ t('cost.basis') }}</dt><dd>{{ basis }}</dd></div>
            <div><dt>{{ t('cost.days') }}</dt><dd>{{ t('common.daysNights', { days: trip.days, nights: trip.nights }) }}</dd></div>
            <div><dt>{{ t('cost.cities') }}</dt><dd>{{ trip.start }} → {{ trip.end }}</dd></div>
          </dl>

          <a
            v-if="href"
            :id="CONSULT_ID"
            class="btn btn--primary btn--block"
            :href="href"
            target="_blank"
            rel="noopener noreferrer"
          >{{ consultActionLabel(href, true) }}</a>
          <template v-else>
            <button
              :id="CONSULT_ID"
              class="btn btn--primary btn--block"
              type="button"
              @click="copy"
            >{{ consultActionLabel(href, true) }}</button>
            <p class="cost-summary__status" role="status" aria-live="polite">
              <template v-if="status === 'copied'">{{ consultCopiedText() }}</template>
              <template v-else-if="status === 'manual'">{{ consultManualText() }}</template>
            </p>
            <p v-if="status !== 'idle'" class="cost-summary__message">{{ shownMessage }}</p>
          </template>

          <p v-if="activePromo?.seatsPerCar && originalPrice && presentation.costBasis" class="cost-summary__note cost-summary__note--promo">{{ t('promo.costNote', { label: activePromo.label, basis, original: formatPrice(originalPrice), regular: presentation.costBasis }) }}</p>
          <p class="cost-summary__note">{{ presentation.costNote }}</p>
        </aside>

        <div class="cost-card" v-reveal>
          <h3 class="cost-sub cost-sub--in"><span class="cost-mark" aria-hidden="true">✓</span>{{ t('cost.included') }}</h3>
          <div class="cost-table cost-table--in">
            <div v-for="group in included" :key="group.label" class="cost-row">
              <div class="cost-label">{{ group.label }}</div>
              <div class="cost-desc">
                <p v-for="line in group.lines" :key="line">{{ line }}</p>
              </div>
            </div>
          </div>

          <h3 class="cost-sub cost-sub--ex"><span class="cost-mark" aria-hidden="true">×</span>{{ t('cost.excluded') }}</h3>
          <div class="cost-table cost-table--ex">
            <div v-for="group in excluded" :key="group.label" class="cost-row">
              <div class="cost-label">{{ group.label }}</div>
              <div class="cost-desc">
                <p v-for="line in group.lines" :key="line">{{ line }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
