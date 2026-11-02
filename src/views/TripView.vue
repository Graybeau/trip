<script setup lang="ts">
import { computed, nextTick, onMounted, provide, ref, watch } from 'vue'
import type { TripDetail } from '@/data/types'
import { tripDataKey } from '@/composables/useTripData'
import BackToTop from '@/components/trip/BackToTop.vue'
import BottomNavbar from '@/components/trip/BottomNavbar.vue'
import CostSection from '@/components/trip/CostSection.vue'
import DaySection from '@/components/trip/DaySection.vue'
import RouteStorySection from '@/components/trip/RouteStorySection.vue'
import FaqSection from '@/components/trip/FaqSection.vue'
import TipsSection from '@/components/trip/TipsSection.vue'
import TripFooter from '@/components/trip/TripFooter.vue'
import TripHero from '@/components/trip/TripHero.vue'
import TripNav from '@/components/trip/TripNav.vue'
import TripOverview from '@/components/trip/TripOverview.vue'
import VehicleSection from '@/components/trip/VehicleSection.vue'

// 详情页样式随路由按需加载，首页不会下载这 25KB
import '@/styles/trip.css'

const props = defineProps<{ detail: TripDetail | null }>()
provide(tripDataKey, computed(() => props.detail))

const mainContent = ref<HTMLElement | null>(null)
const focusMainContent = async () => {
  await nextTick()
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
    <a class="skip-link" href="#main-content">跳转到主要内容</a>

    <main ref="mainContent" id="main-content" tabindex="-1" aria-labelledby="trip-title" aria-describedby="trip-intro">
      <TripHero />
      <TripNav />
      <TripOverview />
      <DaySection />
      <RouteStorySection />
      <CostSection />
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
    <a class="skip-link" href="#main-content">跳转到主要内容</a>
    <main ref="mainContent" id="main-content" tabindex="-1" aria-labelledby="missing-trip-title">
    <div class="wrap">
      <div class="eyebrow">TRIP</div>
      <h1 id="missing-trip-title">路线不存在或尚未录入</h1>
      <p class="lede">请返回首页选择已录入的路线。</p>
      <RouterLink class="missing-trip-link" :to="{ name: 'home' }">返回路线首页 →</RouterLink>
    </div>
    </main>
  </div>
</template>
