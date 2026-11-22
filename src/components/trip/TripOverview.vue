<script setup lang="ts">
import { useRouteVariants } from '@/composables/useRouteVariants'
import RouteSwitch from './RouteSwitch.vue'

/** 路线总览：A/B…N 线选择卡；单线路线整块不渲染 */
const { hasOverview } = useRouteVariants()
</script>

<template>
<section v-if="hasOverview" id="overview" class="overview">
    <div class="wrap">
      <!-- A/B 线选择卡：不加 v-reveal，换线后定位到这里必须立即可见 -->
      <RouteSwitch />
    </div>
  </section>
</template>
