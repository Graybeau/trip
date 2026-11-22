<script setup lang="ts">
import { computed } from 'vue'
import type { DayPlan } from '@/data/types'
import { buildTimeline, itineraryCopy } from '@/data/itinerary'
import ItineraryHighlight from './ItineraryHighlight.vue'
import CollapseTransition from './CollapseTransition.vue'
import { timelineIconByKind } from '@/data/timelineIcons'

const props = defineProps<{
  day: DayPlan
  expanded: boolean
}>()

const emit = defineEmits<{ 'update:expanded': [value: boolean] }>()

const events = computed(() => buildTimeline(props.day))
/** 收起态预览放全部景点：无图景点由 ItineraryHighlight 用统一占位图兜底，不再隐藏 */
const previewHighlights = computed(() => events.value
  .filter(event => event.kind === 'sight')
  .flatMap(event => event.highlights ?? [])
  .filter(highlight => highlight.kind === 'sight'))
const routeTitle = computed(() => {
  // 箭头两侧不留空格：拉萨→雅鲁藏布→…
  if (props.day.title?.trim()) return props.day.title.trim().replace(/\s*→\s*/g, '→')
  if (props.day.opening?.kind === 'gather') return props.day.stops.join(' - ') + (props.day.suffix ?? '')
  return props.day.overview.segment.replaceAll(' → ', ' - ')
})

function toggle() {
  emit('update:expanded', !props.expanded)
}
</script>

<template>
  <article :id="day.id" class="day" :class="{ 'is-expanded': expanded }">
    <!-- 整行可点：按钮负责键盘与读屏，点击事件冒泡到这一行统一处理 -->
    <div class="day-heading" @click="toggle">
      <span class="day-badge">{{ day.label }}</span>
      <h4 :id="`${day.id}-title`">{{ routeTitle }}</h4>
      <button
        class="day-toggle"
        type="button"
        :aria-expanded="expanded"
        :aria-controls="`${day.id}-panel`"
        :aria-label="`${expanded ? itineraryCopy.collapse : itineraryCopy.expand}${day.label} ${routeTitle}`"
      >
        <span>{{ expanded ? itineraryCopy.collapse : itineraryCopy.expand }}</span>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 6 5 5 5-5" /></svg>
      </button>
    </div>

    <CollapseTransition>
      <div v-if="previewHighlights.length" v-show="!expanded" class="day-previews" role="group" :aria-label="itineraryCopy.previewLabel">
        <div class="day-previews-track">
          <ItineraryHighlight v-for="highlight in previewHighlights" :key="highlight.title" :highlight="highlight" compact />
        </div>
      </div>
    </CollapseTransition>

    <CollapseTransition>
      <div v-show="expanded" :id="`${day.id}-panel`" class="day-panel" role="region" :aria-labelledby="`${day.id}-title`">
        <ol class="day-timeline" :aria-label="itineraryCopy.timelineLabel">
          <li v-for="(event, index) in events" :key="`${event.kind}-${index}`" class="timeline-event">
            <span class="timeline-icon" :class="`is-${event.kind}`" aria-hidden="true">
              <img :src="timelineIconByKind[event.kind]" alt="" width="28" height="28" loading="lazy" decoding="async">
            </span>
            <div class="timeline-content">
              <h5 class="timeline-title">{{ event.title }}</h5>
              <ul v-if="event.highlights?.length" class="timeline-highlights" :aria-label="event.title">
                <li v-for="highlight in event.highlights" :key="highlight.title">
                  <ItineraryHighlight :highlight="highlight" />
                </li>
              </ul>
              <ul v-if="event.lines" class="timeline-lines">
                <li v-for="line in event.lines" :key="line">{{ line }}</li>
              </ul>
              <p v-if="event.description" class="timeline-description">{{ event.description }}</p>
            </div>
          </li>
        </ol>
      </div>
    </CollapseTransition>
  </article>
</template>
