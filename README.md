# Trip

藏东川藏中线旅行站，PC 优先、全自适应的 Vue 3 + Vite + TypeScript 单页应用。两个路由：线路入口 `/`，行程详情 `/trip/cangdong-12d`。

## 技术栈

- Vue 3.5（`<script setup>` + TypeScript）
- Vue Router 4（history 模式，路由级代码分割）
- Vite 8（`target: es2020`，详情页 CSS/JS 按需加载）

## 开发

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # 类型检查 → 构建 → 内联入口 CSS
npm run preview   # 预览 dist
```

> `vite.config.ts` 里 `emptyOutDir: false`，部署前请先 `rm -rf dist` 再构建，避免旧 hash 文件残留。

## 目录

```
src/
├── router/index.ts      # 路由表 + 每页 title/description/theme-color
├── views/               # HomeView / TripView
├── components/
│   ├── SiteHeader.vue  SiteFooter.vue
│   ├── home/            # Hero / TripCard / FieldNotes
│   └── trip/            # Nav / Hero / Stats / RouteMap / ElevationChart / DaySection …
├── data/
│   ├── trip.ts          # 12 天行程、费用、用车、FAQ、提示（改文案只动这里）
│   └── home.ts          # 首页文案与路线节点
├── composables/useScroll.ts   # 全局唯一的 rAF 滚动订阅
├── directives/reveal.ts       # v-reveal 滚动淡入
└── styles/                    # home.css / trip.css（各自作用域）
public/
├── assets/img/          # 首屏图 AVIF/WebP 各 4 档 + JPEG 兜底
├── assets/design-system/# tokens / base / components / spec
├── design-system.html   # 规范站（/design-system.html）
└── trip/藏东川藏中线穿越12日.html  # 旧链接 → /trip/cangdong-12d 的重定向页
```

## 数据驱动

每条路线一份独立 JSON，**文件名就是路线 slug**：

```
src/data/routes/cangdong-12d.json   # 藏东秘境 · 川藏中线（12 天）
src/data/types.ts                   # 路线数据结构（TripDetail / DayPlan / ...）
src/data/trips.ts                   # slug → JSON 的加载、校验与摘要一致性检查
```

新增一条路线只需三步：

1. 在 `src/data/routes/` 放一份同结构的 `<slug>.json`；
2. 在 `home.ts` 的 `routeCards` 增加轻量摘要（首页不加载完整 JSON）；
3. 在 `trips.ts` 的 `tripLoaders` 注册 `slug → import('./routes/<slug>.json')`。

路线数据随详情路由分包，只有打开该路线才会下载对应 JSON。

## 性能

构建后实测（Slow 4G 1.6Mbps / 150ms RTT、4× CPU、390×844@3x）：

| | FCP | LCP | CLS | 首屏传输 |
| --- | --- | --- | --- | --- |
| 首页 | 872 ms | 872 ms | 0 | 98 KB |
| 详情页（直达） | 1108 ms | 1108 ms | 0 | 60 KB |

已做的处理：

- 入口 CSS 由 `scripts/inline-entry-css.mjs` 内联进 HTML，少一个渲染阻塞请求；
- 详情页 CSS(5KB gz) / JS(12KB gz) 走路由级分割，首页不下载；
- 首屏图本地 AVIF/WebP 多档 + `srcset` + `preload`（只在首页注入）；
- 滚动监听全局只绑一次，rAF 合并；进度条用 `transform: scaleX()` 不触发布局；
- `v-reveal` 共用单个 IntersectionObserver，元素露出即取消监听。

**代价**：相比改造前的静态页（FCP 308ms），SPA 需要先下载并执行 Vue 运行时（约 39KB gzip）才能出首屏。若首屏时间要求更严，可加构建期预渲染（`vite-ssg` 或 `@vue/server-renderer` 手写 prerender），把首屏 HTML 提前生成、客户端只做 hydration。

## 部署

线上域名：<https://trip.aboutmeking.cn>

站点源按 Vite mode 读环境文件里的 `VITE_SITE_ORIGIN`（不带结尾斜杠）：

| mode | 命令 | 环境文件 | `VITE_SITE_ORIGIN` | 分享链接 / 二维码 / 海报 |
| --- | --- | --- | --- | --- |
| development | `npm run dev` | `.env.development` | 空 | 当前 `window.location.origin`；localhost 下提示手机扫不开，用局域网 IP 访问可在手机测 |
| staging | `npm run build:staging`（`vite build --mode staging`） | `.env.staging` | 占位，预发域名确定后填 | 填了用预发域名；留空回退部署后的当前 origin |
| production | `npm run build` | `.env.production` | `https://trip.aboutmeking.cn` | 固定线上域名（本机 `npm run preview` 也指向线上） |

- 详情页「复制链接」、二维码、分享海报统一由 `src/composables/shareUrl.ts` 生成 `VITE_SITE_ORIGIN + pathname`（不带 hash / query）。
- 配置了 `VITE_SITE_ORIGIN` 的构建会在 `index.html` 注入 `canonical` / `og:url` / `og:image` 绝对地址；路由切换后 canonical / og:url 跟着更新。
- 本机临时覆盖写在 `.env.<mode>.local`（已被 git 忽略），或构建时 `VITE_SITE_ORIGIN=https://… npm run build`。不要把生产域名写进开发默认。

```bash
rm -rf dist && npm run build
scp -r ./dist/. root@你的服务器IP:/opt/nginx-static/site/
```

Nginx（history 路由必须配 `try_files`，否则刷新 `/trip/cangdong-12d` 会 404）：

```nginx
root /opt/nginx-static/site;

location / {
    try_files $uri $uri/ /index.html;
}

gzip on;
gzip_comp_level 6;
gzip_min_length 1k;
gzip_types text/html text/css application/javascript image/svg+xml;

location /assets/ {
    expires 30d;
    add_header Cache-Control "public, max-age=2592000, immutable";
}
```

`index.html` 不要加长缓存（每次发版 hash 会变）。旧的 `/trip/藏东川藏中线穿越12日.html` 会命中 `public/trip/` 里的重定向页并跳到新地址。

## 设计规范

- `public/design-system.html`：设计规范站，浏览器直接打开查阅令牌与组件
- `DESIGN.md`：规范文档（令牌表、组件用法、无障碍标准、迁移对照）
- `public/assets/design-system/tokens.css`：设计令牌（唯一事实来源）
- `public/assets/design-system/base.css` / `components.css`：重置与组件库
- `public/assets/design-system/spec.css`：仅规范站外壳，业务页面勿引用

业务页目前仍使用各自的页面级样式（`src/styles/home.css`、`src/styles/trip.css`），尚未迁到 design-system 三层；迁移时按 `tokens → base → components → 页面层` 的顺序在 `src/main.ts` 引入即可。
