import { homeFooter } from '@/data/home'
import { t, useLocale } from '@/i18n'

export function SiteFooter() {
  useLocale()
  const year = new Date().getFullYear()

  return (
    <footer className="site-footer">
      <div className="container site-footer-inner">
        <p className="footer-brand flex min-h-11 items-center gap-2 whitespace-nowrap"><span className="footer-mark font-semibold">TRIP</span><span>© {year}</span></p>
        <p className="footer-notice"><span className="footer-label mr-2 font-semibold text-ink-2">{t('home.footerNotice')}</span>{homeFooter.fine}</p>
      </div>
    </footer>
  )
}
