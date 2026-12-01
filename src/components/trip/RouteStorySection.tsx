import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { useTripData } from '@/composables/useTripData'
import { getLongform } from '@/data/longform'
import { t, useLocale } from '@/i18n'
import { SectionIcon } from './SectionIcon'

export function RouteStorySection() {
  useLocale()
  const { trip } = useTripData()
  const longform = getLongform(trip.slug)
  if (!longform) return null

  return (
    <section id="route-story" className="route-story">
      <div className="wrap">
        <AnimatedContent as="h2" distance={24} duration={0.6}><SectionIcon name="image" />{t('story.title')}</AnimatedContent>
        <figure
          className="story-figure overflow-hidden bg-cover bg-center"
          style={{ backgroundImage: `url(${longform.lqip})` }}
        >
          <picture>
            <source
              srcSet={`${longform.webp} 720w, ${longform.webp2x} 1440w`}
              sizes="(min-width: 1280px) 1200px, calc(100vw - 40px)"
              type="image/webp"
            />
            <img
              src={longform.jpg}
              srcSet={`${longform.jpg} 720w, ${longform.jpg2x} 1440w`}
              sizes="(min-width: 1280px) 1200px, calc(100vw - 40px)"
              alt={longform.alt}
              width={longform.width}
              height={longform.height}
              loading="lazy"
              decoding="async"
            />
          </picture>
        </figure>
      </div>
    </section>
  )
}
