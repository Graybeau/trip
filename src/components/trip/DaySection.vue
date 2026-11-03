<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTripData } from '@/composables/useTripData'
import { itineraryCopy } from '@/data/itinerary'
import { anchorOffsetFor, prefersReducedMotion, scrollToId } from '@/composables/useScroll'
import { useScrollSpy } from '@/composables/useScrollSpy'
import { dayJumpRequest } from '@/composables/useDayJump'
import DayTimeline from './DayTimeline.vue'
import { t } from '@/i18n'

const { days, trip, routeDiagram } = useTripData()
const route = useRoute()

const expandedMap = reactive<Record<string, boolean>>({})

function resetExpanded() {
  for (const key of Object.keys(expandedMap)) delete expandedMap[key]
  days.value.forEach((day, index) => {
    expandedMap[day.id] = index === 0
  })
}

watch(() => days.value.map(day => day.id).join('|'), resetExpanded, { immediate: true })

/** P1-9：全部展开 / 全部收起 */
const allExpanded = computed(() => days.value.length > 0 && days.value.every(day => expandedMap[day.id]))
function toggleAll() {
  const next = !allExpanded.value
  days.value.forEach(day => { expandedMap[day.id] = next })
}

/** P1-10：天数快速跳转（PC 左侧吸附竖条 / 移动端顶部横向条），名称取路线图节点 */
const jumpItems = computed(() => days.value.map(day => {
  const node = routeDiagram.value?.nodes.find(item => item.day === day.label)
  const name = node?.name ?? day.stops[day.stops.length - 1] ?? ''
  return { id: day.id, label: day.label, name }
}))

const activeDay = ref('')
const jumpList = ref<HTMLElement | null>(null)

/**
 * P2-16：IntersectionObserver 判定当前天。
 * 判定线 = 日卡自身的锚点偏移（移动端含天数条）+ 24，与 scrollToId 落点一致；
 * 第一天顶部进入视口上 60% 时提前高亮 D1。
 */
const spiedDay = useScrollSpy(() => days.value.map(day => day.id), {
  line: first => anchorOffsetFor(first) + 24,
  leadRatio: 0.6,
})
watch(spiedDay, id => { activeDay.value = id }, { immediate: true })

/**
 * 横向条：当前天居中，等价 scrollIntoView({ inline: 'center', block: 'nearest' })。
 * 不直接调 scrollIntoView：它会连带视口参与滚动，iOS Safari / Chrome 上会打断点击日芯片后
 * scrollToId 正在进行的平滑纵向滚动；这里只动容器 scrollLeft。
 * 用 rect 差值而非 offsetLeft——.day-jump 是 sticky（定位祖先）且带 padding-inline，offsetLeft 会多算内边距。
 */
watch(activeDay, async id => {
  await nextTick()
  const list = jumpList.value
  const link = list?.querySelector<HTMLElement>(`[data-day="${id}"]`)
  if (!list || !link || list.scrollWidth <= list.clientWidth) return
  const delta = link.getBoundingClientRect().left - list.getBoundingClientRect().left
  const target = list.scrollLeft + delta - (list.clientWidth - link.offsetWidth) / 2
  const max = list.scrollWidth - list.clientWidth
  list.scrollTo({ left: Math.min(max, Math.max(0, target)), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
})

async function jumpToDay(id: string, updateHash = true) {
  if (!days.value.some(day => day.id === id)) return
  expandedMap[id] = true
  if (updateHash) history.replaceState(history.state, '', `#${id}`)
  await nextTick()
  scrollToId(id)
  activeDay.value = id
}

function onJumpClick(event: MouseEvent, id: string) {
  event.preventDefault()
  void jumpToDay(id)
}

watch(dayJumpRequest, request => { if (request) void jumpToDay(request.id) })

async function openHashDay(scroll = true) {
  const hash = route.hash.replace(/^#/, '')
  if (!hash) return
  const match = days.value.find(day => day.id === hash)
  if (!match) return
  expandedMap[match.id] = true
  if (!scroll) return
  await nextTick()
  scrollToId(match.id)
}

// 首次挂载只展开对应天，不强制滚动（刷新时避免自动滚）
onMounted(() => { void openHashDay(false) })
watch(() => route.hash, () => { void openHashDay(true) })
</script>

<template>
  <section id="days" class="days">
    <div class="wrap">
      <div v-reveal class="eyebrow">{{ itineraryCopy.eyebrow }}</div>
      <h2 v-reveal="60">{{ itineraryCopy.title }}</h2>
      <div class="days-layout">
        <nav class="day-jump" :aria-label="t('itinerary.jumpAria')">
          <ol ref="jumpList" class="day-jump__list">
            <li v-for="item in jumpItems" :key="item.id">
              <a
                class="day-jump__link"
                :class="{ 'is-active': activeDay === item.id }"
                :href="`#${item.id}`"
                :data-day="item.id"
                :aria-current="activeDay === item.id ? 'location' : undefined"
                :aria-label="`${item.label} ${item.name}`"
                @click="onJumpClick($event, item.id)"
              ><b>{{ item.label }}</b><span>{{ item.name }}</span></a>
            </li>
          </ol>
        </nav>

        <div class="itinerary-card">
          <div v-reveal="90" class="itinerary-heading">
            <div>
              <h3>{{ t('itinerary.heading', { days: trip.days, nights: trip.nights }) }}</h3>
              <p class="itinerary-heading__hint">{{ itineraryCopy.instruction }}</p>
            </div>
            <button class="itinerary-toggle-all" type="button" @click="toggleAll">
              {{ allExpanded ? t('itinerary.collapseAll') : t('itinerary.expandAll') }}
            </button>
          </div>
          <DayTimeline
            v-for="day in days"
            :key="day.id"
            :day="day"
            v-model:expanded="expandedMap[day.id]"
          />
        </div>
      </div>
    </div>
  </section>
</template>
