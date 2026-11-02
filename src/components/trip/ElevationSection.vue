<script setup lang="ts">
import { useTripData } from '@/composables/useTripData'
import ElevationChart from './ElevationChart.vue'

const { trip, elevation } = useTripData()
</script>

<template>
  <section v-if="elevation" id="elev" class="elev">
    <div class="wrap">
      <div class="eyebrow">Altitude Profile</div>
      <h2>海拔剖面 <span class="thin">／ {{ trip.days }} 天的上下起伏</span></h2>
      <p class="lede">{{ trip.elevationIntro }}</p>

      <div class="elev-scroll">
        <ElevationChart />
      </div>

      <div class="hint">← 左右滑动查看完整曲线 →</div>

      <div class="elev-legend">
        <span v-for="item in elevation.legend" :key="item.label"><b>{{ item.label }}</b>　{{ item.text }}</span>
      </div>
      <p class="note elev-note">{{ elevation.note }}</p>
    </div>
  </section>
</template>
