import { t } from '@/i18n'
import type { DayPlan, TimelineEvent } from './types'

export type { DayHighlight, ItineraryImage, TimelineEvent, TimelineKind } from './types'

/** 逐日行程 UI 文案：getter 每次按当前语言取词，在 render / computed 里自动响应切换 */
export const itineraryCopy = {
  eyebrow: 'Day By Day',
  get title() { return t('itinerary.title') },
  get expand() { return t('itinerary.expand') },
  get collapse() { return t('itinerary.collapse') },
  get instruction() { return t('itinerary.instruction') },
  get previewLabel() { return t('itinerary.previewLabel') },
  get timelineLabel() { return t('itinerary.timelineLabel') },
  get gather() { return t('itinerary.gather') },
  get car() { return t('itinerary.car') },
  get sight() { return t('itinerary.sight') },
  get activity() { return t('itinerary.activity') },
  get info() { return t('itinerary.info') },
  get stay() { return t('itinerary.stay') },
  get finish() { return t('itinerary.finish') },
  get note() { return t('itinerary.note') },
  get credits() { return t('itinerary.credits') },
  get creditsNote() { return t('itinerary.creditsNote') },
  get source() { return t('itinerary.source') },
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
