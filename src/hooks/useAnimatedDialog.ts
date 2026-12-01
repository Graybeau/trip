import { useCallback, useEffect, useRef, useState } from 'react'
import type React from 'react'
import { prefersReducedMotion } from '@/composables/useScroll'

const CLOSE_MS = 200

export interface AnimatedDialogOptions {
  onAfterOpen?: () => void
  onAfterClose?: () => void
}

/**
 * 统一的原生 <dialog> 淡入淡出生命周期：
 * 打开时先 showModal 再下一帧挂 .is-open；关闭时先撤 .is-open 走 200ms 过渡，
 * 减少动态效果时立即 close()；Esc (cancel) 与点击遮罩走同一关闭路径。
 */
export function useAnimatedDialog(options: AnimatedDialogOptions = {}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const closeTimerRef = useRef(0)
  const [shown, setShown] = useState(false)
  const optionsRef = useRef(options)

  useEffect(() => {
    optionsRef.current = options
  })

  useEffect(() => () => window.clearTimeout(closeTimerRef.current), [])

  const openDialog = useCallback((beforeShow?: () => void) => {
    const el = dialogRef.current
    if (!el) return
    window.clearTimeout(closeTimerRef.current)
    beforeShow?.()
    if (!el.open) el.showModal()
    optionsRef.current.onAfterOpen?.()
    requestAnimationFrame(() => {
      setShown(true)
    })
  }, [])

  const closeDialog = useCallback(() => {
    const el = dialogRef.current
    if (!el?.open) return
    setShown(false)
    window.clearTimeout(closeTimerRef.current)
    if (prefersReducedMotion()) {
      el.close()
      optionsRef.current.onAfterClose?.()
      return
    }
    closeTimerRef.current = window.setTimeout(() => {
      el.close()
      optionsRef.current.onAfterClose?.()
    }, CLOSE_MS)
  }, [])

  const onCancel = useCallback((event: React.SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault()
    closeDialog()
  }, [closeDialog])

  const onBackdrop = useCallback((event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) closeDialog()
  }, [closeDialog])

  const onClose = useCallback(() => {
    setShown(false)
    optionsRef.current.onAfterClose?.()
  }, [])

  return { dialogRef, shown, openDialog, closeDialog, onCancel, onBackdrop, onClose }
}
