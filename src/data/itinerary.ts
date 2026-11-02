import type { DayPlan, TimelineEvent } from './types'

export type { DayHighlight, ItineraryImage, TimelineEvent, TimelineKind } from './types'

export const itineraryCopy = {
  eyebrow: 'Day By Day', title: '每日行程', expand: '展开', collapse: '收起',
  instruction: '点击展开，查看当日安排', previewLabel: '当日亮点', timelineLabel: '当日行程时间线',
  gather: '集合', car: '用车', sight: '景点', activity: '体验', info: '当日安排',
  stay: '住宿', finish: '散团', note: '出行提示',
  credits: '图片来源与许可', creditsNote: '照片为历史实景，仅作景观参考，不代表出行当日外观。已缩小并转为 WebP；卡片内以固定比例展示。',
  source: '原作品',
}

export function buildTimeline(day: DayPlan): TimelineEvent[] {
  const events: TimelineEvent[] = day.opening ? [{ ...day.opening }] : []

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
    events.push({ kind: highlight.kind, title: highlight.kind === 'activity' ? itineraryCopy.activity : highlight.title, highlights: [highlight] })
  }
  events.push({ kind: 'info', title: itineraryCopy.info, description: day.desc, showChips: true })
  if (day.note) events.push({ kind: 'info', title: itineraryCopy.note, lines: [`${day.note.label}${day.note.text}`] })
  events.push({ ...day.ending })
  return events
}
