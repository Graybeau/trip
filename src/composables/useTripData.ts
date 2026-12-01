import { createContext, useContext } from 'react'
import type { TripDetail } from '@/data/types'

export const TripDataContext = createContext<TripDetail | null>(null)

/** 组件读取当前路由注入的路线，禁止回退到某条默认路线。 */
export function useTripData() {
  const detail = useContext(TripDataContext)
  if (!detail) throw new Error('路线组件必须由详情页提供对应路线数据')
  return {
    detail,
    trip: detail.info,
    days: detail.days,
    included: detail.included,
    excluded: detail.excluded,
    refund: detail.refund ?? [],
    vehicles: detail.vehicles,
    faqs: detail.faqs,
    tips: detail.tips,
    footer: detail.footer,
    whyCards: detail.whyCards,
    itineraryImages: detail.images,
    presentation: detail.presentation,
    routeDiagram: detail.routeDiagram,
    elevation: detail.elevation,
  }
}
