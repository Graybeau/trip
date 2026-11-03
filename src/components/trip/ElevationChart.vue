<script setup lang="ts">
import { computed } from 'vue'
import { useTripData } from '@/composables/useTripData'
import type { ElevationPoint } from '@/data/types'
import { t } from '@/i18n'

/** interactive：总览里使用——裁掉留白、强调最高点、每个夜宿点可点击跳到当天（P1-8） */
const props = withDefaults(defineProps<{ interactive?: boolean }>(), { interactive: false })
const emit = defineEmits<{ select: [dayId: string] }>()

const { trip, routeDiagram, elevation, days } = useTripData()
const elevationPoints = computed(() => elevation.value?.points ?? [])
const elevationPath = computed(() => elevation.value?.path ?? '')
const elevationArea = computed(() => elevation.value?.area ?? '')
const peak = computed(() => elevation.value?.peak)
const regions = computed(() => routeDiagram.value?.regions ?? [])
const profileColor = computed(() => regions.value[0]?.color ?? 'currentColor')
const stroke = (point: ElevationPoint) => regions.value.find(region => region.id === point.region)?.color ?? 'currentColor'
const gridY = [226, 177, 128, 79]

const viewBox = computed(() => (props.interactive ? '0 22 1000 274' : '0 0 1000 310'))
const dayIdOf = (label: string) => days.value.find(day => day.label === label)?.id ?? ''
/** 最高点标签做成陶土色小胶囊；按字符估宽（中文约 1em，数字与空格约 0.6em） */
const peakPill = computed(() => {
  const value = peak.value
  if (!value) return null
  const size = 12
  const width = [...value.label].reduce((sum, char) => sum + (/[\u4e00-\u9fff]/.test(char) ? size : size * 0.62), 0) + size * 1.3 + 20
  const flip = value.x + 12 + width > 990
  return { width, x: flip ? value.x - 12 - width : value.x + 12, y: value.y - 24, size }
})
function onSelect(event: MouseEvent, label: string) {
  const id = dayIdOf(label)
  if (!id) return
  event.preventDefault()
  emit('select', id)
}
</script>

<template>
  <svg
    v-if="elevation"
    :viewBox="viewBox"
    :role="interactive ? 'group' : 'img'"
    :aria-label="t('overview.chartAria', { days: trip.days }) + (peak ? t('overview.chartPeak', { label: peak.label }) : '') + (interactive ? t('overview.chartAriaInteractive') : '')"
    :class="{ 'is-interactive': interactive }"
  >
    <defs>
      <linearGradient id="elevation-fill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" :stop-color="profileColor" stop-opacity="0.22" />
        <stop offset="100%" :stop-color="profileColor" stop-opacity="0.02" />
      </linearGradient>
    </defs>

    <!-- 网格 -->
    <g stroke="#e3d9ca" stroke-width="1">
      <line v-for="y in gridY" :key="y" x1="60" :y1="y" x2="960" :y2="y" />
    </g>

    <!-- 面积与曲线 -->
    <path :d="elevationArea" fill="url(#elevation-fill)" />
    <path :d="elevationPath" fill="none" :stroke="profileColor" stroke-width="2" stroke-linejoin="round" />

    <!-- 最高点标注 -->
    <g v-if="peak && interactive && peakPill" class="elev-peak">
      <line :x1="peak.x" :y1="peak.y" :x2="peak.x" :y2="peak.endY" :stroke="profileColor" stroke-width="1" stroke-dasharray="3 4" stroke-opacity="0.6" />
      <circle :cx="peak.x" :cy="peak.y" r="9" :fill="profileColor" fill-opacity="0.16" />
      <circle :cx="peak.x" :cy="peak.y" r="4" :fill="profileColor" />
      <rect :x="peakPill.x" :y="peakPill.y" :width="peakPill.width" height="22" rx="11" :fill="profileColor" />
      <text :x="peakPill.x + 10" :y="peakPill.y + 15" font-family="sans-serif" :font-size="peakPill.size" font-weight="600" fill="#faf7f2">▲ {{ peak.label }}</text>
    </g>
    <g v-else-if="peak">
      <line :x1="peak.x" :y1="peak.y" :x2="peak.x" :y2="peak.endY" :stroke="profileColor" stroke-width="1" stroke-dasharray="3 4" stroke-opacity="0.5" />
      <circle :cx="peak.x" :cy="peak.y" r="3" :fill="profileColor" />
      <text :x="peak.x + 10" :y="peak.y - 6" font-family="sans-serif" font-size="10" :fill="profileColor">{{ peak.label }}</text>
    </g>

    <!-- 夜宿点 -->
    <g font-family="sans-serif" text-anchor="middle">
      <circle
        v-for="point in elevationPoints"
        :key="`dot-${point.day}`"
        :cx="point.x"
        :cy="point.y"
        :r="point.lowest ? 5 : 4.5"
        :fill="point.lowest ? stroke(point) : '#fffdf9'"
        :stroke="point.lowest ? 'none' : stroke(point)"
        :stroke-width="point.lowest ? 0 : 2"
      />
      <text
        v-for="point in elevationPoints"
        :key="`alt-${point.day}`"
        :x="point.x"
        :y="point.lowest ? point.y + 19 : point.y - 11"
        font-size="9.5"
        :fill="point.lowest ? stroke(point) : '#46423b'"
      >{{ point.altitude }}</text>
      <text
        v-for="point in elevationPoints"
        :key="`day-${point.day}`"
        :x="point.x"
        y="282"
        font-size="9.5"
        fill="#8b8378"
      >{{ point.day }}</text>
    </g>

    <g v-if="interactive" class="map-hits">
      <a
        v-for="point in elevationPoints"
        :key="`hit-${point.day}`"
        class="map-hit"
        :href="`#${dayIdOf(point.day)}`"
        :aria-label="t('overview.chartPointAria', { day: point.day, altitude: point.altitude })"
        @click="onSelect($event, point.day)"
      >
        <rect :x="point.x - 34" :y="point.y - 28" width="68" :height="292 - point.y + 28" rx="10" />
      </a>
    </g>
  </svg>
</template>
