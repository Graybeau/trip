<script setup lang="ts">
import { computed, ref } from 'vue'
import type { DayHighlight } from '@/data/itinerary'
import type { ItineraryImage } from '@/data/types'
import HighlightGallery from './HighlightGallery.vue'
import TimelineIcon from './TimelineIcon.vue'
import { t } from '@/i18n'

const props = defineProps<{ highlight: DayHighlight; compact?: boolean }>()
const imageFailed = ref(false)
const galleryRef = ref<InstanceType<typeof HighlightGallery> | null>(null)
const placeholderSrc = '/assets/img/itinerary/trip-scenic-placeholder.webp'
const usesScenicPlaceholder = computed(() => props.highlight.kind === 'sight')
const showImage = computed(() => usesScenicPlaceholder.value || Boolean(props.highlight.image && !imageFailed.value))
const imageSrc = computed(() => imageFailed.value ? placeholderSrc : (props.highlight.image?.src ?? placeholderSrc))
const imageAlt = computed(() => props.highlight.image?.alt ?? t('itinerary.highlightDefaultAlt', { title: props.highlight.title }))
const isPlaceholder = computed(() => usesScenicPlaceholder.value && (!props.highlight.image || imageFailed.value))
const hasPhoto = computed(() => usesScenicPlaceholder.value || Boolean(props.highlight.image && !imageFailed.value))
const gallery = computed<ItineraryImage[]>(() => {
  if (props.highlight.gallery?.length) return props.highlight.gallery
  return props.highlight.image ? [props.highlight.image] : []
})

function openGallery() {
  galleryRef.value?.open()
}
</script>

<template>
<div
  class="itinerary-highlight"
  :class="{ 'is-compact': compact, 'has-photo': hasPhoto && !isPlaceholder, 'is-placeholder': isPlaceholder, 'is-clickable': gallery.length }"
  :role="gallery.length ? 'button' : undefined"
  :tabindex="gallery.length ? 0 : undefined"
  :aria-label="gallery.length ? t('itinerary.highlightGallery', { title: highlight.title, count: gallery.length }) : undefined"
  @click="openGallery"
  @keydown.enter.prevent="openGallery"
  @keydown.space.prevent="openGallery"
>
    <div class="highlight-visual">
      <img
 v-if="showImage"
 :src="imageSrc"
 :alt="imageAlt"
 :width="highlight.image?.width ?? 390"
 :height="highlight.image?.height ?? 258"
 :style="highlight.image?.position ? { objectPosition: highlight.image.position } : undefined"
        loading="lazy"
        decoding="async"
        @error="imageFailed = true"
      >
<TimelineIcon v-else :kind="highlight.kind" />
      <span v-if="compact" class="highlight-caption">{{ highlight.title }}</span>
    </div>
    <div v-if="!compact" class="highlight-copy">
      <h5>{{ highlight.title }}</h5>
      <span class="highlight-category">{{ highlight.category }}</span>
      <p>{{ highlight.description }}</p>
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
<span v-else-if="isPlaceholder" class="highlight-compact-category">{{ highlight.category }}</span>
  </div>
  <HighlightGallery ref="galleryRef" :images="gallery" :title="highlight.title" />
</template>
