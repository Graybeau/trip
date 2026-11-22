<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { formatPrice } from '@/composables/useConsult'
import { useHeroPassed } from '@/composables/useScroll'
import { usePromotion } from '@/composables/usePromotion'
import { useTripData } from '@/composables/useTripData'
import PosterDialog from '@/components/trip/PosterDialog.vue'
import QrDialog from '@/components/trip/QrDialog.vue'
import GroupDialog from '@/components/trip/GroupBookingSection.vue'
import { t } from '@/i18n'

const { trip } = useTripData()
/** 有效期内显示活动价，原价划线；过期自动回到原价 */
const { price, originalPrice } = usePromotion()

/** 与吸顶栏同一触发点：读取 TripNav 的首屏结束标记，两条栏同时出现 / 收起 */
const heroEnd = ref<HTMLElement | null>(null)
onMounted(() => { heroEnd.value = document.getElementById('hero-end') })
const visible = useHeroPassed(heroEnd)

/** 次要入口：生成分享海报（二维码指向当前详情页） */
const poster = ref<InstanceType<typeof PosterDialog> | null>(null)
function openPoster() {
  poster.value?.open()
}

/** 次要入口：只生成当前详情页二维码图（不含整张海报） */
const qr = ref<InstanceType<typeof QrDialog> | null>(null)
function openQr() {
  qr.value?.open()
}

/** 次要入口：包团说明（旗帜按钮，与海报/二维码并列） */
const group = ref<InstanceType<typeof GroupDialog> | null>(null)
function openGroup(event: MouseEvent) {
  group.value?.open(event.currentTarget as HTMLElement)
}

</script>

<template>
  <div class="bottom-bar" :class="{ on: visible }" :inert="visible ? undefined : true">
    <div class="wrap bottom-bar-inner">
      <div class="bb-price">
        <div class="bb-num">{{ formatPrice(price) }}<small v-if="price > 0"><span class="bb-unit__full">{{ t('common.perPerson') }}</span><span class="bb-unit__short">{{ t('common.perPersonBar') }}</span></small><small v-else>{{ t('price.hint') }}</small><s v-if="originalPrice" class="bb-was" :aria-label="t('promo.originalAria', { price: formatPrice(originalPrice) })">{{ formatPrice(originalPrice) }}</s></div>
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
        <button class="bb-poster bb-group" type="button" aria-haspopup="dialog" aria-controls="group-dialog" @click="openGroup">
          <svg class="bb-poster-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <path d="M6 21V4" />
            <path d="M6 5c3.5-2 6.5 2 11 0v8c-4.5 2-7.5-2-11 0" />
          </svg>
          <span class="bb-poster-label">{{ t('group.entry') }}</span>
        </button>
      </div>
    </div>
  </div>
  <!-- 弹窗放在栏体外：栏体收起时的 inert / transform 不影响海报弹窗 -->
  <PosterDialog ref="poster" />
  <QrDialog ref="qr" />
  <GroupDialog ref="group" />
</template>
