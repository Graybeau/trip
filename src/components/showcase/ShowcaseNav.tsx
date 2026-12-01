import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import {
  SHOWCASE_MENU_PRIMARY,
  SHOWCASE_MENU_SECONDARY,
  SHOWCASE_NAV_PILL,
} from '@/data/showcase'
import {
  useShowcaseIntroDone,
  useShowcaseReducedMotion,
  useShowcaseScrollPercent,
} from './showcaseStore'

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    listener => {
      const mql = window.matchMedia('(min-width: 768px)')
      mql.addEventListener('change', listener)
      return () => mql.removeEventListener('change', listener)
    },
    () => window.matchMedia('(min-width: 768px)').matches,
    () => true,
  )
}

function HamburgerIcon({ open, reducedMotion }: { open: boolean; reducedMotion: boolean }) {
  const dur = reducedMotion ? '0.01s' : '0.4s'
  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)'
  return (
    <span className="relative grid h-4 w-4 place-items-center" aria-hidden="true">
      <span
        className="col-start-1 row-start-1 h-[1.6px] w-[15px] rounded-full bg-current"
        style={{
          transform: open ? 'translateY(0) rotate(45deg)' : 'translateY(-3px) rotate(0deg)',
          transition: `transform ${dur} ${ease}`,
        }}
      />
      <span
        className="col-start-1 row-start-1 h-[1.6px] w-[15px] rounded-full bg-current"
        style={{
          transform: open ? 'translateY(0) rotate(-45deg)' : 'translateY(3px) rotate(0deg)',
          transition: `transform ${dur} ${ease}`,
        }}
      />
    </span>
  )
}

function CortexMark() {
  return (
    <a href="#top" aria-label="回到顶部" className="sc-focus-ring group inline-flex">
      <span
        className="flex h-13 w-13 items-center justify-center rounded-full border transition-transform duration-500 group-hover:rotate-180"
        style={{
          borderColor: 'var(--sc-border)',
          backgroundColor: 'var(--sc-background)',
        }}
      >
        <svg viewBox="0 0 115 116" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M65.5223 1.01564C63.0826 -0.204227 60.212 1.56988 60.212 4.29759C60.212 5.68743 60.9972 6.95799 62.2403 7.57954L90.608 21.7634C97.2414 25.0801 97.2414 34.5463 90.608 37.8631L65.1871 50.5735C62.138 52.0981 60.212 55.2144 60.212 58.6234V106.875C60.212 113.565 67.2528 117.917 73.2369 114.925L109.937 96.5744C112.987 95.0499 114.913 91.9335 114.913 88.5246V31.2731C114.913 27.8641 112.987 24.7478 109.937 23.2232L65.5223 1.01564Z"
            fill="currentColor"
          />
          <path
            d="M0 84.6134C0 88.0223 1.92602 91.1387 4.97508 92.6632L49.3903 114.871C51.83 116.091 54.7006 114.317 54.7006 111.589C54.7006 110.199 53.9153 108.928 52.6722 108.307L24.3046 94.1231C17.6711 90.8064 17.6711 81.3401 24.3046 78.0234L49.7255 65.3129C52.7746 63.7884 54.7006 60.672 54.7006 57.2631V9.01161C54.7006 2.32117 47.6598 -2.03029 41.6757 0.961767L4.97508 19.3121C1.92602 20.8366 0 23.953 0 27.3619V84.6134Z"
            fill="currentColor"
          />
        </svg>
      </span>
    </a>
  )
}

export function ShowcaseNav() {
  const reducedMotion = useShowcaseReducedMotion()
  const isDesktop = useIsDesktop()
  const introDone = useShowcaseIntroDone()
  const scrollPercent = useShowcaseScrollPercent()
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement | null>(null)

  const visible = reducedMotion || introDone

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const closeMenu = () => setOpen(false)
  const pillWidth = open ? 296 : isDesktop ? 200 : 128

  return (
    <header
      className="sc-nav-header fixed inset-x-0 top-0 z-50"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : `translateY(${reducedMotion ? 0 : -16}px)`,
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      <div className="relative flex h-20 items-center justify-between px-5 sm:px-8 lg:px-10">
        {/* Left: Brand mark + quick links */}
        <div className="flex items-center gap-3">
          <CortexMark />
          <nav
            aria-label="页面导航"
            className="hidden h-13 items-center gap-1 rounded-full border p-1.5 md:flex"
            style={{
              backgroundColor: 'var(--sc-background)',
              borderColor: 'var(--sc-border)',
            }}
          >
            {SHOWCASE_NAV_PILL.map(item => (
              <a
                key={item.href}
                href={item.href}
                className="sc-focus-ring flex h-10 items-center rounded-full px-5 text-sm font-medium transition-opacity hover:opacity-75"
                style={{ color: 'var(--sc-muted-foreground)' }}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        {/* Center: Morphing dark capsule + progress badge + dropdown */}
        <div className="absolute top-1.5 right-5 z-50 md:right-auto md:left-1/2 md:-translate-x-1/2">
          <div
            className="relative rounded-[28px] p-2 transition-[width,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              width: pillWidth,
              boxShadow: open ? '0 30px 70px -24px rgba(0, 0, 0, 0.25)' : '0 30px 70px -24px rgba(0, 0, 0, 0)',
            }}
          >
            <div
              className="pointer-events-none absolute inset-0 rounded-[28px] border transition-opacity duration-300"
              style={{
                backgroundColor: 'var(--sc-background)',
                borderColor: 'var(--sc-border)',
                opacity: open ? 1 : 0,
              }}
            />

            <div className="relative">
              <div
                className="flex h-13 w-full items-center justify-end gap-2 rounded-full pr-1.5 pl-1.5 md:justify-between md:pr-2"
                style={{
                  backgroundColor: 'var(--sc-surface)',
                  color: 'var(--sc-surface-foreground)',
                }}
              >
                <button
                  ref={buttonRef}
                  type="button"
                  onClick={() => setOpen(prev => !prev)}
                  aria-expanded={open}
                  aria-label={open ? '关闭菜单' : '打开菜单'}
                  className="sc-focus-ring flex cursor-pointer items-center gap-2.5 rounded-full px-3 py-1.5 text-sm font-medium transition-opacity hover:opacity-80"
                >
                  <HamburgerIcon open={open} reducedMotion={reducedMotion} />
                  <span className="inline-block min-w-[4ch] text-left whitespace-nowrap">
                    {open ? '关闭' : '菜单'}
                  </span>
                </button>

                {isDesktop && (
                  <span
                    aria-hidden="true"
                    className="min-w-14 shrink-0 rounded-full px-3 py-1.5 text-center text-[13px] font-medium tabular-nums"
                    style={{
                      backgroundColor: 'color-mix(in srgb, currentColor 16%, transparent)',
                    }}
                  >
                    {scrollPercent}%
                  </span>
                )}
              </div>

              <div className="sc-drawer-panel" data-open={open ? 'true' : 'false'}>
                <div className="sc-drawer-inner">
                  <div className="flex justify-center">
                    <div className="w-[280px] shrink-0 px-4 pt-7 pb-3">
                      <div className="flex flex-col gap-2">
                        <span
                          className="sc-drawer-item mb-1 text-[11px] font-medium tracking-wider uppercase"
                          style={{ color: 'var(--sc-muted-foreground)', ['--sc-item-index' as string]: 0 }}
                        >
                          导航目录
                        </span>
                        {SHOWCASE_MENU_PRIMARY.map((item, idx) =>
                          item.href.startsWith('#') ? (
                            <a
                              key={item.href}
                              href={item.href}
                              onClick={closeMenu}
                              className="sc-focus-ring sc-drawer-item w-fit text-[24px] leading-tight font-medium tracking-tight transition-opacity hover:opacity-60"
                              style={{ color: 'var(--sc-foreground)', ['--sc-item-index' as string]: idx + 1 }}
                            >
                              {item.label}
                            </a>
                          ) : (
                            <Link
                              key={item.href}
                              to={item.href}
                              onClick={closeMenu}
                              className="sc-focus-ring sc-drawer-item w-fit text-[24px] leading-tight font-medium tracking-tight transition-opacity hover:opacity-60"
                              style={{ color: 'var(--sc-foreground)', ['--sc-item-index' as string]: idx + 1 }}
                            >
                              {item.label}
                            </Link>
                          ),
                        )}
                      </div>

                      <div
                        className="sc-drawer-item my-6 h-px w-full"
                        style={{ backgroundColor: 'var(--sc-border)', ['--sc-item-index' as string]: 5 }}
                      />

                      <div className="flex flex-col gap-3">
                        <span
                          className="sc-drawer-item text-[11px] font-medium tracking-wider uppercase"
                          style={{ color: 'var(--sc-muted-foreground)', ['--sc-item-index' as string]: 6 }}
                        >
                          精选路线
                        </span>
                        <div className="flex flex-wrap gap-x-5 gap-y-2">
                          {SHOWCASE_MENU_SECONDARY.map((item, idx) => (
                            <Link
                              key={item.href}
                              to={item.href}
                              onClick={closeMenu}
                              className="sc-focus-ring sc-drawer-item text-sm font-medium opacity-80 transition-opacity hover:opacity-100"
                              style={{ color: 'var(--sc-foreground)', ['--sc-item-index' as string]: 7 + idx }}
                            >
                              {item.label}
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Secondary link + CTA */}
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="sc-focus-ring hidden h-13 items-center rounded-full px-5 text-sm font-medium whitespace-nowrap transition-opacity hover:opacity-75 md:inline-flex"
            style={{ color: 'var(--sc-foreground)' }}
          >
            主站
          </Link>
          <a
            href="#showcase-film"
            className="sc-focus-ring hidden h-13 items-center rounded-full px-6 text-sm font-medium whitespace-nowrap transition-opacity hover:opacity-85 md:inline-flex"
            style={{
              backgroundColor: 'var(--sc-foreground)',
              color: 'var(--sc-background)',
            }}
          >
            观看短片
          </a>
        </div>
      </div>

      {open && (
        <button
          type="button"
          aria-label="关闭菜单"
          onClick={closeMenu}
          className="fixed inset-0 -z-10 cursor-default bg-transparent"
        />
      )}
    </header>
  )
}
