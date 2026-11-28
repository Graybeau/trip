/**
 * 活动板块「视觉占位演示」数据。
 *
 * ⚠️ 这一段是 DEMO 占位，仅用于展示秒杀券板块的版式与倒计时交互，
 * 价格 / 销量 / 名额等均为虚构示例值，**不是本网站的真实报价**，界面上会明确标注 DEMO。
 * 后续接入真实活动时：把 enabled 置 false（默认即关闭），
 * 改用路线 JSON 的 promotions（见 src/data/promotion.ts / PromotionSection.vue）。
 * 是否在首屏渲染活动层由本文件的 enabled 开关决定，不在组件模板里写死。
 */

export interface FlashDemoData {
  /** 总开关：false 时首屏不渲染活动层卡片，信息层直接压住轮播图。 */
  enabled: boolean
  /** 演示券后价（元） */
  price: number
  /** 演示原价（元） */
  originalPrice: number
  /** 演示已售份数 */
  sold: number
  /** 演示总名额（用于「疯抢中」进度） */
  total: number
  /** 演示满减门槛（元） */
  couponThreshold: number
  /** 演示满减额度（元） */
  couponOff: number
  /** 倒计时时长（秒），板块挂载时从此值开始递减 */
  countdownSeconds: number
}

/** 演示数据（虚构，仅占位）；enabled=false 时活动层卡片不显示。 */
export const flashDemo: FlashDemoData = {
  enabled: false,
  price: 39.9,
  originalPrice: 80,
  sold: 1000,
  total: 1200,
  couponThreshold: 20,
  couponOff: 1,
  countdownSeconds: 4 * 3600 + 1 * 60 + 45, // 04:01:45，演示用
}
