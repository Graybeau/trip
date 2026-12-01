import { useNavigate } from 'react-router-dom'
import { captureTripForReturn, isReturningToHomeHistory } from '@/composables/useTripTransition'
import { t, useLocale } from '@/i18n'

export function BackButton({ variant = 'hero' }: { variant?: 'hero' | 'nav' }) {
  useLocale()
  const navigate = useNavigate()

  function goBack() {
    // React Router v7 puts idx in history.state; fallback to home if opened directly
    const state = window.history.state as { idx?: number; back?: string } | null
    const goesBack = Boolean((state?.idx && state.idx > 0) || state?.back)
    if (!goesBack || isReturningToHomeHistory(state)) {
      captureTripForReturn()
    }
    if (goesBack) navigate(-1)
    else navigate('/')
  }

  return (
    <button
      className={`back-btn back-btn--${variant} cursor-pointer border-0 bg-transparent`}
      type="button"
      aria-label={t('common.back')}
      onClick={goBack}
    >
      <span className="ring rounded-full" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="14" height="14" focusable="false">
          <path
            d="M15 5l-7 7 7 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </button>
  )
}
