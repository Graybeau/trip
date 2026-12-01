import { useState } from 'react'
import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { CollapseTransition } from '@/components/trip/CollapseTransition'
import { SectionIcon } from '@/components/trip/SectionIcon'
import { useTripData } from '@/composables/useTripData'
import { revealRef } from '@/hooks/reveal'
import { t, useLocale } from '@/i18n'

export function FaqSection() {
  useLocale()
  const { faqs } = useTripData()
  const [open, setOpen] = useState<Record<number, boolean>>({})

  function toggle(index: number) {
    setOpen(prev => ({ ...prev, [index]: !prev[index] }))
  }

  return (
    <section id="faq">
      <div className="wrap">
        <AnimatedContent as="h2" distance={24} duration={0.6}><SectionIcon name="faq" />{t('faq.title')}</AnimatedContent>

        <div className="trip-faq">
          {faqs.map((item, index) => {
            const isOpen = !!open[index]
            return (
              <div
                key={item.q}
                ref={revealRef((index % 4) * 55)}
                className={`faq-item${isOpen ? ' is-open' : ''}`}
              >
                <h3 className="faq-q">
                  <button
                    id={`faq-q-${index}`}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-a-${index}`}
                    onClick={() => toggle(index)}
                  >
                    <span className="faq-q__index shrink-0 font-semibold tabular-nums" aria-hidden="true">Q{index + 1}</span>
                    <span className="faq-q__text min-w-0 flex-1">{item.q}</span>
                  </button>
                </h3>
                <CollapseTransition
                  show={isOpen}
                  id={`faq-a-${index}`}
                  className="faq-a"
                  role="region"
                  aria-labelledby={`faq-q-${index}`}
                >
                  <div className="a" dangerouslySetInnerHTML={{ __html: item.a }}></div>
                </CollapseTransition>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
