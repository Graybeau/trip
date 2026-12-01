import { useEffect, useState } from 'react'
import { flashDemo } from '@/data/flashDemo'
import { t, useLocale } from '@/i18n'

const pad = (n: number) => String(n).padStart(2, '0')

export function FlashDemoSection({ className = '' }: { className?: string }) {
  useLocale()
  const [remaining, setRemaining] = useState(flashDemo.countdownSeconds)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(prev => {
        if (prev > 1) return prev - 1
        window.clearInterval(timer)
        return 0
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const countdown = `${pad(Math.floor(remaining / 3600))}:${pad(Math.floor((remaining % 3600) / 60))}:${pad(remaining % 60)}`
  const saved = Math.round((flashDemo.originalPrice - flashDemo.price) * 10) / 10
  const soldPercent = Math.min(100, Math.round((flashDemo.sold / flashDemo.total) * 100))
  const priceText = flashDemo.price.toFixed(1)
  const originalText = String(flashDemo.originalPrice)

  return (
    <section className={`flash-demo${className ? ` ${className}` : ''}`} aria-label={t('flashDemo.aria')}>
      <div className="wrap">
        <p className="flash-demo__note">
          <span className="flash-demo__tag">{t('flashDemo.demoTag')}</span>
          <span className="sr-only">{t('flashDemo.demoNote')}</span>
        </p>

        <div className="flash-demo__coupon overflow-hidden">
          <div className="flash-demo__main items-center">
            <div className="flash-demo__price-block min-w-0">
              <p className="flash-demo__price-label">{t('flashDemo.priceAfter')}</p>
              <p className="flash-demo__price flex flex-wrap items-baseline tabular-nums" aria-label={t('flashDemo.priceAria', { price: priceText, original: originalText })}>
                <span className="flash-demo__currency">¥</span>
                <strong>{priceText}</strong>
                <s>¥{originalText}</s>
                <span className="flash-demo__sold">{t('flashDemo.sold', { n: flashDemo.sold })}</span>
              </p>
              <div className="flash-demo__badges flex flex-wrap items-center">
                <span className="flash-demo__save">{t('flashDemo.saved', { n: saved })}</span>
                <span className="flash-demo__grab">{t('flashDemo.grabbing')}</span>
                <span className="flash-demo__bar" role="img" aria-label={t('flashDemo.progressAria', { sold: flashDemo.sold, total: flashDemo.total })}>
                  <i style={{ width: `${soldPercent}%` }}></i>
                </span>
              </div>
            </div>

            <div className="flash-demo__timer-block">
              <p className="flash-demo__title">{t('flashDemo.seckill')}</p>
              <p className="flash-demo__ends">{t('flashDemo.endsIn')}</p>
              <p className="flash-demo__countdown" aria-label={t('flashDemo.countdownAria')}>
                <b aria-hidden="true">{countdown}</b>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
