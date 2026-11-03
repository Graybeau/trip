import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'

const ROUTES_DIR = fileURLToPath(new URL('./src/data/routes', import.meta.url))
const ROUTE_PROMOTIONS_ID = 'virtual:route-promotions'

/**
 * 首页路线卡与详情页共用同一份特价团期：构建时只从 `src/data/routes/<slug>.json`（简中源）抽出 `promotions`，
 * 生成轻量虚拟模块，首页不必打包整份路线 JSON；详情页仍按需加载完整 JSON。改 JSON 后开发服务器会自动失效重载。
 */
function routePromotions(): Plugin {
  const resolvedId = `\0${ROUTE_PROMOTIONS_ID}`
  return {
    name: 'trip-route-promotions',
    resolveId(id) {
      return id === ROUTE_PROMOTIONS_ID ? resolvedId : undefined
    },
    load(id) {
      if (id !== resolvedId) return undefined
      const result: Record<string, unknown> = {}
      // 只取主文件（slug.json）；slug.en.json / slug.zh-TW.json 是文字 overlay
      for (const file of readdirSync(ROUTES_DIR).filter(name => name.endsWith('.json') && !name.slice(0, -5).includes('.')).sort()) {
        const fullPath = path.join(ROUTES_DIR, file)
        this.addWatchFile(fullPath)
        const promotions = (JSON.parse(readFileSync(fullPath, 'utf8')) as { promotions?: unknown }).promotions
        if (promotions !== undefined) result[file.slice(0, -5)] = promotions
      }
      return `export default ${JSON.stringify(result)}`
    },
    handleHotUpdate({ file, server }) {
      if (path.dirname(file) !== ROUTES_DIR) return
      const mod = server.moduleGraph.getModuleById(resolvedId)
      if (mod) server.moduleGraph.invalidateModule(mod)
    },
  }
}

/**
 * 线上域名写进 index.html 的 canonical / og 标签（微信等爬虫不执行 JS，只读静态 HTML）。
 * 只在配置了 VITE_SITE_ORIGIN（.env.production）时注入；本地开发不加，避免把 localhost 写进去。
 * 路由切换后由 src/composables/shareUrl.ts 的 applyCanonical 更新 canonical / og:url。
 */
function siteOriginMeta(): Plugin {
  let origin = ''
  return {
    name: 'trip-site-origin-meta',
    configResolved(config) {
      const raw = String(config.env.VITE_SITE_ORIGIN ?? '').trim()
      try { origin = raw ? new URL(raw).origin : '' } catch { origin = '' }
    },
    transformIndexHtml() {
      if (!origin) return
      const meta = (property: string, content: string) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' as const })
      return [
        { tag: 'link', attrs: { rel: 'canonical', href: `${origin}/` }, injectTo: 'head' },
        meta('og:url', `${origin}/`),
        meta('og:image', `${origin}/assets/img/itinerary/namcha-wide-1280.webp`),
      ]
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), routePromotions(), siteOriginMeta()],
  // vue-i18n esm-bundler 特性开关：只用 Composition API，关闭 legacy 与生产 devtools
  define: {
    __VUE_I18N_FULL_INSTALL__: true,
    __VUE_I18N_LEGACY_API__: false,
    __INTLIFY_PROD_DEVTOOLS__: false,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    // 目标浏览器：iOS 15+ / Android Chrome 100+，避免多余降级代码
    target: 'es2020',
    cssCodeSplit: true,
    reportCompressedSize: true,
    // 产物目录由 CI / 部署脚本先行清理，构建过程不删除已有文件
    emptyOutDir: false,
  },
})
