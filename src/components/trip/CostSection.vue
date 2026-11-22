<script setup lang="ts">
import { computed } from 'vue'
import { currentLocale, t } from '@/i18n'
import { useTripData } from '@/composables/useTripData'
import SectionIcon from './SectionIcon.vue'

const { excluded, included } = useTripData()
const itemSeparator = computed(() => currentLocale.value === 'en' ? ', ' : '、')
const includedItems = computed(() => included.value.map(group => ({
  label: group.label,
  description: group.lines.join(itemSeparator.value),
})))
const excludedItems = computed(() => excluded.value.map(group => ({
  label: group.label,
  description: group.lines.join(itemSeparator.value),
})))
</script>

<template>
  <section id="cost">
    <div class="wrap">
      <h2 v-reveal="60"><SectionIcon name="cost" />{{ t('cost.title') }}</h2>

      <div class="cost-content" v-reveal>
        <div class="cost-panel">
          <h3 class="cost-panel__title">
            <svg class="cost-panel__icon is-included" viewBox="0 0 24 24" role="img" :aria-label="t('cost.included')" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.5" /><path d="M8.5 12h7M12 8.5v7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
            {{ t('cost.included') }}
          </h3>
          <div class="cost-items">
            <div v-for="item in includedItems" :key="item.label" class="cost-item">
              <h4 class="cost-item__label">{{ item.label }}</h4>
              <p class="cost-item__description">{{ item.description }}</p>
            </div>
          </div>
        </div>

        <div v-if="excludedItems.length" class="cost-panel">
          <h3 class="cost-panel__title">
            <svg class="cost-panel__icon is-excluded" viewBox="0 0 24 24" role="img" :aria-label="t('cost.excluded')" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.5" /><path d="M8.5 12h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
            {{ t('cost.excluded') }}
          </h3>
          <div class="cost-items">
            <div v-for="item in excludedItems" :key="item.label" class="cost-item">
              <h4 class="cost-item__label">{{ item.label }}</h4>
              <p class="cost-item__description">{{ item.description }}</p>
            </div>
          </div>
        </div>

      </div>
    </div>
  </section>
</template>
