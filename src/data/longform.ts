import { currentLocale, DEFAULT_LOCALE, registerLocalePreloader, type AppLocale } from '@/i18n'
import { mergeOverlay } from '@/i18n/content'

/**
 * 手帐长图：按路线 slug 挂营销资源。
 * RouteStorySection 渲染长图，TripNav 据此决定是否显示「手帐」导航项。
 */
export interface Longform {
  title: string
  stops: string[]
  alt: string
  webp: string
  jpg: string
  webp2x: string
  jpg2x: string
  width: number
  height: number
  lqip: string
}

const base = '/assets/img/marketing/cangdong-12d-longform'

const LONGFORMS: Record<string, Longform> = {
  'cangdong-12d': {
    title: '风遇藏东',
    stops: ['南迦巴瓦', '墨脱云海', '易贡藏布大峡谷', '三色湖 · 祥格拉', '盘山天路', '甲居藏寨', '理小路'],
    alt: '「风遇藏东 · 山海尽浪漫」手帐长图：从南迦巴瓦日照金山与江面皮划艇开始，依次贴着墨脱云海雨林、易贡藏布大峡谷、三色湖与祥格拉雪山、绝壁盘山公路、丹巴甲居藏寨、理小路草坡的照片与手写短句，结尾是高原湖泊与「慢行以悦心」的旅行寄语。',
    webp: `${base}.webp`,
    jpg: `${base}.jpg`,
    webp2x: `${base}-1440.webp`,
    jpg2x: `${base}-1440.jpg`,
    width: 720,
    height: 4113,
    lqip: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCACJABgDASIAAhEBAxEB/8QAGwAAAgMBAQEAAAAAAAAAAAAAAAQDBQYCAQf/xAAxEAACAQMDAgQEBAcAAAAAAAABAgMABBEFEiETMSJBUXEGYcHRFDKBsSMzNDVScpH/xAAXAQEBAQEAAAAAAAAAAAAAAAABAgAD/8QAHBEAAgIDAQEAAAAAAAAAAAAAAAECEQMhMUES/9oADAMBAAIRAxEAPwDVGFuoZA3yxjsPvUX4d9oAYjDlvy96pbX4jVhid9o/y5Bpa++KJdpjsiQfOZvoPrUSjK+AoQauzTM0du7vNNGm85wzYxRXzeaeSV2aSQsxPJJ5NFdVon4RNFA7jwRljULqVYqyEEe9bQW9lY3AhCOXxndwa7l0jT7iI78HB5ZWwR74qHLfDpVLpgyBz/DB/U0VtYfhiwVWUTTvnud+P2FFNoi2N3ui295O1w0k6SnH5X8PHbjFR6fpsWjQ3MrzBkZQzeHAXbnnuT515qesLZztA0YY4UKC2NxP2qZ/wGpI1tvUkrnwNyPmDU7KJ7a4hmlGx4yduVCk5x64/Wil9N0eDT7lpoZZHBTYA5BCjOfKikBq4sLKabqT20ckuMB2j3ED3qGy0W0tJTJB1MMhUq7kjGfQ9u1Vmqa1dWutS28TjYoXA2Z7gHypu11JmvoIZb62kd229OJST28z2FNa6FlskCxjCYA9KK9icuGzjg+VFBip1OTSkvGF1bxvLgFmZCTjHHNT6db6a3TntLWFTyVZV5HlxXt7pBu7s3AupYiVA2r2HzqOCSCxuIrVr0NJGCGDry2eRz5d6KszLaiuFdt+07eO45opML3epWtnKEnnijOMkMTnHtik7nS7K61M3HXxPlSV3A8jGBjHtXeo6NFf3XXedo/AFwFB7Z+9cR6GseqLem43ESdQqyc9vXNYaTLVUG/fnJI59KK8hj6e7xAg+g7UVgMnrszrq8yiTHAwMduBSEaTXcmwGSZ8btoPAFbOewt5pjK4Ac4z28qUu9LdLYjT5OnOcAOR5efb1qGpFRqym+HIp4tWQvHIEKupYqQPb3opzRtGvLLVWuLuRJMqQCpJOfnnyopgtGlV6GfiDUm0xoCscbdUMMuPTH3qut9euY7ZGuHVndmIwQBjjGOO1ahraKdgZYlfb2LKDj2zXJRC3T+eNuFwPYYpd+G8ENI1M6hJIuCAigkkg8n2oqyS1it8tGiqzdyFAz/yilX6BXy67a208kbB8qdpGPMVCNct2nDxxOzE55OPpWd1v+5XH+5qZ/6mT2H7Crz/ADjgmltnHHKUpNXw0lvfSSzDrxnk4UqOAKKX07+alFcoNtHY/9k=',
  },
}

/** i18n 二期：简中源骨架（按 slug 分键）；overlay 为 `i18n/longform.<locale>.json`，只含 title / stops / alt */
export const longformContentSource: Readonly<Record<string, Longform>> = LONGFORMS
const LONGFORM_OVERLAYS: Partial<Record<AppLocale, unknown>> = {}
const LONGFORM_OVERLAY_LOADERS: Partial<Record<AppLocale, () => Promise<{ default: unknown }>>> = {
  en: () => import('./i18n/longform.en.json'),
  'zh-TW': () => import('./i18n/longform.zh-TW.json'),
}
const cache = new Map<AppLocale, Record<string, Longform>>()

registerLocalePreloader(async locale => {
  if (locale === DEFAULT_LOCALE || LONGFORM_OVERLAYS[locale]) return
  const loader = LONGFORM_OVERLAY_LOADERS[locale]
  if (loader) {
    LONGFORM_OVERLAYS[locale] = (await loader()).default
    cache.delete(locale)
  }
})

/** 按当前（或指定）语言返回长图文案；长图本身是中文手写图，只翻译标题与 alt。 */
export function getLongform(slug: string, locale: AppLocale = currentLocale.value): Longform | null {
  if (!Object.hasOwn(LONGFORMS, slug)) return null
  let localized = cache.get(locale)
  if (!localized) {
    localized = mergeOverlay(LONGFORMS, LONGFORM_OVERLAYS[locale])
    cache.set(locale, localized)
  }
  return localized[slug] ?? null
}
