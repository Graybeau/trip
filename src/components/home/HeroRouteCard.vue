<script setup lang="ts">
import { ref } from 'vue'
import type { ScenerySlide } from '@/data/scenery'
import { showRouteChips } from '@/data/home'
import { t } from '@/i18n'
defineProps<{ slide: ScenerySlide; index: number }>()
const emit = defineEmits<{ select: [index: number] }>()
const failed = ref(false)
</script>
<template>
  <button type="button" class="hero-route-card" :data-slide-id="slide.id" :aria-label="t('home.switchScene', { title: slide.presentation.titleLines[0] }) + (showRouteChips ? t('home.switchSceneRoute', { label: slide.route.shortLabel }) : '')" @click="emit('select', index)">
    <img v-if="!failed" v-img-skeleton class="hero-route-card-image" :src="slide.thumbnail" width="480" height="320" :style="{ objectPosition: slide.presentation.cover.position }" alt="" decoding="async" draggable="false" @error="failed = true"/>
    <span class="hero-route-card-shade" aria-hidden="true"></span>
    <!-- H-P1-12：卡片只负责切换首屏风景，去掉暗示「跳转」的 ↗；去详情请用上方「看 Dn 安排」 -->
    <!-- 景观卡显示所属日；整条路线卡没有具体某天，改用天数标识 -->
    <!-- P2-3：多路线时在 D*/nD 旁加路线归属浅色 pill（与 NOTES D* pill 同族）；单路线隐藏 -->
    <span class="hero-route-card-top"><span>{{ slide.dayId ? slide.dayId.toUpperCase() : `${slide.route.days}D` }}</span><span v-if="showRouteChips" class="hero-route-card-route">{{ slide.route.shortLabel }}</span></span>
    <span class="hero-route-card-copy"><span class="card-rule" aria-hidden="true"></span><span class="hero-route-card-region">{{ slide.presentation.region }}</span><strong>{{ slide.presentation.titleLines[0] }}</strong><span class="hero-route-card-meta">{{ slide.presentation.titleLines[1] }}</span></span>
  </button>
</template>
