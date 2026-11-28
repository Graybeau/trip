<script setup lang="ts">
import { computed, nextTick, onMounted, provide, ref, watch } from 'vue'
import type { TripDetail } from '@/data/types'
import { tripDataKey } from '@/composables/useTripData'
import { consumeVariantSwitch, finishVariantSwitch } from '@/composables/useRouteVariants'
import BackToTop from '@/components/trip/BackToTop.vue'
import BottomNavbar from '@/components/trip/BottomNavbar.vue'
import CostSection from '@/components/trip/CostSection.vue'
import RefundSection from '@/components/trip/RefundSection.vue'
import DaySection from '@/components/trip/DaySection.vue'
import DepartureSection from '@/components/trip/DepartureSection.vue'
import RouteStorySection from '@/components/trip/RouteStorySection.vue'
import PromotionSection from '@/components/trip/PromotionSection.vue'
import FaqSection from '@/components/trip/FaqSection.vue'
import TipsSection from '@/components/trip/TipsSection.vue'
import TripFooter from '@/components/trip/TripFooter.vue'
import TripHero from '@/components/trip/TripHero.vue'
import TripNav from '@/components/trip/TripNav.vue'
import TripOverview from '@/components/trip/TripOverview.vue'
import VehicleSection from '@/components/trip/VehicleSection.vue'

// 详情页样式随路由按需加载，首页不会下载这 25KB
import '@/styles/trip.css'
import { t } from '@/i18n'

const props = defineProps<{ detail: TripDetail | null }>()
provide(tripDataKey, computed(() => props.detail))

const mainContent = ref<HTMLElement | null>(null)
const focusMainContent = async () => {
  await nextTick()
  // 点 A/B 选择卡换线：焦点落到新页面的选中卡并播报，替代回到 main
  const switchSource = consumeVariantSwitch(props.detail?.info.slug)
  if (switchSource && finishVariantSwitch(props.detail?.info.slug, switchSource)) return
  mainContent.value?.focus({ preventScroll: true })
}

onMounted(focusMainContent)
watch(() => props.detail?.info.slug, (slug, previousSlug) => {
  if (slug !== previousSlug) focusMainContent()
})
</script>

<template>
  <!-- 换路线时重建子组件，清空上一条路线的展开状态。 -->
  <div v-if="detail" :key="detail.info.slug" class="trip-page">
    <a class="skip-link" href="#main-content">{{ t('common.skipToMain') }}</a>

    <main ref="mainContent" id="main-content" tabindex="-1" aria-labelledby="trip-title" aria-describedby="trip-intro">
      <TripHero />
      <TripNav />
      <!-- 限时活动卡紧跟首屏；全部过期时组件自身不渲染 -->
      <PromotionSection v-if="detail.promotions?.length" />
      <TripOverview />
      <DepartureSection />
      <DaySection />
      <RouteStorySection />
      <CostSection />
      <RefundSection />
      <VehicleSection v-if="detail.vehicles.length" />
      <FaqSection v-if="detail.faqs.length" />
      <TipsSection v-if="detail.tips.length" />
      <TripFooter />
      <div id="trip-end" class="trip-end" aria-hidden="true"></div>
    </main>

    <BottomNavbar />
    <BackToTop />
  </div>
  <div v-else class="trip-page missing-trip">
    <a class="skip-link" href="#main-content">{{ t('common.skipToMain') }}</a>
    <main ref="mainContent" id="main-content" tabindex="-1" aria-labelledby="missing-trip-title">
    <div class="wrap">
      <h1 id="missing-trip-title">{{ t('trip.missingTitle') }}</h1>
      <p class="lede">{{ t('trip.missingLede') }}</p>
      <RouterLink class="missing-trip-link" :to="{ name: 'home' }">{{ t('trip.missingBack') }}</RouterLink>
    </div>
    </main>
  </div>
</template>
