import { memo, useMemo } from 'react'
import type { DayPlan } from '@/data/types'
import { buildTimeline, itineraryCopy } from '@/data/itinerary'
import { timelineIconByKind } from '@/data/timelineIcons'
import { useLocale } from '@/i18n'
import { CollapseTransition } from './CollapseTransition'
import { ItineraryHighlight } from './ItineraryHighlight'

export const DayTimeline = memo(function DayTimeline({
  day,
  expanded,
  onToggle,
}: {
  day: DayPlan
  expanded: boolean
  onToggle?: (dayId: string, next: boolean) => void
}) {
  const locale = useLocale()
  const events = useMemo(() => {
    void locale
    return buildTimeline(day)
  }, [day, locale])
  const previewHighlights = useMemo(() => events
    .filter(event => event.kind === 'sight')
    .flatMap(event => event.highlights ?? [])
    .filter(highlight => highlight.kind === 'sight'), [events])

  const routeTitle = day.title?.trim()
    ? day.title.trim().replace(/\s*→\s*/g, '→')
    : day.opening?.kind === 'gather'
      ? day.stops.join(' - ') + (day.suffix ?? '')
      : day.overview.segment.replaceAll(' → ', ' - ')

  return (
    <article id={day.id} className={`day${expanded ? ' is-expanded' : ''}`}>
      <div className="day-heading" onClick={() => onToggle?.(day.id, !expanded)}>
        <span className="day-badge font-semibold tabular-nums">{day.label}</span>
        <h4 id={`${day.id}-title`} className="min-w-0 font-semibold">{routeTitle}</h4>
        <button
          className="day-toggle inline-flex cursor-pointer items-center justify-center rounded-pill border-0"
          type="button"
          aria-expanded={expanded}
          aria-controls={`${day.id}-panel`}
          aria-label={`${expanded ? itineraryCopy.collapse : itineraryCopy.expand}${day.label} ${routeTitle}`}
        >
          <span>{expanded ? itineraryCopy.collapse : itineraryCopy.expand}</span>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="m3 6 5 5 5-5" />
          </svg>
        </button>
      </div>

      {previewHighlights.length > 0 && (
        <CollapseTransition
          show={!expanded}
          className="day-previews"
          role="group"
          aria-label={itineraryCopy.previewLabel}
        >
          <div className="day-previews-track">
            {previewHighlights.map(highlight => (
              <ItineraryHighlight key={highlight.title} highlight={highlight} compact />
            ))}
          </div>
        </CollapseTransition>
      )}

      <CollapseTransition
        show={expanded}
        id={`${day.id}-panel`}
        className="day-panel"
        role="region"
        aria-labelledby={`${day.id}-title`}
      >
        <ol className="day-timeline" aria-label={itineraryCopy.timelineLabel}>
          {events.map((event, index) => (
            <li key={`${event.kind}-${index}`} className="timeline-event">
              <span className={`timeline-icon is-${event.kind}`} aria-hidden="true">
                <img src={timelineIconByKind[event.kind]} alt="" width={28} height={28} loading="lazy" decoding="async" />
              </span>
              <div className="timeline-content">
                <h5 className="timeline-title">{event.title}</h5>
                {event.highlights?.length ? (
                  <ul className="timeline-highlights" aria-label={event.title}>
                    {event.highlights.map(highlight => (
                      <li key={highlight.title}>
                        <ItineraryHighlight highlight={highlight} />
                      </li>
                    ))}
                  </ul>
                ) : null}
                {event.lines ? (
                  <ul className="timeline-lines">
                    {event.lines.map(line => <li key={line}>{line}</li>)}
                  </ul>
                ) : null}
                {event.description && <p className="timeline-description">{event.description}</p>}
              </div>
            </li>
          ))}
        </ol>
      </CollapseTransition>
    </article>
  )
})
