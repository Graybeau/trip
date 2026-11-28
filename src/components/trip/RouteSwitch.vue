<script setup lang="ts">
/**
 * A/B 线选择卡：同一条路线的不同走法（正走 / 返走、集合地不同）。
 *
 * 只在 `variant.group` 有 2 条以上时渲染，所以措美、藏南这些没有配对的路线
 * 完全不会出现这个控件。切换走 RouterLink，换的是 slug，不是页面内状态，
 * 这样分享链接、SEO、浏览器前进后退都仍然指向一条确定的路线。
 *
 * 位置：路线总览 lede 之后（没有总览的路线挂在 DaySection 标题下）。
 * 带 `#route-variant` hash 的跳转由 router scrollBehavior 等元素出现后定位到这里。
 */
import { nextTick, onMounted, ref } from 'vue'
import { formatPrice } from '@/composables/useConsult'
import { routePricingNow } from '@/composables/usePromotion'
import { tripHref } from '@/composables/shareUrl'
import { markVariantSwitch, ROUTE_VARIANT_ID, useRouteVariants } from '@/composables/useRouteVariants'
import { useTripData } from '@/composables/useTripData'
import { t } from '@/i18n'

const { trip } = useTripData()
const { siblings, enabled } = useRouteVariants()
const list = ref<HTMLElement | null>(null)

/**
 * ≤640 且 ≥3 条线时选择卡横滑：进入页面把当前卡滚到可见。
 * 只动容器 scrollLeft（instant），不用 scrollIntoView，避免页面纵向跟着滚。
 */
onMounted(async () => {
  await nextTick()
  const box = list.value
  const card = box?.querySelector<HTMLElement>('.is-current')
  if (!box || !card || box.scrollWidth <= box.clientWidth) return
  const gutter = parseFloat(getComputedStyle(box).paddingLeft) || 0
  const delta = card.getBoundingClientRect().left - box.getBoundingClientRect().left - gutter
  box.scrollTo({ left: box.scrollLeft + delta, behavior: 'instant' })
})
</script>

<template>
  <div v-if="enabled" :id="ROUTE_VARIANT_ID" class="route-variant-wrap">
    <nav
      ref="list"
      class="route-variant"
      :class="{ 'route-variant--scroll': siblings.length > 2 }"
      :style="{ '--route-variant-cols': Math.min(siblings.length, 3) }"
      :aria-label="t('trip.routeVariant')"
    >
      <template v-for="item in siblings" :key="item.slug">
        <span
          v-if="item.slug === trip.slug"
          class="route-variant__item is-current"
          aria-current="page"
          tabindex="-1"
        >
          <b>{{ item.variant?.label }} · {{ item.variant?.note }}</b>
          <span v-if="item.variant?.summary" class="route-variant__desc">{{ item.variant.summary }}</span>
          <span class="route-variant__price" :aria-label="t('trip.priceAria')">
            <template v-if="routePricingNow(item).price > 0">
              <strong>¥{{ formatPrice(routePricingNow(item).price) }}</strong>
              <s v-if="routePricingNow(item).originalPrice">¥{{ formatPrice(routePricingNow(item).originalPrice!) }}</s>
              <small>{{ t('price.perPersonShort') }}</small>
            </template>
            <template v-else>{{ formatPrice(routePricingNow(item).price) }}</template>
          </span>
        </span>
        <RouterLink
          v-else
          class="route-variant__item"
          :to="tripHref(item.slug, `#${ROUTE_VARIANT_ID}`)"
          :title="item.title"
          replace
          @click="markVariantSwitch(item.slug, 'overview')"
        >
          <b>{{ item.variant?.label }} · {{ item.variant?.note }}</b>
          <span v-if="item.variant?.summary" class="route-variant__desc">{{ item.variant.summary }}</span>
          <span class="route-variant__price" :aria-label="t('trip.priceAria')">
            <template v-if="routePricingNow(item).price > 0">
              <strong>¥{{ formatPrice(routePricingNow(item).price) }}</strong>
              <s v-if="routePricingNow(item).originalPrice">¥{{ formatPrice(routePricingNow(item).originalPrice!) }}</s>
              <small>{{ t('price.perPersonShort') }}</small>
            </template>
            <template v-else>{{ formatPrice(routePricingNow(item).price) }}</template>
          </span>
        </RouterLink>
      </template>
    </nav>
  </div>
</template>
