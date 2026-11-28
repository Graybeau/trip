/**
 * 路线数据的公共类型。
 * 具体路线内容只放在 `routes/*.json`，一个文件就是一条路线。
 */

export interface ItineraryImage {
  src: string
  /** 多档宽度；仅封面等大图使用 */
  srcset?: string
  alt: string
  /** 图注，缺省时用 alt */
  caption?: string
  width: number
  height: number
  author: string
  source: string
  license: string
  licenseUrl: string
  /** 裁切时的焦点位置，如 center 75% */
  position?: string
  /** 仅详情页首屏轮播使用的焦点位置（object-position），缺省回退 position，再回退居中 */
  objectPosition?: string
}

export type TimelineKind = 'gather' | 'car' | 'sight' | 'activity' | 'food' | 'stay' | 'info' | 'finish'

export interface DayHighlight {
  title: string
  category: string
  description: string
  kind: TimelineKind
  /** 活动类节点在时间线上的标题；缺省时用全局「体验」文案。 */
  nodeTitle?: string
  /** 仅作一段普通时间线文字呈现，不渲染亮点卡（如集合日行前会议）。 */
  asText?: boolean
  image?: ItineraryImage
  /** 点击卡片后可查看的完整素材列表；缺省时只展示 image。 */
  gallery?: ItineraryImage[]
  /** 量化数据，如徒步时间、距离、海拔；按「标签 / 数值」两列展示。 */
  stats?: { k: string; v: string }[]
  /** 分段说明，逐条渲染（徒步路段拆解等）。 */
  notes?: string[]
}

export interface TimelineEvent {
  kind: TimelineKind
  title: string
  lines?: string[]
  highlights?: DayHighlight[]
  description?: string
  showChips?: boolean
}

export interface Chip {
  text: string
  /** 高亮项：红色标签 */
  hi?: boolean
}

export interface DayPlan {
  /** 当日标题；有则优先展示 */
  title?: string
  /** 用于锚点与 key，如 d1 */
  id: string
  /** 天序号，如 D1 */
  label: string
  /** 当日途经点，按顺序渲染箭头 */
  stops: string[]
  /** 接在途经点后面的补充说明，如「· 集合日」 */
  suffix?: string
  stay: string
  chips: Chip[]
  desc: string
  /** 早餐安排（如「酒店含早」），有则生成独立的餐饮时间线节点 */
  breakfast?: string
  /** 每一天的景点、体验等内容归属于本路线，不按全局 d1/d2 查询。 */
  highlights: DayHighlight[]
  opening?: TimelineEvent
  ending: TimelineEvent
  /** 当日摘要 */
  overview: {
    segment: string
    stay: string
    altitude: string
    keyword: string
  }
}

export interface RouteNode {
  day: string
  name: string
  sub: string
  x: number
  y: number
  /** start / end 为空心大点，solid 为实心点，normal 为常规空心点 */
  variant: 'start' | 'end' | 'solid' | 'normal'
  region: string
}

export interface ElevationPoint {
  day: string
  altitude: number
  x: number
  y: number
  lowest?: boolean
  region?: string
}

export interface CostGroup {
  label: string
  lines: string[]
}

/** 退改规则：左为触发条件，右为对应处理结果 */
export interface RefundRule {
  condition: string
  policy: string
}

export interface Vehicle {
  cn: string
  en: string
  rows: [label: string, value: string][]
  /** 车型图；暂无正式图时可用占位 */
  image?: ItineraryImage
}

export interface FaqItem {
  q: string
  /** 静态文案，允许少量 <b> 强调 */
  a: string
}

export interface WhyCard {
  num: string
  title: string
  desc: string
}

export interface TripInfo {
  slug: string
  title: string
  subtitle: string
  days: number
  nights: number
  price: number
  start: string
  end: string
  headline: string[]
  intro: string
  /**
   * role: 'vehicle' 标记「用车」条目，特价团期带 seatsPerCar 时 Hero 按特价口径改写；
   * role: 'endpoints' 标记「起 / 止」条目，有 A/B 线配对时 Hero 在它下方挂「另有…」小字链接
   */
  meta: { k: string; v: string; v2?: string; role?: 'vehicle' | 'endpoints' }[]
  routeIntro: string
  elevationIntro: string
  whyIntro: string
  pull: string
  pullEm: string
  /** 详情页头图；每条路线自带，缺省时不渲染封面，避免串用其它路线素材。 */
  cover?: ItineraryImage
  /**
   * 可选：详情页首屏轮播，元素是 `images` 里的 src（或 `{ src, objectPosition }`），顺序即播放顺序。
   * 第一张固定为 cover（写不写都一样）；缺省时按 src/data/heroSlides.ts 的规则自动选横图，最多 5 张。
   * 手动配置按数组顺序播放（封面之后最多 24 张），用于把每个景点的封面按行程顺序接入。
   */
  heroSlides?: HeroSlideRef[]
}

export type HeroSlideRef = string | { src: string; objectPosition?: string }

export interface TripPresentation {
  heroBrand: string
  navBrand: string[]
  heroLine: { before: string; emphasis: string; after: string }
  routeTitle: string
  whyTitle: { before: string; emphasis: string; after: string }
  vehicleSubtitle: string
  vehicleIntro: string
  costNote: string
  costBasis: string
  /** 可选：真实咨询 / 预约链接（表单、企业微信、mailto 等）。缺省时咨询按钮复制咨询文案。 */
  consultHref?: string
  footerLine: { before: string; emphasis: string; after: string }
}

export interface RouteDiagram {
  nodes: RouteNode[]
  path: string
  regions: { id: string; label: string; color: string; x: number; endX: number }[]
  boundaries: number[]
}

export interface RouteElevation {
  points: ElevationPoint[]
  path: string
  area: string
  peak?: { x: number; y: number; endY: number; label: string }
  legend: { label: string; text: string }[]
  note: string
}

/**
 * 特价团期（如限时特价）。departureStart / departureEnd 是**出发日期（团期）**窗口，不是下单时间。
 * 时间一律写带时区偏移的 ISO 8601（如 `2026-11-04T00:00:00+08:00`），团期区间为 [departureStart, departureEnd)：
 * departureEnd 是最后一个出发日次日 00:00（不含）。
 * 特价从 publishAt（缺省 = 即日起）展示到团期结束，期间替换展示价；`info.price` 始终是原价，不随活动改动。
 */
export interface TripPromotion {
  /** 活动标识（kebab-case），用于 key 与锚点 */
  id: string
  /** 角标，如「限时特价」 */
  label: string
  /** 团期主题名，作为卡片顶部书签角标，如「圣诞」「元旦」；缺省时回退到早鸟价图标 */
  theme?: string
  title: string
  desc: string
  /** 特价（元 / 人），必须小于 info.price */
  price: number
  /** 团期首个出发日（含），带时区偏移的 ISO 8601 */
  departureStart: string
  /** 团期结束：最后一个出发日次日 00:00（不含），带时区偏移的 ISO 8601；此刻起恢复原价、活动卡隐藏 */
  departureEnd: string
  /** 可选：开始公开展示特价的时刻（含）；缺省即日起展示，直到团期结束 */
  publishAt?: string
  /** 可选：早鸟价提前报名天数——距集合日不足 N 天时早鸟价失效（价格恢复原价、隐藏早鸟标识）。不填则无此限制，如限时特价 */
  earlyBirdCutoffDays?: number
  /** 展示团期日期用的 IANA 时区，如 Asia/Shanghai */
  timeZone: string
  /** 团期规则，逐条渲染 */
  terms?: string[]
  /** 可选：特价按几人 1 车核算（与原价口径不同时填写）；生效期内首页卡 / Hero / 费用区 / 咨询文案改用此口径 */
  seatsPerCar?: number
  /** 是否渲染详情页顶部活动卡；缺省 true。信息已在团期块与价格位展示时可设为 false */
  showCard?: boolean
  /**
   * 剩余名额，来自后端 Redis（`GET /api/routes/:slug` 注入），**不写在 JSON 里**。
   * 缺省表示该团期未配置余位（不限量），界面不要显示「仅剩 N 位」。
   */
  seatsLeft?: number
}

/** 一条完整路线：内容来自 `routes/<slug>.json`。 */
export interface TripDetail {
  info: TripInfo
  days: DayPlan[]
  included: CostGroup[]
  excluded: CostGroup[]
  /** 退改规则；缺省表示该路线不展示退改区块 */
  refund?: RefundRule[]
  vehicles: Vehicle[]
  faqs: FaqItem[]
  tips: { title: string; text: string }[]
  footer: {
    headline: string
    meta: { k: string; v: string }[]
    fine: string
  }
  whyCards: WhyCard[]
  images: ItineraryImage[]
  presentation: TripPresentation
  routeDiagram?: RouteDiagram
  elevation?: RouteElevation
  /** 特价团期；团期结束后自动隐藏，不影响 info.price */
  promotions?: TripPromotion[]
}
