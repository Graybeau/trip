import { effectScope, shallowRef, watch } from 'vue'
import { featuredTrip, hasRoutes } from '@/data/home'
import { loadTrip } from '@/data/trips'
import type { TripDetail } from '@/data/types'
import { currentLocale, type AppLocale } from '@/i18n'

/**
 * 首页需要详情页的路线图 / 海拔 / whyCards：按需加载同一份路线 JSON（与详情页共用分块），
 * 首屏之后才用到，不进入首页主包。多个区块共享一次请求；切换语言时按新语言重新加载（i18n 二期）。
 */
const detail = shallowRef<TripDetail | null>(null)
const failed = shallowRef(false)
let request: Promise<void> | null = null
let requestedLocale: AppLocale | null = null

function load(locale: AppLocale) {
  requestedLocale = locale
  request = loadTrip(featuredTrip.slug, locale)
    .then(result => {
      if (requestedLocale !== locale) return
      detail.value = result
      failed.value = !result
    })
    .catch(() => {
      if (requestedLocale !== locale) return
      failed.value = true
      request = null
    })
}

let watching = false

export function useFeaturedTrip() {
  if (!request && hasRoutes) load(currentLocale.value)
  if (!watching && hasRoutes) {
    watching = true
    // 旧语言的数据保留到新语言加载完成，避免区块闪空
    // 独立 scope：不随首个调用组件卸载而停止
    effectScope(true).run(() => {
      watch(currentLocale, locale => { if (locale !== requestedLocale) load(locale) })
    })
  }
  return { detail, failed }
}
