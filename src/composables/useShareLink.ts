import { useCallback, useEffect, useRef, useState } from 'react'

export type ShareCopyStatus = '' | 'copied' | 'manual'

export function useShareLink() {
  const [status, setStatus] = useState<ShareCopyStatus>('')
  const [fallbackUrl, setFallbackUrl] = useState('')
  const timerRef = useRef(0)

  const copy = useCallback(async (url: string) => {
    window.clearTimeout(timerRef.current)
    let nextStatus: ShareCopyStatus
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(url)
      setFallbackUrl('')
      nextStatus = 'copied'
      setStatus('copied')
    } catch {
      setFallbackUrl(url)
      nextStatus = 'manual'
      setStatus('manual')
    }
    if (nextStatus === 'copied') {
      timerRef.current = window.setTimeout(() => {
        setStatus(prev => (prev === 'copied' ? '' : prev))
      }, 2400)
    }
  }, [])

  const reset = useCallback(() => {
    window.clearTimeout(timerRef.current)
    setStatus('')
    setFallbackUrl('')
  }, [])

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  return { status, fallbackUrl, copy, reset }
}
