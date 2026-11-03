<script setup lang="ts">
import { useTripData } from '@/composables/useTripData'
import ElevationChart from './ElevationChart.vue'
import { t } from '@/i18n'

const { trip, elevation } = useTripData()
</script>

<template>
  <section v-if="elevation" id="elev" class="elev">
    <div class="wrap">
      <div class="eyebrow">Altitude Profile</div>
      <h2>{{ t('overview.elevationTitle') }} <span class="thin">{{ t('overview.elevationSubtitle', { days: trip.days }) }}</span></h2>
      <p class="lede">{{ trip.elevationIntro }}</p>

      <div class="elev-scroll">
        <ElevationChart />
      </div>

      <div class="hint">{{ t('overview.swipeCurve') }}</div>

      <div class="elev-legend">
        <span v-for="item in elevation.legend" :key="item.label"><b>{{ item.label }}</b>　{{ item.text }}</span>
      </div>
      <p class="note elev-note">{{ elevation.note }}</p>
    </div>
  </section>
</template>
