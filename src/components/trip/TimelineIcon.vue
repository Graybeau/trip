<script setup lang="ts">
import type { TimelineKind } from '@/data/itinerary'

defineProps<{ kind: TimelineKind }>()

const paths: Record<TimelineKind, string> = {
  gather: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M22 21v-2a4 4 0 0 0-3-3.87 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M16 3.13a4 4 0 0 1 0 7.75',
  car: 'M5 17H3v-6l2-6h14l2 6v6h-2 M5 17h14 M5 11h14 M5 17v3 M19 17v3 M7 14h1 M16 14h1',
  sight: 'M3 20l6-12 4 7 3-5 5 10H3 M7 5h.01 M16 5h.01 M5 5h4 M16 3v4',
  activity: 'M3 18c3 0 3 2 6 2s3-2 6-2 3 2 6 2 M7 13l4-7 3 4h4 M11 10l-2 5 M13 3h.01 M5 3l14 13',
  food: 'M4 3v8a3 3 0 0 0 6 0V3 M7 3v18 M17 21V3c-2 2-3 5-3 9h3',
  stay: 'M3 18V7 M21 18v-7H3 M3 15h18 M7 11V8h4v3 M3 18v3 M21 18v3',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 10v6 M12 7h.01',
  finish: 'M4 22V3 M4 3h15l-3 5 3 5H4',
}
</script>

<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path :d="paths[kind]" />
  </svg>
</template>
