import { shallowRef } from 'vue'
import { featuredTrip, hasRoutes } from '@/data/home'
import { loadTrip } from '@/data/trips'
import type { TripDetail } from '@/data/types'

/**
 * 首页需要详情页的路线图 / 海拔 / whyCards：按需加载同一份路线 JSON（与详情页共用分块），
 * 首屏之后才用到，不进入首页主包。多个区块共享一次请求。
 */
const detail = shallowRef<TripDetail | null>(null)
const failed = shallowRef(false)
let request: Promise<void> | null = null

export function useFeaturedTrip() {
  if (!request && hasRoutes) {
    request = loadTrip(featuredTrip.slug)
      .then(result => { detail.value = result; failed.value = !result })
      .catch(() => { failed.value = true; request = null })
  }
  return { detail, failed }
}
