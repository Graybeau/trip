<script setup lang="ts">
import { useTripData } from '@/composables/useTripData'

const { footer, presentation } = useTripData()
</script>

<template>
  <footer>
    <div class="wrap">
      <div class="big">{{ presentation.footerLine.before }}<em>{{ presentation.footerLine.emphasis }}</em><br>{{ presentation.footerLine.after }}</div>
      <div class="fine">{{ footer.fine }}</div>
    </div>
  </footer>
</template>
