import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { Badge } from '@/components/ui/badge'
import { useTripData } from '@/composables/useTripData'
import { revealRef } from '@/hooks/reveal'
import { t, useLocale } from '@/i18n'
import { SectionIcon } from './SectionIcon'

function isKey(title: string) {
  return /边防证|高原适应|邊防證|高原適應|border permit|acclimati/i.test(title)
}

export function TipsSection() {
  useLocale()
  const { tips } = useTripData()

  return (
    <section id="tips" className="tips">
      <div className="wrap">
        <AnimatedContent as="h2" distance={24} duration={0.6}><SectionIcon name="tips" />{t('tips.title')}</AnimatedContent>

        <div className="tip-grid">
          {tips.map((tip, index) => (
            <div key={tip.title} ref={revealRef((index % 4) * 55)} className="tip flex flex-col">
              <h4>
                {tip.title}
                {isKey(tip.title) && <Badge variant="unstyled" className="tip-flag rounded-pill">{t('tips.key')}</Badge>}
              </h4>
              <p>{tip.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
