<script setup lang="ts">
import { computed, ref } from 'vue'
import { scenicPlaceholder, type DayHighlight } from '@/data/itinerary'
import type { ItineraryImage } from '@/data/types'
import HighlightGallery from './HighlightGallery.vue'
import TimelineIcon from './TimelineIcon.vue'
import { t } from '@/i18n'

const props = defineProps<{ highlight: DayHighlight; compact?: boolean }>()
const imageFailed = ref(false)
const galleryRef = ref<InstanceType<typeof HighlightGallery> | null>(null)
const isSight = computed(() => props.highlight.kind === 'sight')
/** 住宿卡与景点卡共用同一套大卡片版式（暖白底+细边、方形缩略图、标题/分类层级） */
const isStay = computed(() => props.highlight.kind === 'stay')
const isFeatureCard = computed(() => isSight.value || isStay.value)
/** 景点无图 / 图片加载失败时用统一占位图，保证所有 sight 都有图；非景点节点仍走 TimelineIcon 线性图标 */
const showImage = computed(() => isSight.value || Boolean(props.highlight.image && !imageFailed.value))
const displayImage = computed<ItineraryImage | undefined>(() => {
  if (isSight.value && (!props.highlight.image || imageFailed.value)) return scenicPlaceholder(props.highlight.title)
  return props.highlight.image && !imageFailed.value ? props.highlight.image : undefined
})
const imageAlt = computed(() => displayImage.value?.alt ?? t('itinerary.highlightDefaultAlt', { title: props.highlight.title }))
const gallery = computed<ItineraryImage[]>(() => {
  // 有显式图库就用图库（景点与酒店等均适用，酒店 6 张图库靠这里保留）
  if (props.highlight.gallery?.length && !imageFailed.value) return props.highlight.gallery
  const image = displayImage.value
  return image ? [image] : []
})

/** 有图可看即可点开相册；非景点无图项保持普通展示 */
const clickable = computed(() => gallery.value.length > 0)

function openGallery() {
  galleryRef.value?.open()
}
</script>

<template>
  <div
    class="itinerary-highlight"
    :class="{ 'is-compact': compact, 'is-sight-card': isFeatureCard && !compact, 'has-photo': showImage, 'is-clickable': clickable }"
    :role="clickable ? 'button' : undefined"
    :tabindex="clickable ? 0 : undefined"
    :aria-label="clickable ? t('itinerary.highlightGallery', { title: highlight.title, count: gallery.length }) : undefined"
    @click="openGallery"
    @keydown.enter.prevent="openGallery"
    @keydown.space.prevent="openGallery"
  >
    <div v-if="showImage" class="highlight-visual">
      <img
        :src="displayImage?.src"
        :alt="imageAlt"
        :width="displayImage?.width ?? 390"
        :height="displayImage?.height ?? 258"
        :style="displayImage?.position ? { objectPosition: displayImage.position } : undefined"
        loading="lazy"
        decoding="async"
        @error="imageFailed = true"
      >
      <span v-if="compact" class="highlight-caption">{{ highlight.title }}</span>
    </div>
    <div v-else class="highlight-visual highlight-visual--icon">
      <TimelineIcon :kind="highlight.kind" />
    </div>
    <div v-if="!compact" class="highlight-copy">
      <div class="highlight-heading">
        <div class="highlight-title-row">
          <h5>{{ highlight.title }}</h5>
          <svg v-if="isFeatureCard && clickable" class="highlight-chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 3 5 5-5 5" /></svg>
        </div>
        <span v-if="highlight.category" class="highlight-category">{{ highlight.category }}</span>
      </div>
      <div v-if="highlight.description || highlight.stats?.length || highlight.notes?.length" class="highlight-details">
        <p v-if="highlight.description"><span v-if="isSight" class="highlight-desc-label">{{ t('itinerary.descriptionLabel') }}</span>{{ highlight.description }}</p>
        <dl v-if="highlight.stats?.length" class="highlight-stats">
          <div v-for="item in highlight.stats" :key="item.k">
            <dt>{{ item.k }}</dt>
            <dd>{{ item.v }}</dd>
          </div>
        </dl>
        <ol v-if="highlight.notes?.length" class="highlight-notes">
          <li v-for="(note, index) in highlight.notes" :key="index">{{ note }}</li>
        </ol>
      </div>
    </div>
  </div>
  <HighlightGallery v-if="clickable" ref="galleryRef" :images="gallery" :title="highlight.title" />
</template>
