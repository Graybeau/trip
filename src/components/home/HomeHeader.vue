<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { RouterLink } from 'vue-router'
import BrandMark from '@/components/BrandMark.vue'
import { consultEntryLabel } from '@/composables/useConsult'
import { consultTarget, dayTarget, featuredTrip, hasRoutes, routeCards, showRouteChips, startHomeConsult } from '@/data/home'
import { scenerySlides } from '@/data/scenery'

/** stuck：首屏底边到达导航底时，导航从透明白字淡入为 56px 纸色吸顶条（200ms 交叉淡化，往回滚同样淡出）。 */
defineProps<{ stuck: boolean }>()

const emit = defineEmits<{
  select: [index: number]
  overlay: [open: boolean]
}>()

// 只有 1 条路线，收藏先隐藏。H-P1-15：结果直接进详情页对应日；「首屏预览」只切换轮播。
const dialog = ref<HTMLDialogElement | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)
const query = ref('')

const keyword = computed(() => query.value.trim().toLocaleLowerCase())

/** P1-4：路线在前——匹配标题 / 简介 / 起止 / 地区 / slug；空查询列出全部路线 */
const routeResults = computed(() => routeCards.filter(route => {
  if (!keyword.value) return true
  return [route.title, route.desc, route.start, route.end, route.hero?.region ?? '', route.slug]
    .join(' ').toLocaleLowerCase().includes(keyword.value)
}))

const results = computed(() => {
  const keyword = query.value.trim().toLocaleLowerCase()
  return scenerySlides.map((slide, index) => ({ slide, index })).filter(({ slide }) => {
    if (!keyword) return true
    return [
      ...slide.presentation.titleLines,
      slide.englishName,
      slide.presentation.region,
      slide.route.title,
      slide.dayId,
      slide.presentation.lede,
    ].join(' ').toLocaleLowerCase().includes(keyword)
  })
})

async function openDialog() {
  query.value = ''
  await nextTick()
  if (!dialog.value || dialog.value.open) return
  dialog.value.showModal()
  emit('overlay', true)
  await nextTick()
  if (dialog.value?.open) searchInput.value?.focus()
}

function closeDialog() {
  dialog.value?.close()
}

function selectScenery(index: number) {
  emit('select', index)
  closeDialog()
}
</script>

<template>
  <header class="site-header" :class="{ 'is-stuck': stuck }">
    <div class="container site-header-inner">
      <BrandMark />

      <nav class="header-nav" aria-label="首页导航">
        <a class="header-link" href="#route-list">旅行路线</a>
        <!-- P0-1：有 consultHref 才是「预约咨询」外链；否则「咨询行程」→ 复制咨询信息并进详情页费用区 -->
        <template v-if="hasRoutes">
          <a v-if="featuredTrip.consultHref" class="header-consult" :href="featuredTrip.consultHref" target="_blank" rel="noopener noreferrer">{{ consultEntryLabel(featuredTrip.consultHref) }}</a>
          <RouterLink v-else class="header-consult" :to="consultTarget()" @click="startHomeConsult()">{{ consultEntryLabel(featuredTrip.consultHref) }}</RouterLink>
        </template>
        <button
          v-if="scenerySlides.length"
          class="header-icon"
          type="button"
          aria-label="搜索路线与风景"
          aria-haspopup="dialog"
          aria-controls="hero-explore-dialog"
          @click="openDialog"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" focusable="false">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 4.5 4.5" />
          </svg>
        </button>
      </nav>
    </div>
  </header>

  <dialog
    id="hero-explore-dialog"
    ref="dialog"
    class="explore-dialog"
    aria-labelledby="hero-explore-heading"
    @close="emit('overlay', false)"
  >
    <div class="explore-dialog-content">
      <div class="explore-dialog-heading">
        <div>
          <h2 id="hero-explore-heading">搜索路线与风景</h2>
        </div>
        <button class="dialog-close" type="button" aria-label="关闭搜索" @click="closeDialog">×</button>
      </div>

      <label class="search-field">
        <span class="sr-only">搜索路线、风景、地区或第几天</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" focusable="false">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m15.5 15.5 4.5 4.5" />
        </svg>
        <input
          ref="searchInput"
          v-model="query"
          type="search"
          placeholder="如：措美、墨脱、丹巴、D6"
          enterkeyhint="search"
          autocomplete="off"
        />
      </label>

      <div class="explore-results" aria-live="polite" aria-atomic="false">
        <!-- P1-4：路线结果在前，整行进入 /trip/{slug}；风景结果在下，保留跳日 + 首屏预览 -->
        <template v-if="routeResults.length">
          <p class="explore-group-label" id="explore-routes-label">路线</p>
          <div v-for="route in routeResults" :key="`route-${route.slug}`" class="explore-result explore-result--route" :data-route-slug="route.slug">
            <RouterLink class="explore-result-main" :to="{ name: 'trip-detail', params: { slug: route.slug } }" @click="closeDialog">
              <img v-if="route.hero?.cover.src" v-img-skeleton.self :src="route.hero.cover.src" alt="" width="82" height="64" loading="lazy" :style="{ objectPosition: route.hero.cover.position }" />
              <span>
                <small>{{ route.start }} → {{ route.end }} · {{ route.days }} 天 {{ route.nights }} 晚<template v-if="route.hero?.region"> · {{ route.hero.region }}</template></small>
                <strong>{{ route.title }}</strong>
                <em>看完整 {{ route.days }} 天行程 →</em>
              </span>
            </RouterLink>
          </div>
        </template>
        <p v-if="results.length" class="explore-group-label" id="explore-scenery-label">沿途风景</p>
        <div v-for="{ slide, index } in results" :key="slide.id" class="explore-result">
          <RouterLink class="explore-result-main" :to="dayTarget(slide.dayId, slide.route.slug)" @click="closeDialog">
            <img v-img-skeleton.self :src="slide.thumbnail" alt="" width="82" height="64" loading="lazy" />
            <span>
              <!-- P2-3：风景行标所属路线（DS .chip 描边款）；读屏读「所属路线：x」，路线行不加 -->
              <span class="explore-result-meta">
                <span v-if="showRouteChips" class="chip explore-route-chip" aria-hidden="true">{{ slide.route.shortLabel }}</span>
                <span v-if="showRouteChips" class="sr-only">所属路线：{{ slide.route.shortLabel }}</span>
                <small><template v-if="slide.dayId">{{ slide.dayId.toUpperCase() }} · </template>{{ slide.presentation.region }}</small>
              </span>
              <strong>{{ slide.presentation.titleLines.join(' · ') }}</strong>
              <em>{{ slide.dayId ? `看 ${slide.dayId.toUpperCase()} 安排` : '看完整行程' }} →</em>
            </span>
          </RouterLink>
          <button class="explore-result-preview" type="button" :aria-label="`在首屏预览：${slide.presentation.titleLines[0]}`" @click="selectScenery(index)">首屏预览</button>
        </div>
        <p v-if="!results.length && !routeResults.length" class="empty-results">没有找到路线或风景，换个词试试。</p>
      </div>

      <RouterLink
        v-if="hasRoutes && !keyword"
        class="dialog-route"
        :to="{ name: 'trip-detail', params: { slug: featuredTrip.slug } }"
        @click="closeDialog"
      >
        <span>看完整 {{ featuredTrip.days }} 天行程</span><span aria-hidden="true">→</span>
      </RouterLink>
    </div>
  </dialog>
</template>
