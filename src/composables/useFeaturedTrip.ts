import { useEffect } from 'react'
import { createStore } from '@/lib/store'
import { featuredTrip, hasRoutes } from '@/data/home'
import { loadTrip } from '@/data/trips'
import type { TripDetail } from '@/data/types'
import { onLocaleChange, useLocale, type AppLocale } from '@/i18n'

/**
 * 首页需要详情页的路线图 / 海拔 / whyCards：按需加载同一份路线 JSON（与详情页共用分块），
 * 首屏之后才用到，不进入首页主包。多个区块共享一次请求；切换语言时按新语言重新加载（i18n 二期）。
 */
const featuredStore = createStore<{ detail: TripDetail | null; failed: boolean }>({
  detail: null,
  failed: false,
})

let request: Promise<void> | null = null
let requestedLocale: AppLocale | null = null
let subscribed = false

function load(locale: AppLocale) {
  requestedLocale = locale
  request = loadTrip(featuredTrip.slug, locale)
    .then(result => {
      if (requestedLocale !== locale) return
      featuredStore.set({ detail: result, failed: !result })
    })
    .catch(() => {
      if (requestedLocale !== locale) return
      featuredStore.set(prev => ({ ...prev, failed: true }))
      request = null
    })
}

export function useFeaturedTrip() {
  const locale = useLocale()
  const state = featuredStore.use()

  useEffect(() => {
    if (!hasRoutes) return
    if (!request || locale !== requestedLocale) load(locale)
    if (!subscribed) {
      subscribed = true
      onLocaleChange(nextLocale => {
        if (nextLocale !== requestedLocale) load(nextLocale)
      })
    }
  }, [locale])

  return state
}
