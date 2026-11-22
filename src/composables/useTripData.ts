import { computed, inject, type ComputedRef, type InjectionKey } from 'vue'
import type { TripDetail } from '@/data/types'

export const tripDataKey: InjectionKey<ComputedRef<TripDetail | null>> = Symbol('current-trip')

/** 组件读取当前路由注入的路线，禁止回退到某条默认路线。 */
export function useTripData() {
  const source = inject(tripDataKey)
  if (!source) throw new Error('路线组件必须由详情页提供对应路线数据')
  const detail = computed(() => {
    if (!source.value) throw new Error('当前路线数据不存在')
    return source.value
  })
  return {
    detail,
    trip: computed(() => detail.value.info),
    days: computed(() => detail.value.days),
    included: computed(() => detail.value.included),
    excluded: computed(() => detail.value.excluded),
    refund: computed(() => detail.value.refund ?? []),
    vehicles: computed(() => detail.value.vehicles),
    faqs: computed(() => detail.value.faqs),
    tips: computed(() => detail.value.tips),
    footer: computed(() => detail.value.footer),
    whyCards: computed(() => detail.value.whyCards),
    itineraryImages: computed(() => detail.value.images),
    presentation: computed(() => detail.value.presentation),
    routeDiagram: computed(() => detail.value.routeDiagram),
    elevation: computed(() => detail.value.elevation),
  }
}
