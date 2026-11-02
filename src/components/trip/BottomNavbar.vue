<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { consultActionLabel, formatPrice, useTripConsult } from '@/composables/useConsult'
import { scrollToId, useReachedRatio, useScrolledPast } from '@/composables/useScroll'
import { useTripData } from '@/composables/useTripData'

const { trip } = useTripData()
const { href: consultHref, goConsult } = useTripConsult()

/** 与吸顶栏同一触发点：读取 TripNav 的首屏结束标记，两条栏同时出现 / 收起 */
const heroEnd = ref<HTMLElement | null>(null)
onMounted(() => { heroEnd.value = document.getElementById('hero-end') })
const visible = useScrolledPast(heroEnd)

/** 行程区 →「看费用」；费用区顶部进入视口上半部之后 → 有渠道「咨询 / 预约名额」外链，无渠道「复制咨询信息」 */
const inCostZone = useReachedRatio('cost', 0.5)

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
        <div class="bb-num">{{ formatPrice(trip.price) }}<small v-if="trip.price > 0">元 / 人</small><small v-else>咨询获取报价</small></div>
        <div class="bb-sub">{{ trip.days }} 天 {{ trip.nights }} 晚 · {{ trip.start }} → {{ trip.end }}</div>
      </div>
      <!-- 栏体隐藏时整体 inert，避免焦点落到屏幕外的按钮上 -->
      <a v-if="inCostZone && consultHref" class="bb-cta" :href="consultHref" target="_blank" rel="noopener noreferrer">{{ consultActionLabel(consultHref) }}</a>
      <a v-else class="bb-cta" href="#cost" @click="onCta">{{ inCostZone ? consultActionLabel(consultHref) : '看费用' }}</a>
    </div>
  </div>
</template>
