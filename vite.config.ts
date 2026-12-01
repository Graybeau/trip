import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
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
  let host = ''
  return {
    name: 'trip-site-origin-meta',
    configResolved(config) {
      const raw = String(config.env.VITE_SITE_ORIGIN ?? '').trim()
      try {
        const url = raw ? new URL(raw) : null
        origin = url?.origin ?? ''
        host = url?.hostname ?? ''
      } catch {
        origin = ''
        host = ''
      }
    },
    transformIndexHtml() {
      if (!origin) return
      const meta = (property: string, content: string) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' as const })
      /** 域名来源校验：仅阻止把构建产物整站挂到别的域名；本地/局域网预览放行。
       *  不是安全边界（脚本可被删掉），只拦最低级的整站盗用。 */
      const hostGuard = `
(function () {
  var h = location.hostname;
  if (h === ${JSON.stringify(host)} || h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return;
  if (/^(192\\.168|10|172\\.(1[6-9]|2[0-9]|3[01]))\\./.test(h)) return;
  location.replace(${JSON.stringify(origin)} + location.pathname + location.search);
})();`
      return [
        { tag: 'link', attrs: { rel: 'canonical', href: `${origin}/` }, injectTo: 'head' },
        meta('og:url', `${origin}/`),
        meta('og:image', `${origin}/assets/img/itinerary/namcha-wide-1280.webp`),
        { tag: 'meta', attrs: { name: 'robots', content: 'index,follow,max-snippet:200,max-image-preview:large,max-video-preview:-1' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' }, injectTo: 'head' },
        { tag: 'script', children: hostGuard, injectTo: 'head' },
      ]
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), routePromotions(), siteOriginMeta()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@ds': fileURLToPath(new URL('./public/assets/design-system', import.meta.url)),
    },
  },
  server: {
    proxy: {
      // 本地开发：/api 转到本机后端。启动后端见 server/README 说明
      // （cd server && .venv/bin/uvicorn app.main:app --reload --port 8000）
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false },
    },
  },
  build: {
    // 目标浏览器：iOS 15+ / Android Chrome 100+，避免多余降级代码
    target: 'es2020',
    cssCodeSplit: true,
    reportCompressedSize: true,
    // 产物目录由 CI / 部署脚本先行清理，构建过程不删除已有文件
    emptyOutDir: false,
    // 不产出 source map：浏览器端可借此还原原始 TS/Vue 源码，线上必须关闭
    sourcemap: false,
    // 产出构建清单供 scripts/harden-dist.mjs 精确清理历史 hash 产物（旧 JS 也能被下载）
    manifest: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/react/') || id.includes('/node_modules/react-dom/') || id.includes('/node_modules/react-router')) {
            return 'react-vendor'
          }
        },
      },
    },
  },
})
