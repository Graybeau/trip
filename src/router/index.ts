import { watch } from 'vue'
import { createRouter, createWebHistory, type RouteLocationNormalizedLoaded, type RouteRecordRaw } from 'vue-router'

import HomeView from '@/views/HomeView.vue'
import { loadTrip } from '@/data/trips'
import { anchorOffsetFor, prefersReducedMotion } from '@/composables/useScroll'
import { applyCanonical } from '@/composables/shareUrl'
import { currentLocale, t } from '@/i18n'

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
    path: '/trip/:slug',
    name: 'trip-detail',
    // 页面和对应路线数据均按需加载。
    component: () => import('@/views/TripView.vue'),
    props: to => ({ detail: to.meta.tripDetail ?? null }),
    meta: { themeColor: '#faf7f2' },
  },
  // 只兼容确切的历史链接，不把其它路线错误导向藏东行程。
  { path: '/trip/藏东川藏中线穿越12日.html', redirect: '/trip/cangdong-12d' },
  { path: '/trip/:pathMatch(.*)*', name: 'trip-missing', component: () => import('@/views/TripView.vue'), props: { detail: null }, meta: { titleKey: 'meta.missingTitle', descriptionKey: 'meta.missingDescription', themeColor: '#faf7f2' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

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
      if (!target) return { top: 0 }
      return { el: target, top: anchorOffsetFor(target), behavior: prefersReducedMotion() ? 'auto' : 'smooth' }
    }
    return { top: 0 }
  },
})

/** beforeResolve 同样处理同一路由仅 slug 变化的切换，避免沿用上一条路线。 */
router.beforeResolve(async to => {
  if (to.name !== 'trip-detail') return
  // i18n 二期：按当前界面语言合并路线文字 overlay，缺字段回退简体中文
  const detail = await loadTrip(String(to.params.slug ?? ''), currentLocale.value)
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
  // canonical / og:url 指向线上域名（生产）或当前 origin（开发），不带 hash / query
  applyCanonical(`${import.meta.env.BASE_URL.replace(/\/$/, '')}${to.path}`)
})

/**
 * 切换语言：UI 文案即时重算；详情页再用同一地址强制导航一次，让 beforeResolve 按新语言重新加载当前行程
 * （TripView 以 slug 为 key，同一路线不重建组件，展开状态与滚动位置保留）。
 */
watch(currentLocale, () => {
  const current = router.currentRoute.value
  if (current.name === 'trip-detail') {
    localeReloadPending = true
    void router.replace({ path: current.path, query: current.query, hash: current.hash, force: true })
      .catch(() => undefined)
      .finally(() => { setTimeout(() => { localeReloadPending = false }, 0) })
    return
  }
  applyMeta(current)
})

export default router
