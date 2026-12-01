import { useRef } from 'react'
import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { useTripData } from '@/composables/useTripData'
import { isProjectAsset } from '@/data/credit'
import type { ItineraryImage } from '@/data/types'
import { revealRef } from '@/hooks/reveal'
import { HighlightGallery, type HighlightGalleryHandle } from './HighlightGallery'
import { SectionIcon } from './SectionIcon'
import { t, useLocale } from '@/i18n'

export function VehicleSection() {
  useLocale()
  const { vehicles, presentation } = useTripData()
  const galleryRef = useRef<HighlightGalleryHandle | null>(null)

  const sharedRows = vehicles.length < 2
    ? ([] as [string, string][])
    : vehicles[0]!.rows.filter(([label, value]) => vehicles.every(car => car.rows.some(row => row[0] === label && row[1] === value)))
  const sharedLabels = new Set(sharedRows.map(row => row[0]))

  const cards = vehicles.map(car => ({
    ...car,
    tags: car.rows.filter(row => !sharedLabels.has(row[0])),
  }))

  const galleryImages: ItineraryImage[] = vehicles.flatMap(car => (
    car.image
      ? [isProjectAsset(car.image)
          ? { ...car.image, author: car.cn, license: '', licenseUrl: '' }
          : { ...car.image, author: `${car.cn}${car.image.author ? ` · ${car.image.author}` : ''}` }]
      : []
  ))

  function openCar(index: number) {
    const src = vehicles[index]?.image?.src
    const at = galleryImages.findIndex(image => image.src === src)
    if (at >= 0) galleryRef.current?.open(at)
  }

  return (
    <section id="cars">
      <div className="wrap">
        <AnimatedContent as="h2" distance={24} duration={0.6}>
          <SectionIcon name="vehicle" />
          {t('vehicle.title')}
          {presentation.vehicleSubtitle && <>{' '}<span className="thin">／ {presentation.vehicleSubtitle}</span></>}
        </AnimatedContent>

        <div className="cars" data-count={cards.length}>
          {cards.map((car, index) => (
            <article key={car.en} ref={revealRef((index % 4) * 55)} className="car overflow-hidden">
              {car.image && (
                <button
                  className="car-media relative block w-full overflow-hidden border-0 p-0 cursor-pointer"
                  type="button"
                  aria-label={t('vehicle.viewLarge', { name: car.cn })}
                  onClick={() => openCar(index)}
                >
                  <img
                    src={car.image.src}
                    alt={car.image.alt}
                    width={car.image.width}
                    height={car.image.height}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="car-media__zoom rounded-full text-white" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5M11 8v6M8 11h6" /></svg>
                  </span>
                </button>
              )}
              <div className="car-body">
                <div className="cn">{car.cn}</div>
                {car.tags.length > 0 && (
                  <ul className="car-tags flex flex-wrap list-none p-0">
                    {car.tags.map(row => (
                      <li key={row[0]} className="car-tag">
                        <span className="sr-only">{row[0]}：</span>{row[1]}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          ))}
        </div>
        {galleryImages.length > 0 && (
          <HighlightGallery ref={galleryRef} images={galleryImages} title={t('vehicle.galleryTitle')} />
        )}
      </div>
    </section>
  )
}
