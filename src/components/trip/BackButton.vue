<script setup lang="ts">
import { useRouter } from 'vue-router'
import { t } from '@/i18n'

withDefaults(
  defineProps<{
    /** hero 顶栏 / 滚动后吸顶导航，只影响外边距，视觉一致 */
    variant?: 'hero' | 'nav'
  }>(),
  { variant: 'hero' },
)

const router = useRouter()

/**
 * 有站内历史才回退；从分享链接直接打开时 history.state.back 为空，
 * 此时回首页兜底，避免退到浏览器空白页。
 */
function goBack() {
  if (window.history.state?.back) router.back()
  else router.push({ name: 'home' })
}
</script>

<template>
  <button
    class="back-btn"
    :class="`back-btn--${variant}`"
    type="button"
    :aria-label="t('common.back')"
    @click="goBack"
  >
    <span class="ring" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="14" height="14" focusable="false">
        <path
          d="M15 5l-7 7 7 7"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </span>
  </button>
</template>
