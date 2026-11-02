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
}

export type TimelineKind = 'gather' | 'car' | 'sight' | 'activity' | 'stay' | 'info' | 'finish'

export interface DayHighlight {
  title: string
  category: string
  description: string
  kind: TimelineKind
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

export interface DayNote {
  label: string
  text: string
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
  note?: DayNote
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
  /** 左侧分类标签 */
  label: string
  /** 右侧说明，逐条渲染 */
  lines: string[]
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
  meta: { k: string; v: string; v2?: string }[]
  routeIntro: string
  elevationIntro: string
  whyIntro: string
  pull: string
  pullEm: string
  /** 详情页头图；每条路线自带，缺省时不渲染封面，避免串用其它路线素材。 */
  cover?: ItineraryImage
}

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

/** 一条完整路线：内容来自 `routes/<slug>.json`。 */
export interface TripDetail {
  info: TripInfo
  days: DayPlan[]
  included: CostGroup[]
  excluded: CostGroup[]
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
}
