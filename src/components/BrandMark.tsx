import { Link } from 'react-router-dom'
import { t, useLocale } from '@/i18n'

/**
 * H-P2-18：全站唯一品牌标识——线框地球 + TRIP 字标，始终链接回首页。
 * 首页吸顶头部与详情页吸顶导航共用；颜色继承 currentColor，深浅底自动适配。
 */
export function BrandMark({ route, size = 'md', className = '' }: { route?: string; size?: 'md' | 'sm'; className?: string }) {
  useLocale()
  const label = route ? `${t('common.brandHome')} · ${route}` : t('common.brandHome')
  const classes = [
    'brandmark min-w-0 items-center whitespace-nowrap text-inherit no-underline',
    `brandmark--${size}`,
    className,
  ].filter(Boolean).join(' ')

  return (
    <Link className={classes} to="/" aria-label={label}>
      <svg
        className="brandmark-globe block shrink-0"
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="16" cy="16" r="13" />
        <ellipse cx="16" cy="16" rx="6" ry="13" />
        <path d="M3 16h26M5.5 8.5c6.5 3 14.5 3 21 0M5.5 23.5c6.5-3 14.5-3 21 0" />
      </svg>
      <span className="brandmark-word font-sans font-semibold leading-none">TRIP</span>
      {route && <span className="brandmark-route min-w-0 truncate border-l border-line pl-3 font-serif font-semibold text-ink-2">{route}</span>}
    </Link>
  )
}
