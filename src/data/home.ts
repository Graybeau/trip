/** 首页文案与结构数据 */
import { buildConsultMessage, consultEntryLabel, copyConsultMessage } from '@/composables/useConsult'
import { tripHref } from '@/composables/shareUrl'
import { promotionBasis, routePricingNow } from '@/composables/usePromotion'
import { DEFAULT_LOCALE, onLocaleChange, registerLocalePreloader, t, type AppLocale } from '@/i18n'
import { assignDeep, cloneContent, mergeOverlay } from '@/i18n/content'
import routePromotionSource from 'virtual:route-promotions'
import { validatePromotions } from './promotion'
import type { TripPromotion } from './types'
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

/** 路线类别：首页「全部 / 进藏 / 冬游西藏」分类筛选。英文枚举，不随界面语言翻译。 */
export type RouteCategory = 'enter' | 'winter'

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
  /** 首页类别归属：进藏 / 冬游西藏。同 group 的走法（A/B 线）必须同类，否则一张卡会被拆散。 */
  category: RouteCategory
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
  /**
   * 同一路线的不同走法（如川藏中线的 A/B 线反向）。
   * 同 group 的路线在详情页首屏互相切换；缺省表示这条线没有配对，不渲染切换器。
   */
  variant?: RouteVariant
}

export interface RouteVariant {
  /** 分组标识，同组可互相切换 */
  group: string
  /** 简短标识，如「A 线」/「B 线」 */
  label: string
  /** 集合地说明，如「拉萨集合」/「成都集合」 */
  note: string
  /** 可选：选择卡第二行的差异说明，如「拉萨 → 成都 · 先上高原再下行，海拔有起伏」；缺省时卡片只显示第一行 */
  summary?: string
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

/** 状态值保持中文（数据 / 校验脚本依赖），界面显示统一走 i18n */
export function routeStatusLabel(status: RouteStatus): string {
  return status === ROUTE_STATUS.ready ? t('status.ready') : t('status.inquiry')
}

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

/**
 * 特价团期唯一来源是路线 JSON 的 `promotions`（详情页同一份）；首页经虚拟模块只拿到这一个字段，不另写特价。
 * 摘要里的 price 始终是原价（= info.price），展示价由 promotionPricing(price, routePromotions(slug), now) 派生。
 */
export function routePromotions(slug: string): readonly TripPromotion[] | undefined {
  return Object.hasOwn(routePromotionSource, slug) ? routePromotionSource[slug] : undefined
}

/** 摘要只写价格，状态统一按矩阵派生；特价团期与原价的约束在这里随首页一起校验。 */
function defineRoute(input: Omit<TripSummary, 'status'>): TripSummary {
  assertShortLabel(input)
  validatePromotions(routePromotions(input.slug), input.price, (message: string): never => { throw new Error(`路线 ${input.slug}：${message}`) })
  return { ...input, status: routeStatusFor(input.price) }
}

const tripCardSource: TripSummary = defineRoute({
  slug: 'cangdong-12d',
  category: 'enter',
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
  variant: { group: 'cangdong-12d', label: 'A 线', note: '拉萨集合', summary: '拉萨 → 成都 · 先上高原再下行，海拔有起伏' },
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


/** B 线：与 A 线同一条川藏中线，反向走（成都集合、拉萨散团），独立 JSON 与独立住宿排期。 */
const tripCardSourceB: TripSummary = defineRoute({
  slug: 'cangdong-12d-b',
  category: 'enter',
  days: 12,
  nights: 11,
  price: 13880,
  start: '成都',
  end: '拉萨',
  vehicleLabel: '路虎车队 · 小团出发',
  priceBasis: '3 人 1 车',
  maxAltitude: 4728,
  title: '藏东秘境 · 川藏中线 B 线 12 日',
  shortLabel: '藏东B',
  desc: '从成都翻理小路进丹巴，过亚青寺与麦当劳线，再从边坝的冰川下到墨脱雨林，最后停在拉萨。',
  variant: { group: 'cangdong-12d', label: 'B 线', note: '成都集合', summary: '成都 → 拉萨 · 第 3 天上到 3390 m，爬升更急' },
  hero: {
    titleLines: ['从成都到拉萨', '反着走一遍'],
    region: '四川 · 西藏',
    lede: '反着走，海拔曲线更陡，风景的顺序也完全不同。',
    facts: ['12 天 11 晚', '2,400 km', '最高 4,728 m'],
    cover: {
      src: '/assets/img/hero-namcha-1440.webp',
      srcset: [720, 1080, 1440, 1920].map(width => `/assets/img/hero-namcha-${width}.webp ${width}w`).join(', '),
      width: 1920,
      height: 1080,
      alt: routeCopy.image.alt,
      caption: routeCopy.image.caption,
      position: '58% 52%',
      credit: {
        author: '钉钉',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Namcha_Barwa,_Tibet.jpg',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    },
  },
})


/** 第二条真实路线：藏南措美 2 天，与藏东 12 天各自独立的数据文件。 */
const cuomeiTripSource: TripSummary = defineRoute({
  slug: 'cuomei-2d',
  category: 'winter',
  days: 2,
  nights: 1,
  price: 1680,
  start: '拉萨',
  end: '拉萨',
  vehicleLabel: '越野车队 · 小团出发',
  priceBasis: '3 人 1 车',
  maxAltitude: 4400,
  title: '藏南措美 · 古如拉措轻徒步',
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


/** 第三条真实路线：藏南库拉岗日 6 天，独立数据文件。 */
const zangnanTripSource: TripSummary = defineRoute({
  slug: 'zangnan-6d',
  category: 'winter',
  days: 6,
  nights: 5,
  price: 6880,
  start: '拉萨',
  end: '拉萨',
  vehicleLabel: '越野车队 · 小团出发',
  priceBasis: '3 人 1 车',
  maxAltitude: 5000,
  title: '藏南措美 · 库拉岗日轻徒步',
  shortLabel: '藏南',
  desc: '经羊湖喀庆拉、日托寺与哲古草原入措美，走古如拉措到拉康；贡嘎措皮划艇后住措玉，看库拉岗日日照金山与白马林措，经桑耶、雍布拉康回拉萨。',
  hero: {
    titleLines: ['羊湖以南', '库拉岗日'],
    region: '西藏 · 山南',
    lede: '六天，从羊卓雍措一路往南，走到库拉岗日脚下的措玉村。',
    facts: ['6 天 5 晚', '约 1,200 km', '最高 ~5,000 m'],
    cover: {
      src: '/assets/img/hero-gonggacuo-1440.webp',
      srcset: [720, 1080, 1440, 1920].map(width => `/assets/img/hero-gonggacuo-${width}.webp ${width}w`).join(', '),
      width: 1920,
      height: 1080,
      alt: '贡嘎措湖面金色反光中的两艘皮划艇',
      caption: '贡嘎措 · 西藏山南',
      position: 'center 50%',
      credit: {
        author: '用户提供',
        sourceUrl: '',
        license: '项目素材',
        licenseUrl: '',
      },
    },
  },
})

/** 第四条真实路线：珠峰环线 9 天，拉萨起止，沿喜马拉雅走到珠峰脚下。已报价 ¥11800。 */
const zhufengTripSource: TripSummary = defineRoute({
  slug: 'zhufeng-9d',
  category: 'winter',
  days: 9,
  nights: 8,
  price: 11800,
  start: '拉萨',
  end: '拉萨',
  vehicleLabel: '越野车队 · 小团出发',
  priceBasis: '3 人 1 车',
  maxAltitude: 5200,
  title: '珠峰环线 · 喜马拉雅 9 日',
  shortLabel: '珠峰',
  desc: '从羊湖、普莫雍错南下措玉看库拉岗日，经洛扎双湖与卓木拉日到岗巴，沿边境公路直插珠峰，再翻卓奥友、希夏邦马一线回日喀则与拉萨。',
  hero: {
    titleLines: ['沿喜马拉雅', '走到珠峰脚下'],
    region: '西藏 · 日喀则',
    lede: '九天，沿喜马拉雅由东向西，把珠峰和一路的湖泊雪峰连成一条线。',
    facts: ['9 天 8 晚', '拉萨往返', '最高 ~5,200 m'],
    cover: {
      src: 'https://static.aboutmeking.cn/common/linshi/YangHu/%E8%87%AA%E9%A9%BE318%E5%B7%9D%E8%97%8F%E5%8D%97%E7%BA%BF__%E7%BE%8A%E6%B9%96%E6%89%93%E5%8D%A1%E6%9D%8E%E7%8E%B0%E5%90%8C%E6%AC%BE%E6%9C%BA%E4%BD%8D.jpg',
      width: 3442,
      height: 4590,
      alt: '羊湖（羊卓雍措）雪山湖泊打卡实拍',
      caption: '羊湖 · 西藏山南',
      position: 'center 45%',
      credit: {
        author: '用户提供',
        sourceUrl: '',
        license: '项目素材',
        licenseUrl: '',
      },
    },
  },
})

/** 第五条真实路线：喜马拉雅边境线 8 天，拉萨起止，经山南、亚东、定结走到珠峰南麓。¥7880，3 人成行 / 每车 3-4 人。 */
const himalayaBorderTripSource: TripSummary = defineRoute({
  slug: 'himalaya-border-8d',
  category: 'winter',
  days: 8,
  nights: 7,
  price: 7880,
  start: '拉萨',
  end: '拉萨',
  vehicleLabel: '越野车队 · 3 人成行',
  priceBasis: '3 人成行 · 每车 3-4 人',
  maxAltitude: 5200,
  title: '喜马拉雅边境线 · 珠峰南麓',
  shortLabel: '边境线',
  desc: '从拉萨沿边境公路南下，经库拉岗日、卡久寺到亚东，看过干城章嘉与卓木拉日，再往珠峰脚下的定日，经日喀则回拉萨。',
  variant: { group: 'himalaya-border', label: 'A 线', note: '8 天 · 定日直返', summary: '岗嘎 → 定日 · 经加乌拉山口直抵珠峰南麓' },
  hero: {
    titleLines: ['沿边境线', '走到珠峰南麓'],
    region: '西藏 · 山南 — 日喀则',
    lede: '八天，把喜马拉雅南麓的雪山、湖泊和冰川连成一条边境线。',
    facts: ['8 天 7 晚', '拉萨往返', '最高 ~5,200 m'],
    cover: {
      src: 'https://static.aboutmeking.cn/common/linshi/KuLaGangRi/ogfVtW7HBfDep0xEVlFpaIALJ0A3QgF0kxAQ5A~tplv-dy-aweme-images_q75.webp',
      width: 1440,
      height: 2160,
      alt: '库拉岗日雪山与湖泊实拍',
      caption: '库拉岗日 · 西藏山南',
      position: 'center 45%',
      credit: {
        author: '用户提供',
        sourceUrl: '',
        license: '项目素材',
        licenseUrl: '',
      },
    },
  },
})

/**
 * 边境线 B 线：D1—D6 与 A 线完全相同，D7 起改走萨嘎、吉隆沟，D10 回拉萨。
 * 与 A 线合并为同一张产品卡（variant.group），A 线 ¥7,880 / B 线 ¥10,880。
 */
const himalayaBorderTripSourceB: TripSummary = defineRoute({
  slug: 'himalaya-border-10d-b',
  category: 'winter',
  days: 10,
  nights: 9,
  price: 10880,
  start: '拉萨',
  end: '拉萨',
  vehicleLabel: '越野车队 · 3 人成行',
  priceBasis: '3 人成行 · 每车 3-4 人',
  maxAltitude: 5200,
  title: '喜马拉雅边境线 · 珠峰南麓 B 线',
  shortLabel: '边境B',
  desc: '前六天与 A 线相同，从岗嘎往西经佩枯措到萨嘎，翻孔塘拉姆山口下到吉隆沟，看国王峰日出，再经加乌拉山口回定日、日喀则到拉萨。',
  variant: { group: 'himalaya-border', label: 'B 线', note: '10 天 · 经吉隆沟', summary: '岗嘎 → 萨嘎 → 吉隆 → 定日 · 多两天经孔塘拉姆山口与吉隆沟' },
  hero: {
    titleLines: ['沿边境线', '走到珠峰南麓'],
    region: '西藏 · 山南 — 日喀则',
    lede: '十天，沿喜马拉雅南麓绕行萨嘎与吉隆沟，把雪山、湖泊、冰川和边境公路连成一条线。',
    facts: ['10 天 9 晚', '拉萨往返', '最高 ~5,200 m'],
    cover: {
      src: 'https://static.aboutmeking.cn/common/linshi/KuLaGangRi/ogfVtW7HBfDep0xEVlFpaIALJ0A3QgF0kxAQ5A~tplv-dy-aweme-images_q75.webp',
      width: 1440,
      height: 2160,
      alt: '库拉岗日雪山与湖泊实拍',
      caption: '库拉岗日 · 西藏山南',
      position: 'center 45%',
      credit: {
        author: '用户提供',
        sourceUrl: '',
        license: '项目素材',
        licenseUrl: '',
      },
    },
  },
})

/** 简体中文源摘要（只读）：loadTrip 用它与路线 JSON 源数据比对，不受界面语言影响。 */
export const routeCardSources: readonly TripSummary[] = [tripCardSource, tripCardSourceB, cuomeiTripSource, zangnanTripSource, zhufengTripSource, himalayaBorderTripSource, himalayaBorderTripSourceB]

/** 首页其它可翻译文案的简中源（i18n overlay 与 verify-i18n 以它为骨架） */
const homeCopySource = {
  heroClaimEyebrow: 'ROUTE 01 · 西藏 → 四川',
  notesCards: [
    { num: '01', dayId: 'd2', src: '/assets/img/itinerary/namcha-cover-720.webp', srcset: '/assets/img/itinerary/namcha-cover-720.webp 720w, /assets/img/itinerary/namcha-cover.webp 1920w', width: 720, height: 405, alt: '南迦巴瓦日照金山与江面皮划艇', position: 'center 40%' },
    // 02 不再复用首屏轮播的墨脱航拍（medog-wide），改用路线 JSON 已收录的墨脱云海项目素材（D5 图集），避免同页重复。
    { num: '02', dayId: 'd4', src: '/assets/img/itinerary/motuo-yunhai-4.webp', srcset: '/assets/img/itinerary/motuo-yunhai-4.webp 1200w', width: 1200, height: 1600, alt: '墨脱云海山谷晨雾', position: 'center 42%' },
    { num: '04', dayId: 'd7', src: '/assets/img/itinerary/sanse-blue-720.webp', srcset: '/assets/img/itinerary/sanse-blue-720.webp 720w, /assets/img/itinerary/sanse-blue.webp 1600w', width: 720, height: 427, alt: '边坝三色湖', position: 'center 55%' },
  ],
  footerLine: { before: '12 天，', emphasis: '把藏东和川西', after: '连成一条没有人挤人的线。' },
}

/**
 * i18n 二期：首页内容 overlay 的骨架。routes 按 slug 分键，overlay 文件为 `i18n/home.<locale>.json`。
 * 导出给 scripts/verify-i18n.mjs / gen-zh-tw.mjs 使用。
 */
export const homeContentSource = {
  routes: Object.fromEntries(routeCardSources.map(card => [card.slug, card])) as Record<string, TripSummary>,
  copy: homeCopySource,
}

const HOME_OVERLAYS: Partial<Record<AppLocale, unknown>> = {}
const HOME_OVERLAY_LOADERS: Partial<Record<AppLocale, () => Promise<{ default: unknown }>>> = {
  en: () => import('./i18n/home.en.json'),
  'zh-TW': () => import('./i18n/home.zh-TW.json'),
}

registerLocalePreloader(async locale => {
  if (locale === DEFAULT_LOCALE || HOME_OVERLAYS[locale]) return
  const loader = HOME_OVERLAY_LOADERS[locale]
  if (loader) HOME_OVERLAYS[locale] = (await loader()).default
})

/** 当前语言的首页内容：同一个对象，切换语言时原地改写文字字段，组件与导出引用保持不变 */
const homeState = cloneContent(homeContentSource)
export function localizeHomeContent(locale: AppLocale) {
  return mergeOverlay(homeContentSource, HOME_OVERLAYS[locale])
}
onLocaleChange(locale => assignDeep(homeState, localizeHomeContent(locale)), true)

export const tripCard: TripSummary = homeState.routes[tripCardSource.slug]!
export const featuredTrip = tripCard
export const tripCardB: TripSummary = homeState.routes[tripCardSourceB.slug]!
export const cuomeiTrip: TripSummary = homeState.routes[cuomeiTripSource.slug]!
export const zangnanTrip: TripSummary = homeState.routes[zangnanTripSource.slug]!
export const zhufengTrip: TripSummary = homeState.routes[zhufengTripSource.slug]!
export const himalayaBorderTrip: TripSummary = homeState.routes[himalayaBorderTripSource.slug]!
export const himalayaBorderTripB: TripSummary = homeState.routes[himalayaBorderTripSourceB.slug]!

/** 每条路线一个独立摘要和 slug，不复制默认路线来制造其它路线。（随界面语言切换文字） */
export const routeCards: TripSummary[] = routeCardSources.map(card => homeState.routes[card.slug]!)
/** 按类别筛选首页路线；'all' 返回全部。供类别切换 tab 使用，简中源与本地化对象是同一批引用。 */
export function routeCardsByCategory(category: RouteCategory | 'all'): TripSummary[] {
  return category === 'all' ? routeCards : routeCards.filter(card => card.category === category)
}
/** H-P1-16：路线列表为空时，首页只显示「新路线筹备中」，并隐藏指向不存在路线的咨询 / 行程入口。 */
export const hasRoutes = routeCards.length > 0
/** P2-3：只有一条路线时不需要归属提示，芯片全部隐藏 */
export const showRouteChips = routeCards.length > 1

/**
 * 同一条路线的全部走法（含当前这条），按 routeCardSources 的定义顺序排（A 线在前）。
 * 少于 2 条时返回空数组——只有一种走法的路线不渲染切换器。
 */
export function routeVariantGroup(slug: string): readonly TripSummary[] {
  const group = routeCardSources.find(card => card.slug === slug)?.variant?.group
  if (!group) return []
  const order = routeCardSources.map(card => card.slug)
  return routeCards
    .filter(card => card.variant?.group === group)
    .sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug))
}

/** 详情页日锚点（与 TripView / DaySection 的 #d1…#d12 一致）；短码路径不暴露路线 slug。 */
export function dayTarget(dayId: string, slug: string = featuredTrip.slug) {
  return tripHref(slug, dayId ? `#${dayId}` : '#days')
}

/** H-P1-13：三张带图的「为什么走这条线」，文字取自路线 JSON 的 whyCards（按 num 对应），图片为对应日行程素材。 */
export const notes = {
  /** 标题直接点名路线，不再用含糊的「这条线」（首页有两条路线）；路线名随内容语言切换 */
  get titleLines(): [string, string] {
    return [t('home.notesTitleLine1', { title: tripCard.title }), t('home.notesTitleLine2')]
  },
  /** 图片：项目素材或已在页脚「图片来源」列出的 Wikimedia 实景；srcset 让卡片只拉 720 / 640 宽小图。alt 随语言切换。 */
  cards: homeState.copy.notesCards,
}

/** 首页 Hero 固定路线主张：与轮播风景分层，风景切换时不改变。 */
export const heroClaim = {
  get eyebrow() { return homeState.copy.heroClaimEyebrow },
  get titleLines(): [string, string] { return tripCard.hero?.titleLines ?? [routeCopy.title, routeCopy.titleEm] },
  get lede() { return tripCard.hero?.lede ?? routeCopy.lede },
  /** UI 文案用 getter，随界面语言重算 */
  get facts() {
    return [
      t('common.daysNights', { days: tripCard.days, nights: tripCard.nights }),
      `${tripCard.start} → ${tripCard.end}`,
      t('common.maxAltitude', { altitude: tripCard.maxAltitude?.toLocaleString('zh-CN') ?? '' }),
      t('price.yuanPerPerson', { price: tripCard.price.toLocaleString('zh-CN') }),
    ]
  },
  get primary() {
    return t('home.seeFullDays', { days: tripCard.days })
  },
  /** P0-1：有 consultHref 才是「预约咨询」，否则「咨询行程」；HeroSection 按当前路线重新计算 */
  get secondary() {
    return consultEntryLabel(tripCard.consultHref)
  },
}

/** 咨询入口：暂无真实联系渠道时，统一落到详情页费用区（#cost）的咨询按钮，不虚构联系方式。 */
export function consultTarget(slug: string = featuredTrip.slug) {
  return tripHref(slug, '#cost')
}

/**
 * P0-1：首页「咨询行程」（无渠道）点击时，在本次手势里先复制该路线的咨询信息，
 * 进入详情页滚到 #cost 后由费用汇总卡展示「已复制…」或手动复制文案。有渠道时入口直接是外链，不会走这里。
 */
export function startHomeConsult(card: TripSummary = featuredTrip) {
  if (card.consultHref?.trim()) return
  // 与详情页费用区同口径：特价团期有效时写明特价与原价
  const { active } = routePricingNow(card)
  void copyConsultMessage(card.slug, buildConsultMessage({ ...card, basis: promotionBasis(active, card.priceBasis), promo: active ? { label: active.label, price: active.price } : undefined }))
}

export interface HeroOrbitPhoto {
  src: string
  ring: 'outer' | 'middle' | 'inner'
  baseTiltDeg: number
}

/** 首页首屏三层环绕转图素材（外层 20 + 中层 14 + 内层 9，共 43 张）：全量本地压缩 WebP，涵盖贡嘎措/库拉岗日/白马林措/阿米直米/宗措/娘宗玛觉/珠峰/国王峰/加乌拉。 */
export const heroOrbitPhotos: readonly HeroOrbitPhoto[] = [
  { src: '/assets/img/itinerary/namcha-cover-720.webp', ring: 'outer', baseTiltDeg: -16 },
  { src: '/assets/img/itinerary/motuo-yunhai-4.webp', ring: 'outer', baseTiltDeg: 18 },
  { src: '/assets/img/itinerary/sanse-blue-720.webp', ring: 'outer', baseTiltDeg: -22 },
  { src: '/assets/img/itinerary/lulang-wide-640.webp', ring: 'outer', baseTiltDeg: 14 },
  { src: '/assets/img/itinerary/yamdrok-wide-640.webp', ring: 'outer', baseTiltDeg: -12 },
  { src: '/assets/img/itinerary/parlung-wide-640.webp', ring: 'outer', baseTiltDeg: 20 },
  { src: '/assets/img/itinerary/jiaju-wide-640.webp', ring: 'outer', baseTiltDeg: -18 },
  { src: '/assets/img/itinerary/medog-wide-640.webp', ring: 'outer', baseTiltDeg: 12 },
  { src: '/assets/img/itinerary/gonggacuo-1.webp', ring: 'outer', baseTiltDeg: -20 },
  { src: '/assets/img/itinerary/kulagangri-1.webp', ring: 'outer', baseTiltDeg: 16 },
  { src: '/assets/img/itinerary/yumbulagang-1.webp', ring: 'outer', baseTiltDeg: -14 },
  { src: '/assets/img/itinerary/baipulong-peak.webp', ring: 'outer', baseTiltDeg: 22 },
  { src: '/assets/img/itinerary/gonggacuo-kayak-2.webp', ring: 'outer', baseTiltDeg: -15 },
  { src: '/assets/img/itinerary/kulagangri-sunrise.webp', ring: 'outer', baseTiltDeg: 17 },
  { src: '/assets/img/itinerary/baimalincuo-hike-1.webp', ring: 'outer', baseTiltDeg: -19 },
  { src: '/assets/img/itinerary/zhufeng-sunrise-1.webp', ring: 'outer', baseTiltDeg: 14 },
  { src: '/assets/img/itinerary/guowangfeng-1.webp', ring: 'outer', baseTiltDeg: -16 },
  { src: '/assets/img/itinerary/jiawula-1.webp', ring: 'outer', baseTiltDeg: 20 },
  { src: '/assets/img/itinerary/zongcuo-1.webp', ring: 'outer', baseTiltDeg: -18 },
  { src: '/assets/img/itinerary/amazhimi-1.webp', ring: 'outer', baseTiltDeg: 15 },
  { src: '/assets/img/itinerary/sejila-peak.webp', ring: 'middle', baseTiltDeg: 18 },
  { src: '/assets/img/itinerary/yigong-valley.webp', ring: 'middle', baseTiltDeg: -22 },
  { src: '/assets/img/itinerary/jiesigou-lake.webp', ring: 'middle', baseTiltDeg: 24 },
  { src: '/assets/img/itinerary/namcha-wide-640.webp', ring: 'middle', baseTiltDeg: -16 },
  { src: '/assets/img/itinerary/kaqingla-1.webp', ring: 'middle', baseTiltDeg: 14 },
  { src: '/assets/img/itinerary/xianggela-glacier.webp', ring: 'middle', baseTiltDeg: -20 },
  { src: '/assets/img/itinerary/yamdrok-lake.webp', ring: 'middle', baseTiltDeg: 20 },
  { src: '/assets/img/itinerary/bomi-tongmai-forest.webp', ring: 'middle', baseTiltDeg: -18 },
  { src: '/assets/img/itinerary/gonggacuo-kayak.webp', ring: 'middle', baseTiltDeg: 16 },
  { src: '/assets/img/itinerary/kulagangri-4.webp', ring: 'middle', baseTiltDeg: -19 },
  { src: '/assets/img/itinerary/niangzongmajue-1.webp', ring: 'middle', baseTiltDeg: 15 },
  { src: '/assets/img/hero-gonggacuo-1440.webp', ring: 'middle', baseTiltDeg: -14 },
  { src: '/assets/img/itinerary/zhufeng-sunrise-2.webp', ring: 'middle', baseTiltDeg: 19 },
  { src: '/assets/img/itinerary/jiawula-2.webp', ring: 'middle', baseTiltDeg: -17 },
  { src: '/assets/img/itinerary/dawa-shenshan-5.webp', ring: 'inner', baseTiltDeg: -16 },
  { src: '/assets/img/itinerary/foyu-dune.webp', ring: 'inner', baseTiltDeg: 20 },
  { src: '/assets/img/itinerary/kajiu-temple-1.webp', ring: 'inner', baseTiltDeg: -18 },
  { src: '/assets/img/itinerary/lixiaolu-valley.webp', ring: 'inner', baseTiltDeg: 16 },
  { src: '/assets/img/itinerary/sekhar-temple-1.webp', ring: 'inner', baseTiltDeg: -14 },
  { src: '/assets/img/itinerary/yigong-switchbacks.webp', ring: 'inner', baseTiltDeg: 22 },
  { src: '/assets/img/itinerary/gonggacuo-2.webp', ring: 'inner', baseTiltDeg: -15 },
  { src: '/assets/img/itinerary/kulagangri-2.webp', ring: 'inner', baseTiltDeg: 18 },
  { src: '/assets/img/itinerary/guowangfeng-2.webp', ring: 'inner', baseTiltDeg: -20 },
]

/** 深色页脚文案，取自路线 JSON 的 footerLine / footer.meta / footer.fine。 */
export const homeFooter = {
  get line() { return homeState.copy.footerLine },
  get meta() {
    return [
      { k: t('cost.days'), v: t('common.daysNights', { days: tripCard.days, nights: tripCard.nights }) },
      { k: t('cost.cities'), v: `${tripCard.start} → ${tripCard.end}` },
      { k: t('cost.basis'), v: tripCard.priceBasis ?? '' },
      { k: t('cost.perPerson'), v: t('price.yuanPerPerson', { price: tripCard.price.toLocaleString('zh-CN') }) },
    ]
  },
  get fine() {
    return t('home.footerFine')
  },
}
