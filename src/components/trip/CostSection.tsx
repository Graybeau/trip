import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { useTripData } from '@/composables/useTripData'
import { revealRef } from '@/hooks/reveal'
import { t, useLocale } from '@/i18n'
import { SectionIcon } from './SectionIcon'

export function CostSection() {
  const locale = useLocale()
  const { excluded, included } = useTripData()
  const itemSeparator = locale === 'en' ? ', ' : '、'
  const includedItems = included.map(group => ({
    label: group.label,
    description: group.lines.join(itemSeparator),
  }))
  const excludedItems = excluded.map(group => ({
    label: group.label,
    description: group.lines.join(itemSeparator),
  }))

  return (
    <section id="cost">
      <div className="wrap">
        <AnimatedContent as="h2" distance={24} duration={0.6}><SectionIcon name="cost" />{t('cost.title')}</AnimatedContent>

        <div className="cost-content flex flex-col" ref={revealRef()}>
          <div className="cost-panel">
            <h3 className="cost-panel__title flex items-center gap-2 font-semibold">
              <svg className="cost-panel__icon is-included shrink-0" viewBox="0 0 24 24" role="img" aria-label={t('cost.included')} focusable="false">
                <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path d="M8.5 12h7M12 8.5v7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              {t('cost.included')}
            </h3>
            <div className="cost-items">
              {includedItems.map(item => (
                <div key={item.label} className="cost-item">
                  <h4 className="cost-item__label font-semibold">{item.label}</h4>
                  <p className="cost-item__description text-ink-2">{item.description}</p>
                </div>
              ))}
            </div>
          </div>

          {excludedItems.length > 0 && (
            <div className="cost-panel">
              <h3 className="cost-panel__title flex items-center gap-2 font-semibold">
                <svg className="cost-panel__icon is-excluded shrink-0" viewBox="0 0 24 24" role="img" aria-label={t('cost.excluded')} focusable="false">
                  <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M8.5 12h7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                {t('cost.excluded')}
              </h3>
              <div className="cost-items">
                {excludedItems.map(item => (
                  <div key={item.label} className="cost-item">
                    <h4 className="cost-item__label font-semibold">{item.label}</h4>
                    <p className="cost-item__description text-ink-2">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
