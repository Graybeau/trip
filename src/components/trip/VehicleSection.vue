<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTripData } from '@/composables/useTripData'
import type { ItineraryImage } from '@/data/types'
import HighlightGallery from './HighlightGallery.vue'

const { vehicles, presentation } = useTripData()
const galleryRef = ref<InstanceType<typeof HighlightGallery> | null>(null)

/**
 * P1-13：所有车型都相同的参数（如「乘坐 3 人 / 车」）不再每张卡重复，
 * 合并成一句放在区块说明下；其余参数（定位 / 适合）作为标签展示。
 */
const sharedRows = computed(() => {
  const list = vehicles.value
  if (list.length < 2) return [] as [string, string][]
  const first = list[0]!.rows
  return first.filter(([label, value]) => list.every(car => car.rows.some(row => row[0] === label && row[1] === value)))
})
const sharedLabels = computed(() => new Set(sharedRows.value.map(row => row[0])))
const sharedLine = computed(() => sharedRows.value.map(([label, value]) => `${label} ${value}`).join(' · '))

const cards = computed(() => vehicles.value.map(car => ({
  ...car,
  tags: car.rows.filter(row => !sharedLabels.value.has(row[0])),
})))

/** 车型图片共用一个灯箱，按点击的车型定位到对应张 */
const galleryImages = computed<ItineraryImage[]>(() => vehicles.value.flatMap(car => (car.image
  ? [{ ...car.image, author: `${car.cn} ${car.en}${car.image.author ? ` · ${car.image.author}` : ''}` }]
  : [])))
function openCar(index: number) {
  const src = vehicles.value[index]?.image?.src
  const at = galleryImages.value.findIndex(image => image.src === src)
  if (at >= 0) galleryRef.value?.open(at)
}
</script>

<template>
  <section id="cars">
    <div class="wrap">
      <div v-reveal class="eyebrow">Vehicles</div>
      <h2 v-reveal="60">用车 <span class="thin">／ {{ presentation.vehicleSubtitle }}</span></h2>
      <p class="lede">{{ presentation.vehicleIntro }}</p>
      <p v-if="sharedLine" class="cars-shared">所有车型统一：{{ sharedLine }}</p>

      <div class="cars">
        <article v-for="(car, index) in cards" :key="car.en" v-reveal="(index % 4) * 55" class="car">
          <button
            v-if="car.image"
            class="car-media"
            type="button"
            :aria-label="`查看 ${car.cn} 大图`"
            @click="openCar(index)"
          >
            <img
              :src="car.image.src"
              :alt="car.image.alt"
              :width="car.image.width"
              :height="car.image.height"
              loading="lazy"
              decoding="async"
            />
            <span class="car-media__zoom" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5M11 8v6M8 11h6" /></svg>
            </span>
          </button>
          <div class="car-body">
            <div class="cn">{{ car.cn }}</div>
            <div class="en">{{ car.en }}</div>
            <ul v-if="car.tags.length" class="car-tags">
              <li v-for="row in car.tags" :key="row[0]" class="car-tag"><span>{{ row[0] }}</span>{{ row[1] }}</li>
            </ul>
          </div>
        </article>
      </div>
      <HighlightGallery v-if="galleryImages.length" ref="galleryRef" :images="galleryImages" title="车型图片" eyebrow="VEHICLES" />
    </div>
  </section>
</template>
