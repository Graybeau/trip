import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { useTripData } from '@/composables/useTripData'
import { revealRef } from '@/hooks/reveal'
import { t, useLocale } from '@/i18n'
import { SectionIcon } from './SectionIcon'

export function RefundSection() {
  useLocale()
  const { refund } = useTripData()
  if (!refund.length) return null

  return (
    <section id="refund" className="refund">
      <div className="wrap">
        <AnimatedContent as="h2" className="refund__title" distance={24} duration={0.6}>
          <SectionIcon name="refund" />
          {t('refund.title')}
        </AnimatedContent>

        <dl ref={revealRef()} className="refund-card overflow-hidden">
          {refund.map((rule, index) => (
            <div key={index} className="refund-row">
              <dt className="refund-row__when">{rule.condition}</dt>
              <dd className="refund-row__policy">{rule.policy}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
