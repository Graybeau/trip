<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTripData } from '@/composables/useTripData'
import { itineraryCopy } from '@/data/itinerary'
import { anchorOffsetFor, prefersReducedMotion, scrollToId } from '@/composables/useScroll'
import { useScrollSpy } from '@/composables/useScrollSpy'
import { dayJumpRequest } from '@/composables/useDayJump'
import DayTimeline from './DayTimeline.vue'
import SectionIcon from './SectionIcon.vue'
import RouteSwitch from './RouteSwitch.vue'
import VariantMenu from './VariantMenu.vue'
import { useRouteVariants } from '@/composables/useRouteVariants'
import { toggleVariantMenu, variantMenu, VARIANT_MENU_ID } from '@/composables/useVariantMenu'
import { t } from '@/i18n'

const { days, trip, routeDiagram } = useTripData()
const route = useRoute()
/** 有 A/B…N 线配对时：左栏 / 天数条显示当前线并可换线；单线路线整块不渲染 */
const { current: currentVariant, enabled: hasVariants, hasOverview } = useRouteVariants()
const variantAria = computed(() => currentVariant.value
  ? t('trip.routeVariantTriggerAria', { label: currentVariant.value.label, note: currentVariant.value.note })
  : '')
function onVariantTrigger(event: MouseEvent) {
  toggleVariantMenu(event.currentTarget as HTMLElement, event.detail === 0)
}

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
      <div v-reveal="60" class="days-heading">
        <h2><SectionIcon name="itinerary" />{{ itineraryCopy.title }}</h2>
        <button class="itinerary-toggle-all" type="button" @click="toggleAll">
          {{ allExpanded ? t('itinerary.collapseAll') : t('itinerary.expandAll') }}
        </button>
      </div>
      <!-- 兜底：路线总览不渲染但有配对时，选择卡改挂在这里 -->
      <RouteSwitch v-if="!hasOverview" />
      <div class="days-layout">
        <nav class="day-jump" :class="{ 'day-jump--variants': hasVariants }" :aria-label="t('itinerary.jumpAria')">
          <template v-if="hasVariants && currentVariant">
            <!-- ≥1100：左栏顶部，跟着左栏一起吸顶 -->
            <div class="day-variant">
              <div class="day-variant__name">{{ currentVariant.label }}</div>
              <div class="day-variant__note">{{ currentVariant.note }}</div>
              <button
                class="day-variant__trigger"
                type="button"
                data-variant-trigger
                :aria-expanded="variantMenu.open && variantMenu.trigger?.classList.contains('day-variant__trigger') ? 'true' : 'false'"
                :aria-controls="VARIANT_MENU_ID"
                @click="onVariantTrigger"
              >{{ t('trip.routeVariantSwitch') }}<svg class="variant-caret" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
            </div>
            <!-- ≤1099：天数条最左的固定按钮 + 竖线 -->
            <button
              class="day-jump__variant"
              type="button"
              data-variant-trigger
              :aria-label="variantAria"
              :aria-expanded="variantMenu.open && variantMenu.trigger?.classList.contains('day-jump__variant') ? 'true' : 'false'"
              :aria-controls="VARIANT_MENU_ID"
              @click="onVariantTrigger"
            >{{ currentVariant.label }}<svg class="variant-caret" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
            <span class="day-jump__sep" aria-hidden="true"></span>
          </template>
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
          <h3 class="sr-only">{{ t('itinerary.heading', { days: trip.days, nights: trip.nights }) }}<template v-if="hasVariants && currentVariant">{{ ' ' }}<span class="itinerary-heading__variant">· {{ currentVariant.label }} {{ currentVariant.note }}</span></template></h3>
          <DayTimeline
            v-for="day in days"
            :key="day.id"
            :day="day"
            v-model:expanded="expandedMap[day.id]"
          />
        </div>
      </div>
    </div>
    <VariantMenu />
  </section>
</template>
