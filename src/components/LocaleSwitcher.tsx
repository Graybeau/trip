import { isAppLocale, setLocale, SUPPORTED_LOCALES, t, useLocale } from '@/i18n'
import '@/styles/locale-switcher.css'

/** 语言切换：原生 select，键盘 / 读屏 / 移动端选择器都开箱可用；选择写入 localStorage `trip.locale` */
export function LocaleSwitcher({ className = '' }: { className?: string }) {
  const locale = useLocale()

  return (
    <label
      className={`locale-switcher relative inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center gap-[5px] px-2 text-[13px] leading-none text-inherit${className ? ` ${className}` : ''}`}
    >
      <span className="sr-only">{t('locale.label')}</span>
      <svg className="locale-switcher__icon h-4 w-4 opacity-85" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
      </svg>
      <select
        className="locale-switcher__select absolute inset-0 h-full w-full cursor-pointer border-0 text-[16px] opacity-0"
        value={locale}
        onChange={event => {
          const value = event.target.value
          if (isAppLocale(value)) void setLocale(value)
        }}
      >
        {SUPPORTED_LOCALES.map(code => (
          <option key={code} value={code} lang={code}>
            {t(`locale.names.${code}`)}
          </option>
        ))}
      </select>
      <span className="locale-switcher__short whitespace-nowrap" aria-hidden="true">{t(`locale.short.${locale}`)}</span>
    </label>
  )
}
