/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 线上站点源（如 https://trip.aboutmeking.cn），见 .env.production；未配置时分享地址回退到 location.origin */
  readonly VITE_SITE_ORIGIN?: string
  /**
   * 后端接口地址前缀，留空 = 同源（开发走 vite proxy，生产走 nginx 反代 /api）。
   * 只有后端单独部署在别的域名时才需要填，如 https://api.example.com
   */
  readonly VITE_API_BASE?: string
}

/** 构建时从 src/data/routes/<slug>.json 抽出的特价团期（见 vite.config.ts routePromotions） */
declare module 'virtual:route-promotions' {
  import type { TripPromotion } from '@/data/types'
  const promotions: Record<string, TripPromotion[]>
  export default promotions
}
