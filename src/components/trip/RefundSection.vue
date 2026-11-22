<script setup lang="ts">
import { useTripData } from '@/composables/useTripData'
import SectionIcon from '@/components/trip/SectionIcon.vue'
import { t } from '@/i18n'

const { refund } = useTripData()
</script>

<template>
  <section v-if="refund.length" id="refund" class="refund">
    <div class="wrap">
      <h2 v-reveal="60" class="refund__title">
        <SectionIcon name="refund" />
        {{ t('refund.title') }}
      </h2>

      <dl v-reveal class="refund-card">
        <div v-for="(rule, index) in refund" :key="index" class="refund-row">
          <dt class="refund-row__when">{{ rule.condition }}</dt>
          <dd class="refund-row__policy">{{ rule.policy }}</dd>
        </div>
      </dl>
    </div>
  </section>
</template>
