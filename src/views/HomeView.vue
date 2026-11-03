<script setup lang="ts">
import { ref } from 'vue'
import SiteFooter from '@/components/SiteFooter.vue'
import FieldNotes from '@/components/home/FieldNotes.vue'
import HeroSection from '@/components/home/HeroSection.vue'
import HomeHeader from '@/components/home/HomeHeader.vue'
import TripCard from '@/components/home/TripCard.vue'
import { useScrolledPast } from '@/composables/useScroll'
import { t } from '@/i18n'

const hero = ref<InstanceType<typeof HeroSection> | null>(null)
const heroEnd = ref<HTMLElement | null>(null)
// 首屏结束标记（贴在首屏底边、上移一个导航高）越过视口顶部 = 首屏底边碰到导航底，导航即切到纸色吸顶条，无真空段。
const stuck = useScrolledPast(heroEnd)
</script>

<template>
  <div class="home-page">
    <a class="skip-link" href="#main-content">{{ t('common.skipToMainHome') }}</a>
    <div class="home-shell">
      <HomeHeader :stuck="stuck" @select="hero?.selectScene($event)" @overlay="hero?.setPaused('dialog', $event)" />
      <main id="main-content" tabindex="-1">
        <HeroSection ref="hero" />
        <div ref="heroEnd" class="hero-end" aria-hidden="true"></div>
        <TripCard />
        <FieldNotes />
      </main>
      <SiteFooter />
    </div>
  </div>
</template>
