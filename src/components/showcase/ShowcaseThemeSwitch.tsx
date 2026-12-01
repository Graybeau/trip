import { Moon, Sun } from 'lucide-react'
import {
  toggleShowcaseTheme,
  useShowcaseIntroDone,
  useShowcaseReducedMotion,
  useShowcaseTheme,
} from './showcaseStore'

export function ShowcaseThemeSwitch() {
  const introDone = useShowcaseIntroDone()
  const reducedMotion = useShowcaseReducedMotion()
  const theme = useShowcaseTheme()

  if (!introDone && !reducedMotion) return null

  const isDark = theme === 'dark'

  const handleToggle = () => {
    // Disable CSS transitions for one frame to mirror next-themes disableTransitionOnChange
    const style = document.createElement('style')
    style.appendChild(
      document.createTextNode('*,*::before,*::after{transition:none!important}'),
    )
    document.head.appendChild(style)
    toggleShowcaseTheme()
    void window.getComputedStyle(document.body).opacity
    window.setTimeout(() => {
      style.remove()
    }, 1)
  }

  return (
    <div className="fixed right-6 bottom-6 z-50">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={isDark ? '切换到浅色主题' : '切换到深色主题'}
        aria-pressed={isDark}
        className="sc-focus-ring flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border opacity-45 shadow-lg transition-opacity duration-300 hover:opacity-100 hover:shadow-xl focus-visible:opacity-100"
        style={{
          backgroundColor: 'var(--sc-muted)',
          color: 'var(--sc-foreground)',
          borderColor: 'var(--sc-border)',
        }}
      >
        {isDark ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
      </button>
    </div>
  )
}
