/** 首页文案与结构数据 */
import { buildConsultMessage, consultEntryLabel, copyConsultMessage } from '@/composables/useConsult'
/** 路线主张的单一文案源：heroClaim（首屏）与 tripCard.hero（路线卡封面）共用。
 *  H-P2-19：旧版首屏的 hero.ui / primaryAction / secondaryAction / facts / image.note 已无组件读取，已移除。 */
const routeCopy = {
  title: '藏东秘境',
  titleEm: '川藏中线',
  lede: '从雪山背面出发，穿过雨林、峡谷与无人区，沿一条真正的路，回到成都。',
  image: {
    alt: '南迦巴瓦峰实景，雪山与周围山谷',
    caption: '南迦巴瓦峰 · 西藏林芝',
  },
}

/** 首屏展示属于路线摘要，禁止把同一路线的景点当作多条路线。 */
export interface HeroPresentation {
  titleLines: [string, string]
  region: string
  lede: string
  facts: string[]
  cover: {
    src: string
    srcset?: string
    width: number
    height: number
    alt: string
    caption: string
    position: string
    credit: { author: string; sourceUrl: string; license: string; licenseUrl: string }
  }
}

/** 列表只加载轻量摘要，完整行程在打开对应路线时按需加载。 */
export interface TripSummary {
  slug: string
  title: string
  /** P2-3：路线归属短名（必填，1–4 字），多路线时用于风景归属芯片；独立书写，禁止由 title 截断得来 */
  shortLabel: string
  desc: string
  days: number
  nights: number
  price: number
  start: string
  end: string
  vehicleLabel: string
  /** P1-1：由价格派生（routeStatusFor），不在数据里手写，避免「price 0 + 可直接出发」这类矛盾 */
  status: RouteStatus
  /** 报价核算口径，与路线 JSON presentation.costBasis 一致 */
  priceBasis?: string
  /** 最高海拔（米），与路线 JSON 一致 */
  maxAltitude?: number
  hero?: HeroPresentation
  /** 可选：真实咨询 / 预约渠道，必须与路线 JSON presentation.consultHref 一致；缺省时首页入口显示「咨询行程」，不出现「预约」 */
  consultHref?: string
}

/**
 * P1-1 价格 × 状态矩阵（唯一来源）：
 * - price > 0  → 「可直接出发」（jade），价格位显示 ¥ / 人
 * - price === 0 → 「接受意向咨询」，价格位「价格待定 / 咨询获取报价」；禁止「可直接出发 / 即刻成行」
 */
export const ROUTE_STATUS = { ready: '可直接出发', inquiry: '接受意向咨询' } as const
export type RouteStatus = typeof ROUTE_STATUS[keyof typeof ROUTE_STATUS]
/** 无报价时禁止出现的「可成行」类字样 */
export const READY_ONLY_STATUS_WORDS = ['可直接出发', '即刻成行'] as const
export const PRICE_PENDING = { label: '价格待定', hint: '咨询获取报价' } as const

export function routeStatusFor(price: number): RouteStatus {
  return price > 0 ? ROUTE_STATUS.ready : ROUTE_STATUS.inquiry
}

/** 自检 / 数据接入用：状态与价格矛盾时抛错（verify-trip-data 与 loadTrip 都会调用）。 */
export function assertRouteStatus(card: Pick<TripSummary, 'slug' | 'price' | 'status'>): void {
  const expected = routeStatusFor(card.price)
  if (card.status !== expected) throw new Error(`路线 ${card.slug}：price=${card.price} 时状态必须为「${expected}」，实际「${card.status}」`)
  if (!(card.price > 0) && READY_ONLY_STATUS_WORDS.some(word => card.status.includes(word))) throw new Error(`路线 ${card.slug}：无报价路线不得显示「${card.status}」`)
}

/** P2-3：shortLabel 必填且 ≤4 字（按字符计，不截断 title） */
export const SHORT_LABEL_MAX = 4
export function assertShortLabel(card: Pick<TripSummary, 'slug' | 'shortLabel'>): void {
  const length = [...(card.shortLabel?.trim() ?? '')].length
  if (!length) throw new Error(`路线 ${card.slug}：缺少 shortLabel`)
  if (length > SHORT_LABEL_MAX) throw new Error(`路线 ${card.slug}：shortLabel「${card.shortLabel}」超过 ${SHORT_LABEL_MAX} 字`)
}

/** 摘要只写价格，状态统一按矩阵派生。 */
function defineRoute(input: Omit<TripSummary, 'status'>): TripSummary {
  assertShortLabel(input)
  return { ...input, status: routeStatusFor(input.price) }
}

export const tripCard: TripSummary = defineRoute({
  slug: 'cangdong-12d',
  days: 12,
  nights: 11,
  price: 13880,
  start: '拉萨',
  end: '成都',
  vehicleLabel: '路虎车队 · 小团出发',
  priceBasis: '3 人 1 车',
  maxAltitude: 4728,
  title: '藏东秘境 · 川藏中线 12 日',
  shortLabel: '藏东',
  desc: '从南迦巴瓦的雪墙下到墨脱的雨林云海，再翻过金沙江，最后沿小金川回到成都。',
  hero: {
    titleLines: [routeCopy.title, routeCopy.titleEm],
    region: '西藏 · 四川',
    lede: routeCopy.lede,
    facts: ['12 天 11 晚', '2,400 km', '最高 4,728 m'],
    cover: {
      src: '/assets/img/hero-namcha-1440.webp',
      srcset: [720, 1080, 1440, 1920].map(width => `/assets/img/hero-namcha-${width}.webp ${width}w`).join(', '),
      width: 1920,
      height: 1080,
      alt: routeCopy.image.alt,
      caption: routeCopy.image.caption,
      position: '62% 48%',
      credit: {
        author: '钉钉',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Namcha_Barwa,_Tibet.jpg',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    },
  },
})

export const featuredTrip = tripCard

/** 第二条真实路线：藏南措美 2 天，与藏东 12 天各自独立的数据文件。 */
export const cuomeiTrip: TripSummary = defineRoute({
  slug: 'cuomei-2d',
  days: 2,
  nights: 1,
  price: 1680,
  start: '拉萨',
  end: '拉萨',
  vehicleLabel: '越野车队 · 小团出发',
  priceBasis: '3 人 1 车',
  maxAltitude: 4400,
  title: '藏南措美 · 古如拉措轻越野',
  shortLabel: '措美',
  desc: '翻岗巴拉山口看羊湖，绕到日托寺，穿过哲古草原住措美；第二天走 5 公里进沟，去看被雪山抱住的心形湖。',
  hero: {
    titleLines: ['羊湖以南', '古如拉措'],
    region: '西藏 · 山南',
    lede: '两天，从羊卓雍措一路往南，走到一座没有公路直达的心形湖。',
    facts: ['2 天 1 晚', '约 650 km', '最高 4,400 m'],
    cover: {
      src: '/assets/img/hero-yamdrok-1440.webp',
      srcset: [720, 1080, 1440, 1920].map(width => `/assets/img/hero-yamdrok-${width}.webp ${width}w`).join(', '),
      width: 1920,
      height: 1080,
      alt: '羊卓雍措湖面、湖湾与远处的雪山群',
      caption: '羊卓雍措 · 西藏山南',
      position: 'center 55%',
      credit: {
        author: 'Haogang0325',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Yamzho_Yumco_and_the_Snow_Mountain.jpg',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    },
  },
})

/** 每条路线一个独立摘要和 slug，不复制默认路线来制造其它路线。 */
export const routeCards: TripSummary[] = [tripCard, cuomeiTrip]
/** H-P1-16：路线列表为空时，首页只显示「新路线筹备中」，并隐藏指向不存在路线的咨询 / 行程入口。 */
export const hasRoutes = routeCards.length > 0
/** P2-3：只有一条路线时不需要归属提示，芯片全部隐藏 */
export const showRouteChips = routeCards.length > 1

/** 详情页日锚点（与 TripView / DaySection 的 #d1…#d12 一致）。 */
export function dayTarget(dayId: string, slug: string = featuredTrip.slug) {
  return { name: 'trip-detail', params: { slug }, hash: dayId ? `#${dayId}` : '#days' } as const
}

/** H-P1-13：三张带图的「为什么走这条线」，文字取自路线 JSON 的 whyCards（按 num 对应），图片为对应日行程素材。 */
export const notes = {
  eyebrow: 'FIELD NOTES',
  /** 标题直接点名路线，不再用含糊的「这条线」（首页有两条路线）。 */
  titleLines: [`${tripCard.title}，`, '值得被慢慢走完的三段风景。'] as [string, string],
  /** 图片：项目素材或已在页脚「图片来源」列出的 Wikimedia 实景；srcset 让卡片只拉 720 / 640 宽小图。 */
  cards: [
    { num: '01', dayId: 'd2', src: '/assets/img/itinerary/namcha-cover-720.webp', srcset: '/assets/img/itinerary/namcha-cover-720.webp 720w, /assets/img/itinerary/namcha-cover.webp 1920w', width: 720, height: 405, alt: '南迦巴瓦日照金山与江面皮划艇', position: 'center 40%' },
    // 02 不再复用首屏轮播的墨脱航拍（medog-wide），改用路线 JSON 已收录的墨脱云海项目素材（D5 图集），避免同页重复。
    { num: '02', dayId: 'd4', src: '/assets/img/itinerary/motuo-yunhai-4.webp', srcset: '/assets/img/itinerary/motuo-yunhai-4.webp 1200w', width: 1200, height: 1600, alt: '墨脱云海山谷晨雾', position: 'center 42%' },
    { num: '04', dayId: 'd7', src: '/assets/img/itinerary/sanse-blue-720.webp', srcset: '/assets/img/itinerary/sanse-blue-720.webp 720w, /assets/img/itinerary/sanse-blue.webp 1600w', width: 720, height: 427, alt: '边坝三色湖', position: 'center 55%' },
  ],
}

/** 首页 Hero 固定路线主张：与轮播风景分层，风景切换时不改变。 */
export const heroClaim = {
  eyebrow: 'ROUTE 01 · 西藏 → 四川',
  titleLines: [routeCopy.title, routeCopy.titleEm] as [string, string],
  lede: routeCopy.lede,
  facts: [
    `${tripCard.days} 天 ${tripCard.nights} 晚`,
    `${tripCard.start} → ${tripCard.end}`,
    `最高 ${tripCard.maxAltitude?.toLocaleString('zh-CN')} m`,
    `¥${tripCard.price.toLocaleString('zh-CN')} / 人`,
  ],
  primary: `看完整 ${tripCard.days} 天行程`,
  /** P0-1：有 consultHref 才是「预约咨询」，否则「咨询行程」；HeroSection 按当前路线重新计算 */
  secondary: consultEntryLabel(tripCard.consultHref),
}

/** 咨询入口：暂无真实联系渠道时，统一落到详情页费用区（#cost）的咨询按钮，不虚构联系方式。 */
export function consultTarget(slug: string = featuredTrip.slug) {
  return { name: 'trip-detail', params: { slug }, hash: '#cost' } as const
}

/**
 * P0-1：首页「咨询行程」（无渠道）点击时，在本次手势里先复制该路线的咨询信息，
 * 进入详情页滚到 #cost 后由费用汇总卡展示「已复制…」或手动复制文案。有渠道时入口直接是外链，不会走这里。
 */
export function startHomeConsult(card: TripSummary = featuredTrip) {
  if (card.consultHref?.trim()) return
  void copyConsultMessage(card.slug, buildConsultMessage({ ...card, basis: card.priceBasis }))
}

/** 深色页脚文案，取自路线 JSON 的 footerLine / footer.meta / footer.fine。 */
export const homeFooter = {
  line: { before: '12 天，', emphasis: '把藏东和川西', after: '连成一条没有人挤人的线。' },
  meta: [
    { k: '行程天数', v: `${tripCard.days} 天 ${tripCard.nights} 晚` },
    { k: '起止城市', v: `${tripCard.start} → ${tripCard.end}` },
    { k: '成行方式', v: tripCard.priceBasis ?? '' },
    { k: '报价', v: `${tripCard.price.toLocaleString('zh-CN')} 元 / 人` },
  ],
  fine: '本行程为越野穿越线路，部分路段为非铺装路面，实际行程可能因天气、路况、政策等因素调整，以出行前领队通知为准。',
}
