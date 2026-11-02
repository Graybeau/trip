<script setup lang="ts">
import { useTripData } from '@/composables/useTripData'

const { trip, whyCards, presentation } = useTripData()
</script>

<template>
  <section class="why-sec">
    <div class="wrap">
      <div class="eyebrow">Why This Line</div>
      <h2>{{ presentation.whyTitle.before }}<em class="accent-em">{{ presentation.whyTitle.emphasis }}</em>{{ presentation.whyTitle.after }}</h2>
      <p class="lede">{{ trip.whyIntro }}</p>

      <div class="why-grid">
        <div v-for="(card, index) in whyCards" :key="card.num" v-reveal="(index % 4) * 55" class="why">
          <div class="num">{{ card.num }}</div>
          <h3>{{ card.title }}</h3>
          <p>{{ card.desc }}</p>
        </div>
      </div>

      <p class="pull">{{ trip.pull }}<em>{{ trip.pullEm }}</em></p>
    </div>
  </section>
</template>
