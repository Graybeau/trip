<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { consultActionLabel, formatPrice, useTripConsult } from '@/composables/useConsult'
import { scrollToId, useReachedRatio, useScrolledPast } from '@/composables/useScroll'
import { usePromotion } from '@/composables/usePromotion'
import { useTripData } from '@/composables/useTripData'
import PosterDialog from '@/components/trip/PosterDialog.vue'
import QrDialog from '@/components/trip/QrDialog.vue'
import { t } from '@/i18n'

const { trip } = useTripData()
const { href: consultHref, goConsult } = useTripConsult()
/** 有效期内显示活动价，原价划线；过期自动回到原价 */
const { price, originalPrice } = usePromotion()

/** 与吸顶栏同一触发点：读取 TripNav 的首屏结束标记，两条栏同时出现 / 收起 */
const heroEnd = ref<HTMLElement | null>(null)
onMounted(() => { heroEnd.value = document.getElementById('hero-end') })
const visible = useScrolledPast(heroEnd)

/** 行程区 →「看费用」；费用区顶部进入视口上半部之后 → 有渠道「咨询 / 预约名额」外链，无渠道「复制咨询信息」 */
const inCostZone = useReachedRatio('cost', 0.5)

/** 次要入口：生成分享海报（二维码指向当前详情页），不影响咨询主按钮 */
const poster = ref<InstanceType<typeof PosterDialog> | null>(null)
function openPoster() {
  poster.value?.open()
}

/** 次要入口：只生成当前详情页二维码图（不含整张海报） */
const qr = ref<InstanceType<typeof QrDialog> | null>(null)
function openQr() {
  qr.value?.open()
}

function onCta(event: MouseEvent) {
  event.preventDefault()
  if (inCostZone.value) {
    goConsult(event)
    return
  }
  history.replaceState(history.state, '', '#cost')
  scrollToId('cost')
}
</script>

<template>
  <div class="bottom-bar" :class="{ on: visible }" :inert="visible ? undefined : true">
    <div class="wrap bottom-bar-inner">
      <div class="bb-price">
        <div class="bb-num">{{ formatPrice(price) }}<small v-if="price > 0">{{ t('common.perPerson') }}</small><small v-else>{{ t('price.hint') }}</small><s v-if="originalPrice" class="bb-was" :aria-label="t('promo.originalAria', { price: formatPrice(originalPrice) })">{{ formatPrice(originalPrice) }}</s></div>
        <div class="bb-sub">{{ t('common.daysNights', { days: trip.days, nights: trip.nights }) }} · {{ trip.start }} → {{ trip.end }}</div>
      </div>
      <!-- 栏体隐藏时整体 inert，避免焦点落到屏幕外的按钮上 -->
      <div class="bb-actions">
        <button class="bb-poster" type="button" aria-haspopup="dialog" @click="openPoster">
          <svg class="bb-poster-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
            <rect x="4" y="3" width="16" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.6" />
            <path d="M4 14l4.5-4 4 3.5 2.5-2 5 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
            <circle cx="15.5" cy="7.5" r="1.5" fill="currentColor" />
          </svg>
          <span class="bb-poster-label">{{ t('trip.poster') }}</span>
        </button>
        <button class="bb-poster bb-qr" type="button" aria-haspopup="dialog" @click="openQr">
          <svg class="bb-poster-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
            <rect x="3.5" y="3.5" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.6" />
            <rect x="13.5" y="3.5" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.6" />
            <rect x="3.5" y="13.5" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.6" />
            <rect x="6" y="6" width="2" height="2" fill="currentColor" />
            <rect x="16" y="6" width="2" height="2" fill="currentColor" />
            <rect x="6" y="16" width="2" height="2" fill="currentColor" />
            <path d="M13.5 13.5h3v3h-3zM17.5 17.5h3v3h-3zM17.5 13.5h3M13.5 20.5h2" fill="none" stroke="currentColor" stroke-width="1.4" />
          </svg>
          <span class="bb-poster-label">{{ t('trip.qr') }}</span>
        </button>
        <a v-if="inCostZone && consultHref" class="bb-cta" :href="consultHref" target="_blank" rel="noopener noreferrer">{{ consultActionLabel(consultHref) }}</a>
        <a v-else class="bb-cta" href="#cost" @click="onCta">{{ inCostZone ? consultActionLabel(consultHref) : t('trip.seeCost') }}</a>
      </div>
    </div>
  </div>
  <!-- 弹窗放在栏体外：栏体收起时的 inert / transform 不影响海报弹窗 -->
  <PosterDialog ref="poster" />
  <QrDialog ref="qr" />
</template>
