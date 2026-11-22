import type { HeroSlideRef, ItineraryImage, TripDetail } from './types'

/**
 * 详情页首屏轮播的选图规则（纯函数，无 DOM 依赖；verify-trip-data 可在 Node 里直接调用）。
 *
 * - 配了 `info.heroSlides`：按数组顺序取 `images` 里同 src 的图，第一张固定为 cover；
 * - 没配：cover + images 里宽 ≥ 1440 的横图（宽 / 高 ≥ 1.3）；不足 5 张时放宽到宽 ≥ 1200；
 * - 两种方式都去重（同 src，或 alt 相同视为同一张照片的不同导出），最多 5 张；
 * - 自动选图在同一档内先每个景点挑一张（文件名首段，如 baipulong / sanse），避免连播三张同一处；再按宽度从大到小补满。
 */

export interface HeroSlide {
  src: string
  /** 只有 cover 带多档 srcset；其它图是单档原图 */
  srcset?: string
  sizes: string
  alt: string
  width: number
  height: number
  /** CSS object-position，默认 center */
  objectPosition: string
}

/** 自动选图的张数上限（只挑横图，轮播不宜过长） */
export const HERO_SLIDE_LIMIT = 5
/** 手动配置的上限：景点封面按行程顺序全量接入时可超过自动选图的 5 张 */
export const HERO_CONFIGURED_LIMIT = 24
export const HERO_MIN_WIDTH = 1440
export const HERO_RELAXED_MIN_WIDTH = 1200
export const HERO_MIN_RATIO = 1.3
/** 轮播贴满视口宽度 */
const HERO_SIZES = '100vw'

type HeroSource = { info: Pick<TripDetail['info'], 'cover' | 'heroSlides'>; images?: ItineraryImage[] }

const refSrc = (ref: HeroSlideRef) => (typeof ref === 'string' ? ref : ref.src)

export const isHeroLandscape = (image: Pick<ItineraryImage, 'width' | 'height'>) =>
  image.height > 0 && image.width / image.height >= HERO_MIN_RATIO

/** 同一张照片：同 src，或 alt 完全相同（如 hero-gonggacuo-1440 与 gonggacuo-kayak） */
function sameShot(a: ItineraryImage, b: ItineraryImage) {
  if (a.src === b.src) return true
  const altA = a.alt?.trim()
  return !!altA && altA === b.alt?.trim()
}

/** 景点分组键：文件名去掉扩展名、hero- 前缀与尺寸 / 序号后缀，取首段，如 /itinerary/baipulong-raft-1.webp → baipulong */
export function heroPhotoGroup(src: string) {
  const name = (src.split('/').pop() ?? src).replace(/\.[a-z0-9]+$/i, '').replace(/^hero-/, '')
  return name.split('-')[0] ?? name
}

function autoPick(cover: ItineraryImage | undefined, images: ItineraryImage[]): ItineraryImage[] {
  const picked: ItineraryImage[] = cover ? [cover] : []
  const groups = new Set(picked.map(image => heroPhotoGroup(image.src)))
  const isNew = (image: ItineraryImage) => !picked.some(item => sameShot(item, image))
  const tiers = [
    images.filter(image => image.width >= HERO_MIN_WIDTH && isHeroLandscape(image)),
    images.filter(image => image.width >= HERO_RELAXED_MIN_WIDTH && image.width < HERO_MIN_WIDTH && isHeroLandscape(image)),
  ]
  for (const tier of tiers) {
    // 第一轮按原顺序每个景点最多一张；第二轮按宽度从大到小补满（全宽轮播优先高分辨率）。
    // 只有上一档不够 5 张时才进入下一档（放宽到 ≥1200）
    const byWidth = [...tier].sort((a, b) => b.width - a.width)
    for (const distinctOnly of [true, false]) {
      for (const image of distinctOnly ? tier : byWidth) {
        if (picked.length >= HERO_SLIDE_LIMIT) return picked
        if (!isNew(image)) continue
        const group = heroPhotoGroup(image.src)
        if (distinctOnly && groups.has(group)) continue
        picked.push(image)
        groups.add(group)
      }
    }
  }
  return picked
}

function configuredPick(cover: ItineraryImage | undefined, images: ItineraryImage[], refs: HeroSlideRef[]): ItineraryImage[] {
  const bySrc = new Map(images.map(image => [image.src, image]))
  const picked: ItineraryImage[] = cover ? [cover] : []
  for (const ref of refs) {
    const src = refSrc(ref)
    const base = cover && src === cover.src ? cover : bySrc.get(src)
    if (!base) continue
    const image = typeof ref === 'string' || !ref.objectPosition ? base : { ...base, objectPosition: ref.objectPosition }
    const existing = picked.findIndex(item => sameShot(item, image))
    // 写了 cover 只用来给封面指定 objectPosition，不重复入列
    if (existing >= 0) {
      if (existing === 0 && image !== base) picked[0] = image
      continue
    }
    picked.push(image)
  }
  return picked.slice(0, HERO_CONFIGURED_LIMIT)
}

/** 选出的原始图片（保留 author / license 等，页脚「图片来源」可直接复用） */
export function pickHeroImages(detail: HeroSource): ItineraryImage[] {
  const { cover, heroSlides } = detail.info
  const images = detail.images ?? []
  return heroSlides?.length ? configuredPick(cover, images, heroSlides) : autoPick(cover, images)
}

export function toHeroSlide(image: ItineraryImage): HeroSlide {
  return {
    src: image.src,
    srcset: image.srcset,
    sizes: HERO_SIZES,
    alt: image.alt,
    width: image.width,
    height: image.height,
    objectPosition: image.objectPosition ?? image.position ?? 'center',
  }
}

export function buildHeroSlides(detail: HeroSource): HeroSlide[] {
  return pickHeroImages(detail).map(toHeroSlide)
}

/** 数据校验：heroSlides 里的 src 必须存在于 images（或等于 cover），供 verify-trip-data / validateTrip 调用 */
export function validateHeroSlides(detail: HeroSource): string[] {
  const refs = detail.info.heroSlides
  if (!refs?.length) return []
  const known = new Set((detail.images ?? []).map(image => image.src))
  if (detail.info.cover) known.add(detail.info.cover.src)
  const errors: string[] = []
  const seen = new Set<string>()
  for (const ref of refs) {
    const src = refSrc(ref)
    if (!known.has(src)) errors.push(`heroSlides 引用了 images 里不存在的图片：${src}`)
    if (seen.has(src)) errors.push(`heroSlides 重复：${src}`)
    seen.add(src)
  }
  const total = new Set([detail.info.cover?.src, ...refs.map(refSrc)].filter(Boolean)).size
  if (total > HERO_CONFIGURED_LIMIT) errors.push(`heroSlides 连同封面共 ${total} 张，超过 ${HERO_CONFIGURED_LIMIT} 张的部分不会播放`)
  return errors
}
