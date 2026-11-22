import type { TimelineKind } from './types'

/** 每日行程时间线节点图标（远程 PNG，42×42 @2x，展示尺寸见 trip.css --tl-icon） */
const CDN = 'https://lf3-static.bytednsdoc.com/obj/eden-cn/zljybvzly_lcpahu_lmps_shjvs/ljhwZthlaukjlkulzlp/img/common/trip/'

export const timelineIconUrls = {
  assemble: `${CDN}trip-assmble.png`, // 集合
  bus: `${CDN}trip-bus.png`, // 交通
  flag: `${CDN}trip-flag.png`, // 主题
  /** 景点：本地生成的灰蓝实心雪山图标（与旗标同色系，84×84 @2x，显示 42） */
  sight: '/assets/img/icons/trip-sight.png',
  hotel: `${CDN}trip-hotel.png`, // 住宿
  food: 'https://static.aboutmeking.cn/common/route/food-tray.png', // 餐饮（当前数据里没有餐饮节点，预留）
  // 解散（icons8 100px，已编码 URL 原样保留；图形铺满画布，其它图标四周留白约 14%，所以 CSS 里 .is-finish 加 10% 内边距调平）
  disband: 'https://static.aboutmeking.cn/common/route/icons8-%E9%A3%9E%E6%9C%BA%E8%B5%B7%E9%A3%9E-100%20%281%29.png',
} as const

/**
 * 节点类型 → 图标。数据里的常规类型有 8 种（sight = 雪山；activity / info = 主题旗标；
 * food = 餐饮托盘；finish = 散团用飞机图标）。
 */
export const timelineIconByKind: Record<TimelineKind, string> = {
  gather: timelineIconUrls.assemble,
  car: timelineIconUrls.bus,
  sight: timelineIconUrls.sight,
  activity: timelineIconUrls.flag,
  info: timelineIconUrls.flag,
  food: timelineIconUrls.food,
  finish: timelineIconUrls.disband,
  stay: timelineIconUrls.hotel,
}
