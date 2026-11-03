<script setup lang="ts">
import { computed } from 'vue'
import { dayTarget, hasRoutes, notes } from '@/data/home'
import { useFeaturedTrip } from '@/composables/useFeaturedTrip'
import { t } from '@/i18n'

/** H-P1-13：三张带图卡片，标题与正文来自路线 JSON whyCards，按日链接到详情页。 */
const { detail, failed } = useFeaturedTrip()
const cards = computed(() => {
  const value = detail.value
  if (!value) return []
  // P1-2：数据仍按 whyCards.num（01/02/04）对应；用户可见的 NOTE 段序按展示顺序 index+1 重新编号（01/02/03）
  return notes.cards.flatMap(card => {
    const why = value.whyCards.find(item => item.num === card.num)
    const day = value.days.find(item => item.id === card.dayId)
    return why && day ? [{ ...card, why, day }] : []
  }).map((card, index) => ({
    ...card,
    order: String(index + 1).padStart(2, '0'),
    dayNumber: card.day.label.replace(/^D/i, ''),
  }))
})
</script>

<template>
  <section v-if="hasRoutes && !failed" class="notes-section" aria-labelledby="notes-title">
    <div v-reveal class="notes-heading">
      <p class="eyebrow">{{ notes.eyebrow }}</p>
      <h2 id="notes-title">{{ notes.titleLines[0] }}<span>{{ notes.titleLines[1] }}</span></h2>
    </div>
    <div class="note-grid" :aria-busy="!cards.length">
      <article v-for="(card, index) in cards" :key="card.num" v-reveal="index * 80" class="note-card" :aria-labelledby="`note-${card.order}`">
        <div class="note-card-media">
          <img v-img-skeleton :src="card.src" :srcset="card.srcset" sizes="(max-width: 760px) calc(100vw - 40px), 380px" :width="card.width" :height="card.height" :alt="card.alt" :style="{ objectPosition: card.position }" loading="lazy" decoding="async" />
          <!-- P1-2：NOTE = 段序（展示顺序），D* = 行程日；读屏分别读作「第 N 段」「行程第 N 天」，不读 whyCards 原编号 -->
          <span class="note-card-badges">
            <span class="note-card-index"><span aria-hidden="true">NOTE {{ card.order }}</span><span class="sr-only">{{ t('home.noteIndexSr', { index: index + 1 }) }}</span></span>
            <span class="note-card-day"><span aria-hidden="true">{{ card.day.label }}</span><span class="sr-only">{{ t('home.noteDaySr', { day: card.dayNumber }) }}</span></span>
          </span>
        </div>
        <div class="note-card-copy">
          <h3 :id="`note-${card.order}`"><RouterLink class="note-card-link" :to="dayTarget(card.dayId)">{{ card.why.title }}</RouterLink></h3>
          <p>{{ card.why.desc }}</p>
          <span class="note-card-more" aria-hidden="true">{{ t('home.seeDay', { day: card.day.label }) }} <span class="note-card-arrow">→</span></span>
        </div>
      </article>
      <template v-if="!cards.length">
        <div v-for="index in notes.cards.length" :key="index" class="note-card note-card--placeholder" aria-hidden="true"></div>
      </template>
    </div>
  </section>
</template>
