import { memo, useRef, useState } from 'react'
import type React from 'react'
import { scenicPlaceholder, type DayHighlight } from '@/data/itinerary'
import type { ItineraryImage } from '@/data/types'
import { HighlightGallery, type HighlightGalleryHandle } from './HighlightGallery'
import { TimelineIcon } from './TimelineIcon'
import { t, useLocale } from '@/i18n'

export const ItineraryHighlight = memo(function ItineraryHighlight({ highlight, compact = false }: { highlight: DayHighlight; compact?: boolean }) {
  useLocale()
  const [imageFailed, setImageFailed] = useState(false)
  const galleryRef = useRef<HighlightGalleryHandle | null>(null)

  const isSight = highlight.kind === 'sight'
  const isStay = highlight.kind === 'stay'
  const isFeatureCard = isSight || isStay
  const showImage = isSight || Boolean(highlight.image && !imageFailed)
  const displayImage: ItineraryImage | undefined =
    isSight && (!highlight.image || imageFailed)
      ? scenicPlaceholder(highlight.title)
      : highlight.image && !imageFailed
        ? highlight.image
        : undefined
  const imageAlt = displayImage?.alt ?? t('itinerary.highlightDefaultAlt', { title: highlight.title })
  const gallery: ItineraryImage[] =
    highlight.gallery?.length && !imageFailed
      ? highlight.gallery
      : displayImage
        ? [displayImage]
        : []

  const clickable = gallery.length > 0

  function openGallery() {
    galleryRef.current?.open()
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!clickable) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openGallery()
    }
  }

  const classes = [
    'itinerary-highlight',
    compact ? 'is-compact' : '',
    isFeatureCard && !compact ? 'is-sight-card' : '',
    showImage ? 'has-photo' : '',
    clickable ? 'is-clickable' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      <div
        className={classes}
        role={clickable ? 'button' : undefined}
        tabIndex={clickable ? 0 : undefined}
        aria-label={clickable ? t('itinerary.highlightGallery', { title: highlight.title, count: gallery.length }) : undefined}
        onClick={clickable ? openGallery : undefined}
        onKeyDown={onKeyDown}
      >
        {showImage ? (
          <div className="highlight-visual">
            <img
              src={displayImage?.src}
              alt={imageAlt}
              width={displayImage?.width ?? 390}
              height={displayImage?.height ?? 258}
              style={displayImage?.position ? { objectPosition: displayImage.position } : undefined}
              loading="lazy"
              decoding="async"
              onError={() => setImageFailed(true)}
            />
            {compact && <span className="highlight-caption">{highlight.title}</span>}
          </div>
        ) : (
          <div className="highlight-visual highlight-visual--icon">
            <TimelineIcon kind={highlight.kind} />
          </div>
        )}

        {!compact && (
          <div className="highlight-copy">
            <div className="highlight-heading">
              <div className="highlight-title-row flex items-center justify-between gap-2">
                <h5>{highlight.title}</h5>
                {isFeatureCard && clickable && (
                  <svg className="highlight-chevron shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                    <path d="m6 3 5 5-5 5" />
                  </svg>
                )}
              </div>
              {highlight.category && <span className="highlight-category inline-block font-semibold">{highlight.category}</span>}
            </div>
            {(highlight.description || highlight.stats?.length || highlight.notes?.length) && (
              <div className="highlight-details">
                {highlight.description && (
                  <p>
                    {isSight && <span className="highlight-desc-label">{t('itinerary.descriptionLabel')}</span>}
                    {highlight.description}
                  </p>
                )}
                {highlight.stats?.length ? (
                  <dl className="highlight-stats">
                    {highlight.stats.map(item => (
                      <div key={item.k}>
                        <dt>{item.k}</dt>
                        <dd>{item.v}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {highlight.notes?.length ? (
                  <ol className="highlight-notes">
                    {highlight.notes.map((note, index) => <li key={index}>{note}</li>)}
                  </ol>
                ) : null}
              </div>
            )}
          </div>
        )}
      </div>
      {clickable && <HighlightGallery ref={galleryRef} images={gallery} title={highlight.title} />}
    </>
  )
})
