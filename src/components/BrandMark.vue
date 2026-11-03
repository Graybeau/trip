<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { t } from '@/i18n'

/**
 * H-P2-18：全站唯一品牌标识——线框地球 + TRIP 字标，始终链接回首页。
 * 首页吸顶头部与详情页吸顶导航共用；颜色继承 currentColor，深浅底自动适配。
 * route：可选的路线名（详情页导航用），窄屏由页面样式决定是否隐藏。
 */
const props = withDefaults(defineProps<{ route?: string; size?: 'md' | 'sm' }>(), { size: 'md' })

const label = computed(() => (props.route ? `${t('common.brandHome')} · ${props.route}` : t('common.brandHome')))
</script>

<template>
  <RouterLink class="brandmark" :class="`brandmark--${size}`" :to="{ name: 'home' }" :aria-label="label">
    <svg
      class="brandmark-globe"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      stroke-width="1.25"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="16" cy="16" r="13" />
      <ellipse cx="16" cy="16" rx="6" ry="13" />
      <path d="M3 16h26M5.5 8.5c6.5 3 14.5 3 21 0M5.5 23.5c6.5-3 14.5-3 21 0" />
    </svg>
    <span class="brandmark-word">TRIP</span>
    <span v-if="route" class="brandmark-route">{{ route }}</span>
  </RouterLink>
</template>
