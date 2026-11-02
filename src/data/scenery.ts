import { featuredTrip, routeCards, type HeroPresentation, type TripSummary } from './home'

/** 景观是路线内的独立展示条目，不是复制出来的新路线。 */
export interface ScenerySlide {
  id: string
  route: TripSummary
  dayId: string
  englishName: string
  thumbnail: string
  presentation: HeroPresentation
}

const credits = {
  mountain: { author: '钉钉', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Namcha_Barwa,_Tibet.jpg', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  lulang: { author: 'Zhangmoon618', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Lulang_Town.jpg', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  medog: { author: '卢传雄', sourceUrl: 'https://commons.wikimedia.org/wiki/File:%E8%A5%BF%E8%97%8F%E6%9E%97%E8%8A%9D-%E5%A2%A8%E8%84%B1_-_panoramio.jpg', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/' },
  parlung: { author: 'Zhangzhugang', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Parlung_Tsangpo_2014.09.20_09-37-03.jpg', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  jiaju: { author: 'Nyx Ning', sourceUrl: 'https://commons.wikimedia.org/wiki/File:%E5%9B%9B%E5%B7%9D_%E4%B8%B9%E5%B7%B4-%E7%94%B2%E5%B1%85-%E8%97%8F%E5%AF%A8_-_panoramio.jpg', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/' },
}
/** H-P1-14：首屏背景按宽度提供多档，手机不再总是拉取最大的 *-wide 原图。 */
const wide = (name: string, max: number) => [640, 960, ...(max > 1280 ? [1280] : []), max]
  .map(width => `/assets/img/itinerary/${name}-wide${width === max ? '' : `-${width}`}.webp ${width}w`).join(', ')
export const scenerySlides: ScenerySlide[] = [
  { id: 'namcha-barwa', route: featuredTrip, dayId: 'd2', englishName: 'NAMCHA BARWA', thumbnail: '/assets/img/itinerary/namcha-barwa.webp', presentation: {
    titleLines: ['南迦巴瓦', '雪山背面'], region: '西藏 · 林芝',
    lede: '沿雅鲁藏布江进入峡谷，在索松村等待雪山的最后一缕光。把旅程的开场，留给南迦巴瓦。', facts: ['藏东秘境 · 川藏中线', 'D2 雪山观景'],
    cover: { src: '/assets/img/itinerary/namcha-wide.webp', srcset: wide('namcha', 1920), width: 1920, height: 1080, alt: '南迦巴瓦峰与周围山谷实景', caption: '南迦巴瓦峰 · 西藏林芝', position: '60% 46%', credit: credits.mountain },
  } },
  { id: 'lulang', route: featuredTrip, dayId: 'd3', englishName: 'LULANG VALLEY', thumbnail: '/assets/img/itinerary/lulang-town.webp', presentation: {
    titleLines: ['鲁朗山谷', '穿行林海'], region: '西藏 · 鲁朗',
    lede: '翻过色季拉山口，让高原的风吹进森林。雪山、草甸与村落，在鲁朗铺开另一重风景。', facts: ['藏东秘境 · 川藏中线', 'D3 林海风光'],
    cover: { src: '/assets/img/itinerary/lulang-wide.webp', srcset: wide('lulang', 1280), width: 1280, height: 853, alt: '西藏鲁朗镇与周围山谷实景', caption: '鲁朗镇 · 2024 年实景', position: 'center 45%', credit: credits.lulang },
  } },
  { id: 'medog', route: featuredTrip, dayId: 'd4', englishName: 'MEDOG RAINFOREST', thumbnail: '/assets/img/itinerary/medog-town.webp', presentation: {
    titleLines: ['墨脱秘境', '雨林之中'], region: '西藏 · 墨脱',
    lede: '从雪山走向湿润的山谷，穿过嘎隆拉隧道，气候与风景一起翻页。今天，把时间交给墨脱。', facts: ['藏东秘境 · 川藏中线', 'D4 雨林山城'],
    cover: { src: '/assets/img/itinerary/medog-wide.webp', srcset: wide('medog', 1280), width: 1280, height: 960, alt: '墨脱镇与周围山谷历史实景', caption: '墨脱镇 · 历史实景，非当前城镇外观', position: 'center 45%', credit: credits.medog },
  } },
  { id: 'parlung', route: featuredTrip, dayId: 'd6', englishName: 'PARLUNG TSANGPO', thumbnail: '/assets/img/itinerary/bomi-tongmai-forest.webp', presentation: {
    titleLines: ['帕隆藏布', '峡谷之间'], region: '西藏 · 通麦',
    lede: '江水穿过原始森林，公路沿峡谷延伸。经过通麦，再转入易贡藏布，让风景沿着真正的路发生。', facts: ['藏东秘境 · 川藏中线', 'D6 峡谷穿行'],
    cover: { src: '/assets/img/itinerary/parlung-wide.webp', srcset: wide('parlung', 1280), width: 1280, height: 853, alt: '通麦东部帕隆藏布江畔森林实景', caption: '通麦东部 · 帕隆藏布江畔森林', position: 'center 45%', credit: credits.parlung },
  } },
  { id: 'jiaju', route: featuredTrip, dayId: 'd11', englishName: 'JIAJU VILLAGE', thumbnail: '/assets/img/itinerary/danba-jiaju.webp', presentation: {
    titleLines: ['丹巴藏寨', '山间人家'], region: '四川 · 丹巴',
    lede: '走过丹道一线的峡谷与森林，来到甲居藏寨。山坡上的碉楼与村落，为这段穿越留下温柔的收尾。', facts: ['藏东秘境 · 川藏中线', 'D11 藏寨风光'],
    cover: { src: '/assets/img/itinerary/jiaju-wide.webp', srcset: wide('jiaju', 1280), width: 1280, height: 960, alt: '四川丹巴甲居藏寨历史实景', caption: '甲居藏寨 · 历史实景，非当前建筑外观', position: 'center 45%', credit: credits.jiaju },
  } },
]

/** 新增真实路线后使用其独立封面与 slug；不要借用藏东的行程和照片。 */
for (const route of routeCards) {
  if (route.slug === featuredTrip.slug || !route.hero?.cover.src) continue
  scenerySlides.push({
    id: `route-${route.slug}`,
    route,
    dayId: '',
    englishName: 'THE NEXT JOURNEY',
    thumbnail: route.hero.cover.src,
    presentation: route.hero,
  })
}

export const sceneryUi = {
  stageLabel: '沿途风景轮播', previous: '上一个景观', next: '下一个景观',
  collection: 'A JOURNEY BEYOND',
  imageProcessing: '实景照片已等比例缩小并转换为 WebP；展示时按容器裁切，未替换景物。历史照片仅作景观参考，不保证当前外观。',
}
