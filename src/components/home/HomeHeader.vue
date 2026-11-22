<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { RouterLink } from 'vue-router'
import BrandMark from '@/components/BrandMark.vue'
import LocaleSwitcher from '@/components/LocaleSwitcher.vue'
import { dayTarget, featuredTrip, hasRoutes, routeCards, showRouteChips } from '@/data/home'
import { tripHref } from '@/composables/shareUrl'
import { scenerySlides } from '@/data/scenery'
import { t } from '@/i18n'

/** stuck：首屏底边到达导航底时，导航从透明白字淡入为 56px 纸色吸顶条（200ms 交叉淡化，往回滚同样淡出）。 */
defineProps<{ stuck: boolean }>()

const emit = defineEmits<{
  select: [index: number]
  overlay: [open: boolean]
}>()

// 只有 1 条路线，收藏先隐藏。H-P1-15：结果直接进详情页对应日；「首屏预览」只切换轮播。
const dialog = ref<HTMLDialogElement | null>(null)
const aboutDialog = ref<HTMLDialogElement | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)
const aboutCloseButton = ref<HTMLButtonElement | null>(null)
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
    // 只匹配景点自身的文案，不匹配 route.title——否则搜「古如拉措」会把同一条路线下的
    // 所有景点都带出来（路线名里含景点名），风景结果就不再是「命中一处」。
    // 路线级命中由上面的 routeResults 单独给出。
    return [
      ...slide.presentation.titleLines,
      slide.dayLabel,
      slide.presentation.region,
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

/** 「关于我们」提示弹层：原生 dialog，打开时暂停首屏轮播，关闭后焦点归还触发按钮。 */
async function openAbout() {
  if (!aboutDialog.value || aboutDialog.value.open) return
  aboutDialog.value.showModal()
  emit('overlay', true)
  await nextTick()
  aboutCloseButton.value?.focus()
}
function closeAbout() {
  aboutDialog.value?.close()
}
</script>

<template>
  <header class="site-header" :class="{ 'is-stuck': stuck }">
    <div class="container site-header-inner">
      <BrandMark />

      <nav class="header-nav" :aria-label="t('home.navAria')">
        <a class="header-link" href="#route-list">{{ t('home.routes') }}</a>
        <!-- 关于我们：首屏次要入口，点击弹出「这一页还在路上」提示，不承载咨询/导航动作 -->
        <button
          class="header-link header-about"
          type="button"
          aria-haspopup="dialog"
          aria-controls="header-about-dialog"
          @click="openAbout"
        >{{ t('home.about') }}</button>
        <button
          v-if="scenerySlides.length"
          class="header-icon"
          type="button"
          :aria-label="t('home.search')"
          aria-haspopup="dialog"
          aria-controls="hero-explore-dialog"
          @click="openDialog"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" focusable="false">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 4.5 4.5" />
          </svg>
        </button>
        <LocaleSwitcher />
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
          <h2 id="hero-explore-heading">{{ t('home.search') }}</h2>
        </div>
        <button class="dialog-close" type="button" :aria-label="t('home.closeSearch')" @click="closeDialog">×</button>
      </div>

      <label class="search-field">
        <span class="sr-only">{{ t('home.searchSr') }}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" focusable="false">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m15.5 15.5 4.5 4.5" />
        </svg>
        <input
          ref="searchInput"
          v-model="query"
          type="search"
          :placeholder="t('home.searchPlaceholder')"
          enterkeyhint="search"
          autocomplete="off"
        />
      </label>

      <div class="explore-results" aria-live="polite" aria-atomic="false">
        <!-- P1-4：路线结果在前，整行进入 /trip/{slug}；风景结果在下，保留跳日 + 首屏预览 -->
        <template v-if="routeResults.length">
          <p class="explore-group-label" id="explore-routes-label">{{ t('home.groupRoutes') }}</p>
          <div v-for="route in routeResults" :key="`route-${route.slug}`" class="explore-result explore-result--route" :data-route-slug="route.slug">
            <RouterLink class="explore-result-main" :to="tripHref(route.slug)" @click="closeDialog">
              <img v-if="route.hero?.cover.src" v-img-skeleton.self :src="route.hero.cover.src" alt="" width="82" height="64" loading="lazy" :style="{ objectPosition: route.hero.cover.position }" />
              <span>
                <small>{{ route.start }} → {{ route.end }} · {{ t('common.daysNights', { days: route.days, nights: route.nights }) }}<template v-if="route.hero?.region"> · {{ route.hero.region }}</template></small>
                <strong>{{ route.title }}</strong>
                <em>{{ t('home.seeFullDays', { days: route.days }) }} →</em>
              </span>
            </RouterLink>
          </div>
        </template>
        <p v-if="results.length" class="explore-group-label" id="explore-scenery-label">{{ t('home.groupScenery') }}</p>
        <div v-for="{ slide, index } in results" :key="slide.id" class="explore-result">
          <RouterLink class="explore-result-main" :to="dayTarget(slide.dayId, slide.route.slug)" @click="closeDialog">
            <img v-img-skeleton.self :src="slide.thumbnail" alt="" width="82" height="64" loading="lazy" />
            <span>
              <!-- P2-3：风景行标所属路线（DS .chip 描边款）；读屏读「所属路线：x」，路线行不加 -->
              <span class="explore-result-meta">
                <span v-if="showRouteChips" class="chip explore-route-chip" aria-hidden="true">{{ slide.route.shortLabel }}</span>
                <span v-if="showRouteChips" class="sr-only">{{ t('home.routeChipSr', { label: slide.route.shortLabel }) }}</span>
                <small><template v-if="slide.dayId">{{ slide.dayId.toUpperCase() }} · </template>{{ slide.presentation.region }}</small>
              </span>
              <strong>{{ slide.presentation.titleLines.join(' · ') }}</strong>
              <em>{{ slide.dayId ? t('home.seeDay', { day: slide.dayId.toUpperCase() }) : t('home.seeFull') }} →</em>
            </span>
          </RouterLink>
          <button class="explore-result-preview" type="button" :aria-label="t('home.previewAria', { title: slide.presentation.titleLines[0] })" @click="selectScenery(index)">{{ t('home.preview') }}</button>
        </div>
        <p v-if="!results.length && !routeResults.length" class="empty-results">{{ t('home.noResults') }}</p>
      </div>

      <RouterLink
        v-if="hasRoutes && !keyword"
        class="dialog-route"
        :to="tripHref(featuredTrip.slug)"
        @click="closeDialog"
      >
        <span>{{ t('home.seeFullDays', { days: featuredTrip.days }) }}</span><span aria-hidden="true">→</span>
      </RouterLink>
    </div>
  </dialog>

  <!-- 关于我们：轻量提示弹层，复用搜索弹层的纸色卡片视觉；焦点与轮播暂停由原生 dialog 管理 -->
  <dialog
    id="header-about-dialog"
    ref="aboutDialog"
    class="about-dialog"
    aria-labelledby="header-about-title"
    aria-describedby="header-about-text"
    @close="emit('overlay', false)"
  >
    <div class="about-dialog-content">
      <button ref="aboutCloseButton" class="dialog-close" type="button" :aria-label="t('home.closeAbout')" @click="closeAbout">×</button>
      <span class="about-dialog-mark" aria-hidden="true">TRIP</span>
      <h2 id="header-about-title" class="about-dialog-title">{{ t('home.aboutTitle') }}</h2>
      <p id="header-about-text" class="about-dialog-text">{{ t('home.aboutText') }}</p>
      <button class="about-dialog-ok" type="button" @click="closeAbout">{{ t('home.aboutOk') }}</button>
    </div>
  </dialog>
</template>
