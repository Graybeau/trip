<script setup lang="ts">
/**
 * 活动板块「视觉占位演示」：按秒杀券参考图做版式与倒计时交互。
 * 所有价格 / 销量 / 倒计时均为 DEMO 占位（见 src/data/flashDemo.ts），非真实报价；
 * 不接入促销体系、不改轮播图，后续接真实数据时直接替换本组件。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { flashDemo } from '@/data/flashDemo'
import { t } from '@/i18n'

const remaining = ref(flashDemo.countdownSeconds)
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  timer = setInterval(() => {
    if (remaining.value > 0) remaining.value -= 1
    else if (timer) { clearInterval(timer); timer = undefined }
  }, 1000)
})
onBeforeUnmount(() => {
  if (timer) { clearInterval(timer); timer = undefined }
})

const pad = (n: number) => String(n).padStart(2, '0')
const countdown = computed(() => {
  const s = remaining.value
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
})
const saved = computed(() => Math.round((flashDemo.originalPrice - flashDemo.price) * 10) / 10)
const soldPercent = computed(() => Math.min(100, Math.round((flashDemo.sold / flashDemo.total) * 100)))
const priceText = computed(() => flashDemo.price.toFixed(1))
const originalText = computed(() => String(flashDemo.originalPrice))
</script>

<template>
  <section class="flash-demo" :aria-label="t('flashDemo.aria')">
    <div class="wrap">
      <!-- 演示标记及免责声明只供读屏，视觉上不增加提示行。 -->
      <p class="flash-demo__note">
        <span class="flash-demo__tag">{{ t('flashDemo.demoTag') }}</span>
        <span class="sr-only">{{ t('flashDemo.demoNote') }}</span>
      </p>

      <!-- 主券：红橙渐变，左侧价格与进度，右侧限时秒杀 + 倒计时 -->
      <div class="flash-demo__coupon">
        <div class="flash-demo__main">
          <div class="flash-demo__price-block">
            <p class="flash-demo__price-label">{{ t('flashDemo.priceAfter') }}</p>
            <p class="flash-demo__price" :aria-label="t('flashDemo.priceAria', { price: priceText, original: originalText })">
              <span class="flash-demo__currency">¥</span><strong>{{ priceText }}</strong>
              <s>¥{{ originalText }}</s>
              <span class="flash-demo__sold">{{ t('flashDemo.sold', { n: flashDemo.sold }) }}</span>
            </p>
            <div class="flash-demo__badges">
              <span class="flash-demo__save">{{ t('flashDemo.saved', { n: saved }) }}</span>
              <span class="flash-demo__grab">{{ t('flashDemo.grabbing') }}</span>
              <span class="flash-demo__bar" role="img" :aria-label="t('flashDemo.progressAria', { sold: flashDemo.sold, total: flashDemo.total })">
                <i :style="{ width: soldPercent + '%' }"></i>
              </span>
            </div>
          </div>

          <div class="flash-demo__timer-block">
            <p class="flash-demo__title">{{ t('flashDemo.seckill') }}</p>
            <p class="flash-demo__ends">{{ t('flashDemo.endsIn') }}</p>
            <p class="flash-demo__countdown" :aria-label="t('flashDemo.countdownAria')">
              <b aria-hidden="true">{{ countdown }}</b>
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
