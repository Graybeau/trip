<script setup lang="ts">
import { computed } from 'vue'
import type { DayPlan } from '@/data/types'
import { buildTimeline, itineraryCopy } from '@/data/itinerary'
import ItineraryHighlight from './ItineraryHighlight.vue'
import CollapseTransition from './CollapseTransition.vue'
import TimelineIcon from './TimelineIcon.vue'
import { t } from '@/i18n'

const NO_STAY = new Set(['无', '無', 'None', 'none', 'N/A'])

const props = defineProps<{
  day: DayPlan
  expanded: boolean
}>()

const emit = defineEmits<{ 'update:expanded': [value: boolean] }>()

const events = computed(() => buildTimeline(props.day))
const previewHighlights = computed(() => {
  // 收起态预览：展示当日全部景点；有图优先排前，便于横向滚动浏览。
  const sights = events.value
    .filter(event => event.kind === 'sight')
    .flatMap(event => event.highlights ?? [])
    .filter(highlight => highlight.kind === 'sight')
  return [...sights.filter(item => item.image), ...sights.filter(item => !item.image)]
})
const routeTitle = computed(() => {
  // 箭头两侧不留空格：拉萨→雅鲁藏布→…
  if (props.day.title?.trim()) return props.day.title.trim().replace(/\s*→\s*/g, '→')
  if (props.day.opening?.kind === 'gather') return props.day.stops.join(' - ') + (props.day.suffix ?? '')
  return props.day.overview.segment.replaceAll(' → ', ' - ')
})
/** P1-9：收起态也能看到当日海拔 / 住宿 / 关键词 */
const meta = computed(() => {
  const overview = props.day.overview
  const stay = overview.stay?.trim()
  return {
    altitude: overview.altitude?.trim() ?? '',
    // 「无住宿」占位：简中源 / zh-TW（OpenCC）/ en overlay 三种写法
    stay: stay && !NO_STAY.has(stay) ? stay : '',
    keyword: overview.keyword?.trim() ?? '',
  }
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
      <div class="day-heading__main">
        <h4 :id="`${day.id}-title`">{{ routeTitle }}</h4>
        <ul v-if="meta.altitude || meta.stay || meta.keyword" class="day-meta" :aria-label="t('itinerary.dayMetaAria')">
          <li v-if="meta.altitude" class="day-meta__item day-meta__item--alt">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 20l6-12 4 7 3-5 5 10H3" /></svg>
            <span class="sr-only">{{ t('itinerary.altitudeSr') }}</span>{{ meta.altitude }}
          </li>
          <li v-if="meta.stay" class="day-meta__item day-meta__item--stay">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 18V7 M21 18v-7H3 M3 15h18 M7 11V8h4v3 M3 18v3 M21 18v3" /></svg>
            <span class="sr-only">{{ t('itinerary.staySr') }}</span>{{ meta.stay }}
          </li>
          <li v-if="meta.keyword" class="day-meta__item day-meta__item--kw">
            <span class="sr-only">{{ t('itinerary.keywordSr') }}</span>{{ meta.keyword }}
          </li>
        </ul>
      </div>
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
            <span class="timeline-icon"><TimelineIcon :kind="event.kind" /></span>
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
              <div v-if="event.showChips" class="chips">
                <span v-for="chip in day.chips" :key="chip.text" class="chip" :class="{ 'chip--hi': chip.hi }">{{ chip.text }}</span>
              </div>
              <p v-if="event.description" class="timeline-description">{{ event.description }}</p>
            </div>
          </li>
        </ol>
      </div>
    </CollapseTransition>
  </article>
</template>
