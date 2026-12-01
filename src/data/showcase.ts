export interface OrbitalRingConfig {
  radiusVmax: number
  radiusMax: number
  duration: number
  count: number
  phase: number
}

export interface ShowcaseNavLink {
  label: string
  href: string
}

export const SHOWCASE_IMAGES: readonly string[] = [
  '/assets/img/hero-namcha-1080.webp',
  '/assets/img/hero-gonggacuo-1080.webp',
  '/assets/img/hero-yamdrok-1080.webp',
  '/assets/img/itinerary/baipulong-peak.webp',
  '/assets/img/itinerary/bomi-tongmai-forest.webp',
  '/assets/img/itinerary/danba-jiaju.webp',
  '/assets/img/itinerary/gurulacuo-1.webp',
  '/assets/img/itinerary/kajiu-temple-1.webp',
  '/assets/img/itinerary/kulagangri-1.webp',
  '/assets/img/itinerary/motuo-yunhai-1.webp',
]

export const ORBITAL_RINGS: readonly OrbitalRingConfig[] = [
  { radiusVmax: 20, radiusMax: 280, duration: 50, count: 9, phase: 0 },
  { radiusVmax: 38.5, radiusMax: 580, duration: 85, count: 13, phase: 24 },
  { radiusVmax: 57, radiusMax: 880, duration: 120, count: 17, phase: 42 },
  { radiusVmax: 75.5, radiusMax: 1180, duration: 155, count: 21, phase: 60 },
]

export const SHOWCASE_NAV_PILL: readonly ShowcaseNavLink[] = [
  { label: '影像', href: '#showcase-film' },
  { label: '宣言', href: '#showcase-manifesto' },
]

export const SHOWCASE_MENU_PRIMARY: readonly ShowcaseNavLink[] = [
  { label: '光影首屏', href: '#top' },
  { label: '公路影像', href: '#showcase-film' },
  { label: '旅行宣言', href: '#showcase-manifesto' },
  { label: '返回路线', href: '/' },
]

export const SHOWCASE_MENU_SECONDARY: readonly ShowcaseNavLink[] = [
  { label: '藏东 12 日', href: '/cd1' },
  { label: '错美 2 日', href: '/cm2' },
  { label: '珠峰 9 日', href: '/zf9' },
]

export const SHOWCASE_HERO_COPY = {
  title: '超真实风景和胶片',
  description: '沿川藏中线与藏东南穿越，记录雪山、冰川与林海最真实的光影质感。',
  primaryCta: '观看影像',
  secondaryCta: '探索主站路线',
  videoTeaser: '观看短片 — 藏东公路影像志',
} as const

export const SHOWCASE_REEL_FRAMES: readonly { src: string; caption: string; location: string }[] = [
  {
    src: '/assets/img/hero-namcha-1440.webp',
    caption: '南迦巴瓦日照金山 · 35mm',
    location: '林芝 · 色季拉山口',
  },
  {
    src: '/assets/img/hero-gonggacuo-1440.webp',
    caption: '贡嘎措冰川倒影 · 黄金时刻',
    location: '康定 · 贡嘎山域',
  },
  {
    src: '/assets/img/hero-yamdrok-1440.webp',
    caption: '羊卓雍措高海拔湖面 · 阴云微光',
    location: '山南 · 浪卡子',
  },
]

export const SHOWCASE_MANIFESTO =
  '接近真实，并不等于真实。川藏中线的美在于细节——雪线上的冷光、林雾里的颗粒感、以及高原晴雨瞬间切换的空气感。把每一程都走慢一点，你看到的每一帧都值得留存。'
