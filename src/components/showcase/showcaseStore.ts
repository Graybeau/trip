import { useSyncExternalStore } from 'react'

export type ShowcaseTheme = 'light' | 'dark'

export interface ShowcaseScrollSnapshot {
  scrollY: number
  limit: number
  progress: number
  velocity: number
}

const THEME_STORAGE_KEY = 'trip-showcase-theme'

let introDone = false
const introListeners = new Set<() => void>()

export function markShowcaseIntroDone(): void {
  if (introDone) return
  introDone = true
  introListeners.forEach(listener => listener())
}

export function resetShowcaseIntro(): void {
  introDone = false
  introListeners.forEach(listener => listener())
}

function subscribeIntroDone(listener: () => void): () => void {
  introListeners.add(listener)
  return () => introListeners.delete(listener)
}

export function useShowcaseIntroDone(): boolean {
  return useSyncExternalStore(subscribeIntroDone, () => introDone, () => false)
}

function readInitialTheme(): ShowcaseTheme {
  if (typeof window === 'undefined') return 'light'
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // ignore storage errors
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

let currentTheme: ShowcaseTheme = readInitialTheme()
const themeListeners = new Set<() => void>()

export function setShowcaseTheme(next: ShowcaseTheme): void {
  if (currentTheme === next) return
  currentTheme = next
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next)
  } catch {
    // ignore storage errors
  }
  themeListeners.forEach(listener => listener())
}

export function toggleShowcaseTheme(): void {
  setShowcaseTheme(currentTheme === 'dark' ? 'light' : 'dark')
}

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener)
  return () => themeListeners.delete(listener)
}

export function useShowcaseTheme(): ShowcaseTheme {
  return useSyncExternalStore(subscribeTheme, () => currentTheme, () => 'light')
}

function subscribeReducedMotion(listener: () => void): () => void {
  const mql = window.matchMedia('(prefers-reduced-motion: reduce)')
  mql.addEventListener('change', listener)
  return () => mql.removeEventListener('change', listener)
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useShowcaseReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, getReducedMotionSnapshot, () => false)
}

let scrollSnapshot: ShowcaseScrollSnapshot = {
  scrollY: 0,
  limit: 1,
  progress: 0,
  velocity: 0,
}

const scrollListeners = new Set<() => void>()

export function updateShowcaseScroll(next: ShowcaseScrollSnapshot): void {
  scrollSnapshot = next
  scrollListeners.forEach(listener => listener())
}

export function getShowcaseScrollSnapshot(): ShowcaseScrollSnapshot {
  return scrollSnapshot
}

export function subscribeShowcaseScroll(listener: () => void): () => void {
  scrollListeners.add(listener)
  return () => scrollListeners.delete(listener)
}

export function useShowcaseScrollPercent(): number {
  return useSyncExternalStore(
    subscribeShowcaseScroll,
    () => Math.round(Math.max(0, Math.min(1, scrollSnapshot.progress)) * 100),
    () => 0,
  )
}
