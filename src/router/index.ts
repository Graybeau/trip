import { watch } from 'vue'
import { createRouter, createWebHistory, type RouteLocationNormalized, type RouteLocationNormalizedLoaded, type RouteRecordRaw } from 'vue-router'

import HomeView from '@/views/HomeView.vue'
import { loadTrip } from '@/data/trips'
import { SHORT_CODE_BY_SLUG, slugForShortCode } from '@/data/shortLinks'
import { anchorOffsetFor, prefersReducedMotion } from '@/composables/useScroll'
import { applyCanonical, tripPath } from '@/composables/shareUrl'
import { currentLocale, t } from '@/i18n'

/** 短码路由只匹配已登记的码，其它路径落到 catch-all，避免 /about 之类误入详情空页 */
const SHORT_CODE_ROUTE_PATTERN = Object.values(SHORT_CODE_BY_SLUG).join('|')
/** 两条详情路由（长链接兼容 + 短码）共用同一组件与 props */
const detailComponent = () => import('@/views/TripView.vue')
const detailProps = (to: RouteLocationNormalized) => ({ detail: to.meta.tripDetail ?? null })
/** 从任一条详情路由取出真实 slug；短码路由先反查，查不到即视为无效 */
function routeSlug(to: RouteLocationNormalized): string {
  if (to.name === 'trip-short') return slugForShortCode(String(to.params.shortCode ?? ''))
  return String(to.params.slug ?? '')
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: {
      titleKey: 'meta.homeTitle',
      descriptionKey: 'meta.homeDescription',
      themeColor: '#162329',
    },
  },
  {
    // 历史长链接继续可用，但站内不再生成；canonical 统一指向短码
    path: '/trip/:slug',
    name: 'trip-detail',
    component: detailComponent,
    props: detailProps,
    meta: { themeColor: '#faf7f2' },
  },
  // 只兼容确切的历史链接，不把其它路线错误导向藏东行程。
  { path: '/trip/藏东川藏中线穿越12日.html', redirect: '/cd1' },
  { path: '/trip/:pathMatch(.*)*', name: 'trip-missing', component: detailComponent, props: { detail: null }, meta: { titleKey: 'meta.missingTitle', descriptionKey: 'meta.missingDescription', themeColor: '#faf7f2' } },
  // 分享短链：直接渲染对应详情，地址栏保持 /<code>，不跳长路径、不暴露路线语义。
  {
    path: `/:shortCode(${SHORT_CODE_ROUTE_PATTERN})`,
    name: 'trip-short',
    component: detailComponent,
    props: detailProps,
    meta: { themeColor: '#faf7f2' },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

/** 详情页之间换 slug（A/B 线切换）：与首页进入、同页锚点跳转区分开 */
function isSlugSwitch(to: RouteLocationNormalized, from: RouteLocationNormalized) {
  const detailNames = ['trip-detail', 'trip-short']
  return detailNames.includes(String(to.name)) && detailNames.includes(String(from.name))
    && routeSlug(to) !== routeSlug(from)
}

function queryHash(hash: string): Element | null {
  try { return document.querySelector(decodeURIComponent(hash)) } catch { return null }
}

/** 等 hash 目标出现（上限 1500ms，MutationObserver），再定位；不平滑滚。超时回落到顶部 */
const HASH_WAIT_MS = 1500
function settleOnHash(hash: string): Promise<{ el: Element; top: number; behavior: 'instant' } | { top: number }> {
  return new Promise(resolve => {
    const done = (el: Element | null) => {
      observer.disconnect()
      window.clearTimeout(timer)
      resolve(el ? { el, top: anchorOffsetFor(el), behavior: 'instant' } : { top: 0 })
    }
    const observer = new MutationObserver(() => {
      const el = queryHash(hash)
      if (el) done(el)
    })
    const timer = window.setTimeout(() => done(queryHash(hash)), HASH_WAIT_MS)
    observer.observe(document.body, { childList: true, subtree: true })
  })
}

/** 语言切换触发的同地址重载：scrollBehavior 据此不滚动 */
let localeReloadPending = false

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    // 刷新 / 首次进入：交给浏览器恢复位置，避免再滚一次
    if (!from.matched.length) return false
    // 切换语言重新加载当前行程：同一地址，保持阅读位置
    if (localeReloadPending && to.fullPath === from.fullPath) {
      localeReloadPending = false
      return false
    }
    if (savedPosition) return savedPosition
    if (to.hash) {
      // P1-14：与 scroll-margin-top / scrollToId 共用同一偏移
      let target: Element | null = null
      try { target = document.querySelector(decodeURIComponent(to.hash)) } catch { target = null }
      if (!target) {
        // 换线（同一路由换 slug，如 A/B 线选择卡）：新页面刚重建 / 数据刚到，等锚点出现再定位，超时才回顶部
        if (isSlugSwitch(to, from)) return settleOnHash(to.hash)
        return { top: 0 }
      }
      // 换线停在选择卡：跨路线不平滑滚。注意 trip.css 给 html 设了 scroll-behavior:smooth，
      // 'auto' 会被它接管成平滑，所以这里必须显式 'instant'；其它锚点跳转保持原样
      const behavior = isSlugSwitch(to, from) ? 'instant' : prefersReducedMotion() ? 'auto' : 'smooth'
      return { el: target, top: anchorOffsetFor(target), behavior }
    }
    return { top: 0 }
  },
})

/** beforeResolve 同样处理同一路由仅 slug / 短码变化的切换，避免沿用上一条路线。 */
router.beforeResolve(async to => {
  if (to.name !== 'trip-detail' && to.name !== 'trip-short') return
  const slug = routeSlug(to)
  // 短码白名单已在路由正则里约束，这里再挡一层：解析不到 slug 时按「路线不存在」渲染。
  const detail = slug ? await loadTrip(slug, currentLocale.value) : null
  to.meta.tripDetail = detail
  // 路线标题 / 简介来自当前语言的路线内容；路线不存在时走 UI 字典
  to.meta.title = detail ? `${detail.info.title} | ${detail.info.subtitle}` : undefined
  to.meta.description = detail?.info.intro
  to.meta.titleKey = detail ? undefined : 'meta.missingTitle'
  to.meta.descriptionKey = detail ? undefined : 'meta.missingDescription'
})

/** SPA 没有服务端渲染，标题与描述在这里跟着路由走；切换语言时同样重算 */
function applyMeta(to: RouteLocationNormalizedLoaded) {
  const meta = to.meta as {
    title?: string
    description?: string
    titleKey?: string
    descriptionKey?: string
    themeColor?: string
  }
  const title = meta.titleKey ? t(meta.titleKey) : meta.title
  const description = meta.descriptionKey ? t(meta.descriptionKey) : meta.description
  const { themeColor } = meta

  if (title) document.title = title

  const metaDesc = document.querySelector('meta[name="description"]')
  if (description && metaDesc) metaDesc.setAttribute('content', description)

  const metaTheme = document.querySelector('meta[name="theme-color"]')
  if (themeColor && metaTheme) metaTheme.setAttribute('content', themeColor)
}

router.afterEach(to => {
  applyMeta(to)
  // canonical / og:url 指向规范短链：分享一律用短码，不暴露 /trip/<slug> 语义、不带 hash / query。
  // 首页及非详情路由仍按当前路径；历史长链接打开时也归一到短码，避免同一页两个规范地址。
  const detail = to.meta.tripDetail as { info?: { slug?: string } } | null | undefined
  const canonicalPath = detail?.info?.slug
    ? tripPath(detail.info.slug)
    : `${import.meta.env.BASE_URL.replace(/\/$/, '')}${to.path}`
  applyCanonical(canonicalPath)
})

/**
 * 切换语言：UI 文案即时重算；详情页再用同一地址强制导航一次，让 beforeResolve 按新语言重新加载当前行程
 * （TripView 以 slug 为 key，同一路线不重建组件，展开状态与滚动位置保留）。
 */
watch(currentLocale, () => {
  const current = router.currentRoute.value
  if (current.name === 'trip-detail' || current.name === 'trip-short') {
    localeReloadPending = true
    void router.replace({ path: current.path, query: current.query, hash: current.hash, force: true })
      .catch(() => undefined)
      .finally(() => { setTimeout(() => { localeReloadPending = false }, 0) })
    return
  }
  applyMeta(current)
})

export default router
