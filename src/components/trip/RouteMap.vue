<script setup lang="ts">
import { computed } from 'vue'
import { useTripData } from '@/composables/useTripData'
import type { RouteNode } from '@/data/types'
import { t } from '@/i18n'

/** interactive：总览里使用——裁掉上下留白，节点可点击 / 键盘聚焦跳到对应日（P1-8） */
const props = withDefaults(defineProps<{ interactive?: boolean }>(), { interactive: false })
const emit = defineEmits<{ select: [dayId: string] }>()

const { trip, routeDiagram, days } = useTripData()
const routeNodes = computed(() => routeDiagram.value?.nodes ?? [])
const routePath = computed(() => routeDiagram.value?.path ?? '')
const regions = computed(() => routeDiagram.value?.regions ?? [])
const boundaries = computed(() => routeDiagram.value?.boundaries ?? [])
const routeColor = computed(() => regions.value[0]?.color ?? 'currentColor')
const color = (region: RouteNode['region']) => regions.value.find(item => item.id === region)?.color ?? 'currentColor'
const radius = (variant: RouteNode['variant']) =>
  variant === 'start' || variant === 'end' ? 6.5 : variant === 'solid' ? 5.5 : 5
const strokeWidth = (variant: RouteNode['variant']) =>
  variant === 'start' || variant === 'end' ? 2.4 : 2
const isEndpoint = (variant: RouteNode['variant']) => variant === 'start' || variant === 'end'

const viewBox = computed(() => (props.interactive ? '0 36 1000 256' : '0 0 1000 320'))
const dayIdOf = (label: string) => days.value.find(day => day.label === label)?.id ?? ''
const hitWidth = computed(() => {
  const xs = routeNodes.value.map(node => node.x)
  if (xs.length < 2) return 80
  const minGap = Math.min(...xs.slice(1).map((x, index) => x - xs[index]!))
  return Math.max(44, Math.min(90, minGap - 4))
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
    v-if="routeDiagram"
    :viewBox="viewBox"
    :role="interactive ? 'group' : 'img'"
    :aria-label="t('overview.mapAria', { start: trip.start, end: trip.end, days: trip.days }) + (interactive ? t('overview.mapAriaInteractive') : '')"
    :class="{ 'is-interactive': interactive }"
  >
    <!-- 区域标签与分界线 -->
    <text v-for="region in regions" :key="`region-${region.id}`" :x="region.x" y="56" font-size="11" letter-spacing="4" :fill="region.color" font-family="sans-serif">{{ region.label }}</text>
    <line v-for="(region, index) in regions" :key="`region-line-${region.id}`" :x1="region.x" y1="70" :x2="region.endX" y2="70" :stroke="region.color" :stroke-opacity="index === 0 ? 0.18 : 0.2" stroke-width="1" />
    <line v-for="boundary in boundaries" :key="boundary" :x1="boundary" y1="84" :x2="boundary" y2="292" stroke="#8b8378" stroke-opacity="0.35" stroke-width="1" stroke-dasharray="3 5" />

    <!-- 引线 -->
    <g fill="none">
      <line
        v-for="node in routeNodes"
        :key="`lead-${node.day}`"
        :x1="node.x"
        :y1="node.y + 7"
        :x2="node.x"
        y2="240"
        :stroke="color(node.region)"
        :stroke-opacity="node.region === regions[0]?.id ? 0.22 : 0.25"
        stroke-width="1"
      />
    </g>

    <!-- 主曲线：底层做光晕 -->
    <path :d="routePath" fill="none" :stroke="routeColor" stroke-opacity="0.1" stroke-width="9" stroke-linecap="round" />
    <path :d="routePath" fill="none" :stroke="routeColor" stroke-width="2" stroke-linecap="round" />

    <!-- 节点 -->
    <g font-family="sans-serif" text-anchor="middle">
      <circle
        v-for="node in routeNodes"
        :key="`dot-${node.day}`"
        :cx="node.x"
        :cy="node.y"
        :r="radius(node.variant)"
        :fill="node.variant === 'solid' ? color(node.region) : '#faf7f2'"
        :stroke="node.variant === 'solid' ? 'none' : color(node.region)"
        :stroke-width="node.variant === 'solid' ? 0 : strokeWidth(node.variant)"
      />
      <text
        v-for="node in routeNodes"
        :key="`day-${node.day}`"
        :x="node.x"
        :y="node.y - 13"
        font-size="9.5"
        letter-spacing="1"
        :fill="color(node.region)"
      >{{ node.day }}</text>
      <text
        v-for="node in routeNodes"
        :key="`name-${node.day}`"
        :x="node.x"
        y="258"
        :font-size="isEndpoint(node.variant) ? 14.5 : 13.5"
        :font-weight="isEndpoint(node.variant) ? 600 : 400"
        fill="#1b1a17"
      >{{ node.name }}</text>
      <text
        v-for="node in routeNodes"
        :key="`sub-${node.day}`"
        :x="node.x"
        y="277"
        font-size="10.5"
        fill="#8b8378"
      >{{ node.sub }}</text>
    </g>

    <!-- 点击热区：整列（日序、节点、地名）都可点，键盘 Tab 可达 -->
    <g v-if="interactive" class="map-hits">
      <a
        v-for="node in routeNodes"
        :key="`hit-${node.day}`"
        class="map-hit"
        :href="`#${dayIdOf(node.day)}`"
        :aria-label="t('overview.mapNodeAria', { label: `${node.day} ${node.name}${node.sub ? `（${node.sub}）` : ''}` })"
        @click="onSelect($event, node.day)"
      >
        <rect :x="node.x - hitWidth / 2" :y="node.y - 30" :width="hitWidth" :height="290 - node.y + 30" rx="10" />
      </a>
    </g>
  </svg>
</template>
