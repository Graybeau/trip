import { currentLocale, DEFAULT_LOCALE, type AppLocale } from '@/i18n'
import { routeCards } from './home'
import rawSpots from './spot-marquee.json'

export interface SpotMarqueeItem {
  id: string
  slug: string
  dayId: string
  dayLabel: string
  routeShortLabel: string
  title: string
  category: string
  thumb: string
  alt: string
}

type RawSpot = (typeof rawSpots)[number]
type SpotLocaleMap = Record<string, { title: string; category?: string }>

export const SPOT_ROUTE_COUNT = routeCards.length
export const SPOT_TOTAL_COUNT = rawSpots.length

/** 获取当前语言下的全部路线去重景点列表（含封面缩略图与所属路线短标签）。 */
export function getSpotMarqueeItems(locale: AppLocale = currentLocale.value): SpotMarqueeItem[] {
  const shortLabelBySlug = new Map(routeCards.map(route => [route.slug, route.shortLabel]))
  return rawSpots.map((item: RawSpot) => {
    const localized = locale !== DEFAULT_LOCALE
      ? (item as { i18n?: SpotLocaleMap }).i18n?.[locale]
      : undefined
    return {
      id: `${item.slug}-${item.dayId}-${item.title}`,
      slug: item.slug,
      dayId: item.dayId,
      dayLabel: item.dayLabel,
      routeShortLabel: shortLabelBySlug.get(item.slug) ?? item.slug,
      title: localized?.title ?? item.title,
      category: localized?.category ?? item.category,
      thumb: item.thumb,
      alt: item.alt,
    }
  })
}
