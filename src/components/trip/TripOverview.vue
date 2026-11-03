<script setup lang="ts">
import { useTripData } from '@/composables/useTripData'
import { requestDayJump } from '@/composables/useDayJump'
import ElevationChart from './ElevationChart.vue'
import RouteMap from './RouteMap.vue'
import { t } from '@/i18n'

/** P1-8：路线图 + 海拔剖面放在逐日行程之前，作为全程总览；节点可直接跳到对应日 */
const { trip, presentation, routeDiagram, elevation } = useTripData()
</script>

<template>
  <section v-if="routeDiagram || elevation" id="overview" class="overview" aria-labelledby="overview-title">
    <div class="wrap">
      <div v-reveal class="eyebrow">Route Overview</div>
      <h2 v-reveal="60" id="overview-title">{{ presentation.routeTitle }} <span class="thin">{{ t('overview.subtitle', { days: trip.days }) }}</span></h2>
      <p class="lede">{{ trip.routeIntro }}</p>

      <div class="overview-card">
        <figure v-if="routeDiagram" class="overview-figure">
          <figcaption class="overview-figure__cap"><b>{{ t('overview.routeCaption') }}</b><span>{{ t('overview.routeHint') }}</span></figcaption>
          <div class="route-scroll overview-scroll">
            <RouteMap interactive @select="requestDayJump" />
          </div>
        </figure>

        <figure v-if="elevation" class="overview-figure overview-figure--elev">
          <figcaption class="overview-figure__cap"><b>{{ t('overview.elevationCaption') }}</b><span>{{ trip.elevationIntro }}</span></figcaption>
          <div class="elev-scroll overview-scroll">
            <ElevationChart interactive @select="requestDayJump" />
          </div>
          <div class="elev-legend">
            <span v-for="item in elevation.legend" :key="item.label"><b>{{ item.label }}</b>　{{ item.text }}</span>
          </div>
          <p v-if="elevation.note" class="overview-note">{{ elevation.note }}</p>
        </figure>
        <div class="hint">{{ t('overview.swipeRoute') }}</div>
      </div>
    </div>
  </section>
</template>
