import { t } from '@/i18n'
import type { DayPlan, ItineraryImage, TimelineEvent, TimelineKind } from './types'

export type { DayHighlight, ItineraryImage, TimelineEvent, TimelineKind } from './types'

/**
 * 景点缺图时的统一占位图：原始外链直接使用，不下载、不转码（项目约定）。
 * alt 走 highlightDefaultAlt，按当前语言生成，响应语言切换。
 * 仅用于 sight 类型景点；集合 / 体验 / 餐饮等非景点节点仍走各自的线性图标，不用占位图。
 */
const SCENIC_PLACEHOLDER_SRC = 'https://static.aboutmeking.cn/common/trip_scenic_placehoder.png'
export function scenicPlaceholder(title: string): ItineraryImage {
  return {
    src: SCENIC_PLACEHOLDER_SRC,
    alt: t('itinerary.highlightDefaultAlt', { title }),
    width: 390,
    height: 258,
    // 项目自有占位图：用 credit.ts 识别的项目素材标记，页面不显示署名，也不产生 i18n 汉字警告
    author: '生成素材',
    source: '',
    license: '项目素材',
    licenseUrl: '',
  }
}

/** 逐日行程 UI 文案：getter 每次按当前语言取词，在 render / computed 里自动响应切换 */
export const itineraryCopy = {
  get title() { return t('itinerary.title') },
  get expand() { return t('itinerary.expand') },
  get collapse() { return t('itinerary.collapse') },
  get previewLabel() { return t('itinerary.previewLabel') },
  get timelineLabel() { return t('itinerary.timelineLabel') },
  get gather() { return t('itinerary.gather') },
  get car() { return t('itinerary.car') },
  get sight() { return t('itinerary.sight') },
  get activity() { return t('itinerary.activity') },
  get info() { return t('itinerary.info') },
  get stay() { return t('itinerary.stay') },
  get finish() { return t('itinerary.finish') },
  get food() { return t('itinerary.food') },
  get credits() { return t('itinerary.credits') },
  get creditsNote() { return t('itinerary.creditsNote') },
  get source() { return t('itinerary.source') },
}

/** 时间线节点的固定展示顺序：餐饮 → 交通/集合 → 主题(体验) → 景点 → 住宿/散团 */
const timelineOrder: Record<TimelineKind, number> = {
  gather: -1,
  food: 0,
  car: 1,
  info: 2,
  activity: 2,
  sight: 3,
  stay: 4,
  finish: 4,
}

export function buildTimeline(day: DayPlan): TimelineEvent[] {
  const events: TimelineEvent[] = day.opening
    ? [{ ...day.opening, ...(day.opening.kind === 'car' ? { title: itineraryCopy.car } : {}) }]
    : []

  const highlights = day.highlights
  const sights = highlights.filter(highlight => highlight.kind === 'sight')
  let sightAdded = false
  for (const highlight of highlights) {
    if (day.opening?.kind === 'gather' && highlight.kind === 'gather') continue
    if (highlight.kind === 'finish') continue
    // 每天仅一个景点节点；全部具体景点归到它下面，顺序保持不变。
    if (highlight.kind === 'sight') {
      if (!sightAdded) {
        events.push({ kind: 'sight', title: itineraryCopy.sight, highlights: sights })
        sightAdded = true
      }
      continue
    }
    const title = highlight.kind === 'activity' ? (highlight.nodeTitle || itineraryCopy.activity) : highlight.title
    // 纯文字主题（如行前会议）直接挂在时间线节点下，不套亮点卡，也不加列表圆点
    if (highlight.asText) events.push({ kind: highlight.kind, title, description: highlight.description })
    else events.push({ kind: highlight.kind, title, highlights: [highlight] })
  }
  if (day.breakfast) events.push({ kind: 'food', title: itineraryCopy.food, lines: [day.breakfast] })
  events.push({ ...day.ending })
  // 固定节点顺序：餐饮 → 交通 → 主题 → 景点 → 住宿（散团也排末尾）；同级保持数据原顺序
  return events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => timelineOrder[a.event.kind] - timelineOrder[b.event.kind] || a.index - b.index)
    .map(({ event }) => event)
}
