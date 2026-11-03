<script setup lang="ts">
import { useTripData } from '@/composables/useTripData'
import RouteMap from './RouteMap.vue'
import { t } from '@/i18n'

const { trip, presentation, routeDiagram } = useTripData()
</script>

<template>
  <section id="route" class="route">
    <div class="wrap">
      <h2>{{ presentation.routeTitle }} <span class="thin">／ {{ trip.title }}</span></h2>
      <p class="lede">{{ trip.routeIntro }}</p>

      <div v-if="routeDiagram" class="route-scroll">
        <RouteMap />
      </div>
      <div v-if="routeDiagram" class="hint">{{ t('overview.swipeLine') }}</div>
    </div>
  </section>
</template>
