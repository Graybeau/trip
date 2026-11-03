/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 线上站点源（如 https://trip.aboutmeking.cn），见 .env.production；未配置时分享地址回退到 location.origin */
  readonly VITE_SITE_ORIGIN?: string
}

/** 构建时从 src/data/routes/<slug>.json 抽出的特价团期（见 vite.config.ts routePromotions） */
declare module 'virtual:route-promotions' {
  import type { TripPromotion } from '@/data/types'
  const promotions: Record<string, TripPromotion[]>
  export default promotions
}
