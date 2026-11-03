<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { scrollToTop, useScrollFrame, useScrollTrigger } from '@/composables/useScroll'
import { t } from '@/i18n'

const visible = useScrollTrigger(800)

/**
 * P2-18：圆形阅读进度环。
 * 直接写 stroke-dashoffset，不走响应式；页面高度只在尺寸变化时重新测量。
 */
const RADIUS = 21
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const ring = ref<SVGCircleElement | null>(null)
let max = 0
let ro: ResizeObserver | null = null

function measure() {
  max = document.documentElement.scrollHeight - window.innerHeight
}
function paint() {
  const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
  ring.value?.style.setProperty('stroke-dashoffset', String(CIRCUMFERENCE * (1 - ratio)))
}

onMounted(() => {
  measure()
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(() => { measure(); paint() })
    ro.observe(document.body)
  }
})
onUnmounted(() => ro?.disconnect())
useScrollFrame(paint)
</script>

<template>
  <button
    class="backtop"
    :class="{ on: visible }"
    type="button"
    :aria-label="t('common.backToTop')"
    :tabindex="visible ? undefined : -1"
    @click="scrollToTop"
  >
    <svg class="backtop-ring" viewBox="0 0 48 48" aria-hidden="true">
      <circle class="backtop-ring__track" cx="24" cy="24" :r="RADIUS" />
      <circle
        ref="ring"
        class="backtop-ring__bar"
        cx="24"
        cy="24"
        :r="RADIUS"
        :stroke-dasharray="CIRCUMFERENCE"
        :stroke-dashoffset="CIRCUMFERENCE"
      />
    </svg>
    <svg class="backtop-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
    </svg>
  </button>
</template>
