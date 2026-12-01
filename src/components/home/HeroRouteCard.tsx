import { memo, useState } from 'react'
import { SpotlightOverlay, useSpotlight } from '@/components/reactbits/SpotlightCard'
import type { ScenerySlide } from '@/data/scenery'
import { showRouteChips } from '@/data/home'
import { imgSkeletonRef } from '@/hooks/imgSkeleton'
import { t, useLocale } from '@/i18n'

export const HeroRouteCard = memo(function HeroRouteCard({
  slide,
  index,
  onSelect,
}: {
  slide: ScenerySlide
  index: number
  onSelect: (index: number) => void
}) {
  useLocale()
  const [failed, setFailed] = useState(false)
  const { pos, handlers } = useSpotlight()

  return (
    <button
      type="button"
      className="hero-route-card relative block shrink-0 overflow-hidden border-0 p-0 text-left text-white"
      data-slide-id={slide.id}
      aria-label={t('home.switchScene', { title: slide.presentation.titleLines[0] }) + (showRouteChips ? t('home.switchSceneRoute', { label: slide.route.shortLabel }) : '')}
      onClick={() => onSelect(index)}
      {...handlers}
    >
      {!failed && (
        <img
          ref={imgSkeletonRef(false)}
          className="hero-route-card-image absolute inset-0 h-full w-full object-cover"
          src={slide.thumbnail}
          width={480}
          height={320}
          style={{ objectPosition: slide.presentation.cover.position }}
          alt=""
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
        />
      )}
      <span className="hero-route-card-shade absolute inset-0" aria-hidden="true"></span>
      <SpotlightOverlay x={pos.x} y={pos.y} active={pos.active} radius={180} spotlightColor="rgba(228, 184, 99, 0.2)" />
      <span className="hero-route-card-top absolute flex items-center gap-1.5"><span>{slide.dayId ? slide.dayId.toUpperCase() : `${slide.route.days}D`}</span></span>
      <span className="hero-route-card-copy absolute inset-x-3 bottom-3 flex flex-col gap-0.5">
        <span className="card-rule mb-1.5 block h-px w-4" aria-hidden="true"></span>
        <strong className="truncate font-serif text-[15px] font-semibold">{slide.presentation.titleLines[0]}</strong>
      </span>
    </button>
  )
})
