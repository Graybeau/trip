<script setup lang="ts">
import { useTripData } from '@/composables/useTripData'
import SectionIcon from '@/components/trip/SectionIcon.vue'
import { t } from '@/i18n'

const { tips } = useTripData()

function isKey(title: string) {
  return /边防证|高原适应|邊防證|高原適應|border permit|acclimati/i.test(title)
}
</script>

<template>
  <section id="tips" class="tips">
    <div class="wrap">
      <h2 v-reveal="60"><SectionIcon name="tips" />{{ t('tips.title') }}</h2>

      <div class="tip-grid">
        <div
          v-for="(tip, index) in tips"
          :key="tip.title"
          v-reveal="(index % 4) * 55"
          class="tip"
        >
          <h4>{{ tip.title }}<span v-if="isKey(tip.title)" class="tip-flag">{{ t('tips.key') }}</span></h4>
          <p>{{ tip.text }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
