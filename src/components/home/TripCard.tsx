import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Car, ChevronLeft, ChevronRight, MapPin, Mountain } from 'lucide-react'
import { AnimatedContent } from '@/components/reactbits/AnimatedContent'
import { FadeContent } from '@/components/reactbits/FadeContent'
import { GooeyNav } from '@/components/reactbits/GooeyNav'
import { Magnet } from '@/components/reactbits/Magnet'
import { RefineFrame } from '@/components/reactbits/RefineFrame'
import { useProfileCardVisual } from '@/components/reactbits/useProfileCardVisual'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatPrice } from '@/composables/useConsult'
import type { PromotionPricing } from '@/data/promotion'
import { useSquircleClip } from '@/composables/useSquircleClip'
import { tripHref } from '@/composables/shareUrl'
import { useRoutePricing } from '@/composables/usePromotion'
import {
  consumePendingRailRestore,
  homeCategoryStore,
  preloadTripAssets,
  startHomeToTripTransition,
  type HomeCategory,
} from '@/composables/useTripTransition'
import { routeCards, type TripSummary } from '@/data/home'
import { sceneryUi } from '@/data/scenery'
import { imgSkeletonRef } from '@/hooks/imgSkeleton'
import { revealRef } from '@/hooks/reveal'
import { t, useLocale } from '@/i18n'

interface TripProduct {
  key: string
  variants: TripSummary[]
}

type Category = HomeCategory
type LabelKey =
  | 'home.categoryAll'
  | 'home.categoryEnter'
  | 'home.categoryWinter'
  | 'home.categoryChuanxi'
  | 'home.categoryXinjiang'

const CATEGORIES: { key: Category; labelKey: LabelKey }[] = [
  { key: 'all', labelKey: 'home.categoryAll' },
  { key: 'enter', labelKey: 'home.categoryEnter' },
  { key: 'winter', labelKey: 'home.categoryWinter' },
  { key: 'chuanxi', labelKey: 'home.categoryChuanxi' },
  { key: 'xinjiang', labelKey: 'home.categoryXinjiang' },
]

const EMPTY_COPY: Record<Exclude<Category, 'all'>, { title: string; desc: string }> = {
  enter: { title: 'home.emptyTitle', desc: 'home.emptyDesc' },
  winter: { title: 'home.winterEmptyTitle', desc: 'home.winterEmptyDesc' },
  chuanxi: { title: 'home.chuanxiEmptyTitle', desc: 'home.chuanxiEmptyDesc' },
  xinjiang: { title: 'home.xinjiangEmptyTitle', desc: 'home.xinjiangEmptyDesc' },
}

function TripProductCard({
  product,
  curr,
  priceInfo,
  index,
  locale,
}: {
  product: TripProduct
  curr: TripSummary
  priceInfo: PromotionPricing
  index: number
  locale: string
}) {
  const navigate = useNavigate()
  const ready = curr.price > 0
  const faceRef = useRef<HTMLDivElement | null>(null)
  useProfileCardVisual(faceRef, { tiltStrength: 8 })
  const to = tripHref(curr.slug)

  const handlePreload = () => {
    preloadTripAssets(curr.slug, locale, curr.hero?.cover)
  }

  const handleNavigate = (event: MouseEvent<HTMLAnchorElement>) => {
    void startHomeToTripTransition({
      event,
      navigate,
      to,
      slug: curr.slug,
      groupKey: product.key,
      title: curr.title,
      cover: curr.hero?.cover,
      locale,
    })
  }

  return (
    <article
      ref={revealRef(index * 70)}
      className="trip-card relative block"
      data-trip-slug={curr.slug}
      data-trip-group={product.key}
      aria-labelledby={`trip-${product.variants[0]!.slug}-title`}
    >
      <FadeContent delayMs={index * 55} durationMs={380} className="h-full">
        <div ref={faceRef} className="trip-card-face overflow-hidden">
          {/* 整卡可点：透明覆盖链接。标题链接保留语义与键盘焦点，此层只扩大点击区域 */}
          <Link
            className="trip-card-overlay"
            to={to}
            aria-hidden="true"
            tabIndex={-1}
            onPointerEnter={handlePreload}
            onPointerDown={handlePreload}
            onClick={handleNavigate}
          />
          {/* 外层纸框：带内边距，内嵌第二层景点图卡 */}
          <div className="trip-card-frame">
          <div className="trip-card-media relative overflow-hidden">
          {curr.hero?.cover.src && (
            <RefineFrame
              status="complete"
              className="trip-card-refine"
              stageDuration={120}
              sweep={false}
              showStatus={false}
              background="var(--paper-2)"
              color="var(--ink)"
            >
              <img
                ref={imgSkeletonRef(false)}
                className="h-full w-full object-cover"
                src={curr.hero.cover.src}
                srcSet={curr.hero.cover.srcset}
                sizes="(max-width: 860px) calc(100vw - 40px), 600px"
                width={curr.hero.cover.width}
                height={curr.hero.cover.height}
                style={{ objectPosition: curr.hero.cover.position }}
                alt={curr.hero.cover.alt}
                loading="lazy"
                decoding="async"
              />
            </RefineFrame>
          )}
          <div className="trip-card-media-badges">
            <Badge
              variant="unstyled"
              className={`trip-card-status rounded-pill text-xs font-semibold${ready ? ' is-ready' : ' is-inquiry'}`}
            >
              {curr.status}
            </Badge>
          </div>
          <div className="trip-card-header">
            <p className="trip-card-eyebrow m-0 flex items-center gap-2 text-xs">
              <span>{t('common.daysNights', { days: curr.days, nights: curr.nights })}</span>
              <span aria-hidden="true">·</span>
              <span>{t('common.gatherAt', { city: curr.start })}</span>
            </p>
            <h3 id={`trip-${product.variants[0]!.slug}-title`} className="truncate" title={curr.title}>
              <Link
                className="trip-card-link text-inherit no-underline"
                to={to}
                onPointerEnter={handlePreload}
                onFocus={handlePreload}
                onPointerDown={handlePreload}
                onClick={handleNavigate}
              >
                <span className="trip-card-title-text">{curr.title}</span>
              </Link>
            </h3>
          </div>

        </div>
          </div>
        <div className="trip-card-copy flex flex-col gap-4">
          <div className="trip-card-meta flex flex-1 flex-col gap-3">
            <dl className="trip-card-specs">
              {curr.maxAltitude ? (
                <div className="trip-card-spec">
                  <dt><Mountain className="h-3.5 w-3.5" aria-hidden="true" /></dt>
                  <dd>{t('common.maxAltitude', { altitude: curr.maxAltitude.toLocaleString('zh-CN') })}</dd>
                </div>
              ) : null}
              <div className="trip-card-spec">
                <dt><MapPin className="h-3.5 w-3.5" aria-hidden="true" /></dt>
                <dd>{curr.start} → {curr.end}</dd>
              </div>
              {curr.vehicleLabel ? (
                <div className="trip-card-spec">
                  <dt><Car className="h-3.5 w-3.5" aria-hidden="true" /></dt>
                  <dd>{curr.vehicleLabel}</dd>
                </div>
              ) : null}
            </dl>

            <div className="trip-card-foot flex items-baseline">
              <p className={`trip-card-price m-0 flex flex-col gap-1${!ready ? ' is-pending' : ''}${priceInfo.active ? ' is-promo' : ''}`}>
                {ready ? (
                  <span className="trip-card-price-row flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <strong>¥{formatPrice(priceInfo.price)}</strong>
                    {priceInfo.originalPrice && (
                      <s
                        className="trip-card-price-was"
                        aria-label={t('promo.originalAria', { price: formatPrice(priceInfo.originalPrice) })}
                      >
                        ¥{formatPrice(priceInfo.originalPrice)}
                      </s>
                    )}
                    <small>{t('price.perPersonShort')}</small>
                  </span>
                ) : (
                  <strong>{t('price.pending')}</strong>
                )}
              </p>
            </div>
          </div>
        </div>
        </div>
      </FadeContent>
    </article>
  )
}

const TripShelf = memo(function TripShelf({
  category,
  products,
  pricing,
  locale,
}: {
  category: Category
  products: TripProduct[]
  pricing: (card: TripSummary) => PromotionPricing
  locale: string
}) {
  void locale
  const visibleProducts = useMemo(
    () => (category === 'all' ? products : products.filter(p => p.variants[0]!.category === category)),
    [category, products],
  )

  useSquircleClip(category)

  const railRef = useRef<HTMLDivElement | null>(null)
  const prevCategoryRef = useRef<Category>(category)
  const [shelfNav, setShelfNav] = useState({ prev: false, next: false })

  const syncShelfNav = useCallback(() => {
    const rail = railRef.current
    if (!rail) {
      setShelfNav({ prev: false, next: false })
      return
    }
    const maxScroll = rail.scrollWidth - rail.clientWidth
    setShelfNav({
      prev: rail.scrollLeft > 4,
      next: maxScroll > 4 && rail.scrollLeft < maxScroll - 4,
    })
  }, [])

  useEffect(() => {
    const rail = railRef.current
    if (rail) {
      if (prevCategoryRef.current !== category) {
        prevCategoryRef.current = category
        rail.scrollLeft = 0
      } else {
        const restored = consumePendingRailRestore()
        if (restored !== null) rail.scrollLeft = restored
      }
    }
    syncShelfNav()
    if (!rail || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(syncShelfNav)
    ro.observe(rail)
    return () => ro.disconnect()
  }, [category, visibleProducts.length, syncShelfNav])

  const scrollShelf = (direction: -1 | 1) => {
    const rail = railRef.current
    if (!rail) return
    const firstCard = rail.querySelector<HTMLElement>('.trip-card')
    const step = firstCard ? firstCard.offsetWidth + 24 : rail.clientWidth * 0.8
    rail.scrollBy({
      left: direction * step,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }

  if (!visibleProducts.length && category !== 'all') {
    return (
      <FadeContent durationMs={360}>
        <div className="winter-empty flex flex-col items-center justify-center text-center" role="status">
          <svg className="winter-empty-icon mb-5 h-14 w-14 text-ink-4" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="M24 4v40M6.7 14l34.6 20M6.7 34l34.6-20" />
            <path d="M20 8l4 4 4-4M20 40l4-4 4 4M9.5 18.5l5.6 1.2-1.2-5.6M38.5 29.5l-5.6-1.2 1.2 5.6M9.5 29.5l5.6-1.2-1.2 5.6M38.5 18.5l-5.6 1.2 1.2-5.6" />
          </svg>
          <p className="winter-empty-title font-semibold text-ink">{t(EMPTY_COPY[category].title)}</p>
          <p className="winter-empty-desc text-ink-3">{t(EMPTY_COPY[category].desc)}</p>
        </div>
      </FadeContent>
    )
  }

  if (!visibleProducts.length) {
    return (
      <FadeContent durationMs={360}>
        <div className="trip-empty text-center text-ink-3" role="status">
          <p className="trip-empty-title font-semibold text-ink">{t('home.emptyTitle')}</p>
          <p>{t('home.emptyDesc')}</p>
        </div>
      </FadeContent>
    )
  }

  return (
    <>
      <div ref={railRef} className="trip-list" onScroll={syncShelfNav}>
        {visibleProducts.map((product, index) => {
          const curr = product.variants[0]!
          return (
              <TripProductCard
                key={product.key}
                product={product}
                index={index}
                curr={curr}
                priceInfo={pricing(curr)}
                locale={locale}
              />
          )
        })}
      </div>
      {(shelfNav.prev || shelfNav.next) && (
        <div className="trip-shelf-nav mt-5 flex items-center justify-end gap-3">
          <Magnet magnetStrength={6} padding={6} disabled={!shelfNav.prev}>
            <Button
              variant="unstyled"
              size="none"
              className="trip-shelf-btn"
              aria-label={sceneryUi.previous}
              disabled={!shelfNav.prev}
              onClick={() => scrollShelf(-1)}
            >
              <ChevronLeft strokeWidth={2.1} aria-hidden="true" />
            </Button>
          </Magnet>
          <Magnet magnetStrength={6} padding={6} disabled={!shelfNav.next}>
            <Button
              variant="unstyled"
              size="none"
              className="trip-shelf-btn"
              aria-label={sceneryUi.next}
              disabled={!shelfNav.next}
              onClick={() => scrollShelf(1)}
            >
              <ChevronRight strokeWidth={2.1} aria-hidden="true" />
            </Button>
          </Magnet>
        </div>
      )}
    </>
  )
})

export function TripCard() {
  const locale = useLocale()
  const { pricing } = useRoutePricing()
  const category = homeCategoryStore.use()
  // 用延后值隔离卡片货架重建，保证点击 GooeyNav 时药丸/液滴动画先于多卡片 DOM 挂载立即响应。
  const renderedCategory = useDeferredValue(category)
  // 类别标签不随切换重建，避免 GooeyNav 因 items 引用变化做无谓的 DOM diff。
  const navItems = useMemo(() => {
    void locale // 语言切换时重建标签
    return CATEGORIES.map(item => ({ label: t(item.labelKey) }))
  }, [locale])

  const products = useMemo<TripProduct[]>(() => {
    const result: TripProduct[] = []
    const groups = new Map<string, TripProduct>()
    for (const card of routeCards) {
      const group = card.variant?.group
      if (group) {
        const existing = groups.get(group)
        if (existing) {
          existing.variants.push(card)
          continue
        }
      }
      const product: TripProduct = { key: group ?? card.slug, variants: [card] }
      if (group) groups.set(group, product)
      result.push(product)
    }
    return result
  }, [])

  const activeIndex = useMemo(
    () => CATEGORIES.findIndex(item => item.key === category),
    [category],
  )
  const handleCategoryChange = useCallback(
    (index: number) => homeCategoryStore.set(CATEGORIES[index]!.key),
    [],
  )

  return (
    <section id="route-list" className="trip-section" aria-labelledby="route-list-title">
      <div className="container">
        <AnimatedContent className="section-head" distance={28} duration={0.65} stagger={0.1}>
          <div>
            <h2 id="route-list-title">{t('home.routes')}</h2>
          </div>
        </AnimatedContent>

        {/* 类别切换：官方 React Bits GooeyNav（WebGL2 药丸碎裂成粒子流向选中项），
            通过 itemClassName 保留 .category-tab 契约给回归与样式。 */}
        <div className="category-tabs-wrap" aria-label={t('home.categoryAria')}>
          <GooeyNav
            theme="light"
            size="md"
            color="#1b1a17"
            activeTextColor="#fff"
            itemClassName="category-tab"
            activeItemClassName="is-active"
            activeIndex={activeIndex}
            items={navItems}
            onChange={handleCategoryChange}
            animationTime={480}
            particleCount={11}
            spread={26}
            gooeyness={0.5}
            wobble={0.28}
            hoverEffect
          />
        </div>

        <TripShelf
          category={renderedCategory}
          products={products}
          pricing={pricing}
          locale={locale}
        />
      </div>
    </section>
  )
}