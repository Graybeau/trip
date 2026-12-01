import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ShowcaseHero } from '@/components/showcase/ShowcaseHero'
import { ShowcaseLenisProvider } from '@/components/showcase/ShowcaseLenisProvider'
import { ShowcaseManifesto } from '@/components/showcase/ShowcaseManifesto'
import { ShowcaseNav } from '@/components/showcase/ShowcaseNav'
import { ShowcaseThemeSwitch } from '@/components/showcase/ShowcaseThemeSwitch'
import { ShowcaseVideo } from '@/components/showcase/ShowcaseVideo'
import { useShowcaseTheme } from '@/components/showcase/showcaseStore'
import '@/styles/showcase.css'

export function ShowcaseView() {
  const theme = useShowcaseTheme()

  useEffect(() => {
    document.title = 'Trip · 光影实验首屏'
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0a0a0a' : '#ffffff')
    }
  }, [theme])

  return (
    <ShowcaseLenisProvider>
      <div className="showcase-page flex flex-col" data-theme={theme}>
        <a href="#main-content" className="sc-skip-link">
          跳到主要内容
        </a>

        <ShowcaseNav />

        <main id="main-content" tabIndex={-1} className="flex-1 overflow-x-clip">
          <ShowcaseHero />
          <ShowcaseVideo />
          <ShowcaseManifesto />
        </main>

        <footer className="border-t" style={{ borderColor: 'var(--sc-border)' }}>
          <div className="mx-auto max-w-[1440px] px-5 pt-16 sm:px-8 sm:pt-20 lg:px-10">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <p className="text-sm" style={{ color: 'var(--sc-muted-foreground)' }}>
                WebGL 正交圆环着色器 · Lenis 平滑滚动 · 深浅主题系统
              </p>
              <Link
                to="/"
                className="sc-focus-ring inline-flex h-11 w-fit items-center rounded-full px-6 text-sm font-medium whitespace-nowrap transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: 'var(--sc-foreground)',
                  color: 'var(--sc-background)',
                }}
              >
                返回旅行路线主页
              </Link>
            </div>

            <div className="mt-16 flex flex-col-reverse items-start justify-between gap-4 pt-6 sm:flex-row sm:items-center">
              <p className="text-xs" style={{ color: 'var(--sc-muted-foreground)' }}>
                © {new Date().getFullYear()} Trip Showcase.
              </p>
              <p className="text-xs" style={{ color: 'var(--sc-muted-foreground)' }}>
                Every frame captured along the Sichuan–Tibet route.
              </p>
            </div>

            <div aria-hidden="true" className="pointer-events-none overflow-hidden select-none">
              <p
                className="translate-y-[22%] text-center text-[clamp(90px,22vw,300px)] leading-[0.85] font-medium tracking-tighter"
                style={{ color: 'var(--sc-muted)' }}
              >
                Trip
              </p>
            </div>
          </div>
        </footer>

        <ShowcaseThemeSwitch />
      </div>
    </ShowcaseLenisProvider>
  )
}

export default ShowcaseView
