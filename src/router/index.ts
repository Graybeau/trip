import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import HomeView from '@/views/HomeView.vue'
import { loadTrip } from '@/data/trips'
import { anchorOffsetFor, prefersReducedMotion } from '@/composables/useScroll'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: {
      title: 'TRIP · 沿着风景，去远方',
      description: '全屏探索南迦巴瓦、鲁朗、墨脱、帕隆藏布与丹巴藏寨，查看藏东秘境 · 川藏中线各日安排与完整12日行程。',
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
  { path: '/trip/:pathMatch(.*)*', name: 'trip-missing', component: () => import('@/views/TripView.vue'), props: { detail: null }, meta: { title: '路线不存在 | TRIP', description: '该路线不存在或尚未录入，请返回首页选择已录入的路线。', themeColor: '#faf7f2' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    // 刷新 / 首次进入：交给浏览器恢复位置，避免再滚一次
    if (!from.matched.length) return false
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
  const detail = await loadTrip(String(to.params.slug ?? ''))
  to.meta.tripDetail = detail
  to.meta.title = detail
    ? `${detail.info.title} | ${detail.info.subtitle}`
    : '路线不存在 | TRIP'
  to.meta.description = detail?.info.intro ?? '该路线不存在或尚未录入，请返回首页选择已录入的路线。'
})

/** SPA 没有服务端渲染，标题与描述在这里跟着路由走 */
router.afterEach((to) => {
  const { title, description, themeColor } = to.meta as {
    title?: string
    description?: string
    themeColor?: string
  }

  if (title) document.title = title

  const metaDesc = document.querySelector('meta[name="description"]')
  if (description && metaDesc) metaDesc.setAttribute('content', description)

  const metaTheme = document.querySelector('meta[name="theme-color"]')
  if (themeColor && metaTheme) metaTheme.setAttribute('content', themeColor)
})

export default router
