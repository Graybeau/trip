# Repository Guidelines

## Project Structure & Module Organization

React 19 + TypeScript + Vite + Tailwind CSS v4 旅行站（PC 优先、全自适应），入口路由：`/`（线路入口）、`/trip/:slug`（历史长链接兼容）与 `/:shortCode`（短码详情页，如 `/cd1`）。

```
src/
├── main.tsx             # 入口：按需初始化语言、挂载 App、启用连续曲率兜底
├── App.tsx              # BrowserRouter + ErrorBoundary + AppRoutes
├── router/index.tsx     # 路由表、短码白名单、懒加载 TripView、meta / canonical 与滚动控制
├── views/               # HomeView.tsx / TripView.tsx（页面级骨架）
├── components/          # ErrorBoundary、BrandMark、LocaleSwitcher、SiteFooter、ui/*（shadcn/ui）、reactbits/*（轻量动效）、home/*、trip/*
├── hooks/               # revealRef、imgSkeletonRef、useAnimatedDialog
├── lib/                 # store.ts：基于 useSyncExternalStore 的轻量外部状态容器；utils.ts：cn() 样式合并
├── data/                # home.ts / trips.ts / scenery.ts / routes/*.json：所有文案与行程数据
├── composables/         # useScroll、useScrollSpy、usePromotion、usePoster、useRouteCarousel 等业务 Hooks
├── i18n/                # index.ts（三语 UI 词典懒加载）/ content.ts（overlay 深合并）
└── styles/              # tailwind.css（@theme 令牌映射与图层顺序）/ home.css（.home-page）/ trip.css（.trip-page，按需拆包）
public/                  # 静态资源：assets/img 首屏图、assets/design-system、design-system.html、favicon.svg
scripts/                 # 构建与校验：build-scenes、inline-entry-css、harden-dist、verify-*、test-unit
```

**内容改动只动 `src/data/*.ts` 与 `src/data/routes/*.json`**，不要直接改组件里的文案。样式统一基于 Tailwind CSS v4（`src/styles/tailwind.css` 声明 `@layer theme, ds, base, components, utilities` 并在 `@theme inline` 映射 `tokens.css` 令牌）；页面私有样式保留 `.home-page` / `.trip-page` 作用域，避免互相污染。

设计令牌仍以 `public/assets/design-system/tokens.css` 为唯一事实来源，`design-system.html` 是可查阅的规范站；`spec.css` 只给规范站用。

## Build, Test, and Development Commands

```bash
npm install          # 首次
npm run dev          # 本地开发（默认 5173）
npm run lint         # ESLint（含 react-hooks 规则）
npm run typecheck    # tsc -b 类型检查
npm run build        # scenes → tsc -b → vite build → 内联入口 CSS → dist 加固
npm run preview      # 预览 dist 产物
npm run test:unit    # 纯逻辑单元测试（node --test）
npm run test:routes  # 路线数据 / SSR 渲染 / 特价团期校验
npm run test:i18n    # 三语词典与 overlay 结构/渲染校验
npm run test:home    # 无头 Chrome 首页回归（需先启动 dev 服务）
npm run test:route-browser # 无头 Chrome 详情页回归（需先启动 dev 服务）
```

`npm run build` 里的 `emptyOutDir` 为 false，CI 部署前请先 `rm -rf dist`，避免旧 hash 文件堆积。

## Coding Style & Naming Conventions

- 组件文件名 PascalCase（`HeroSection.tsx`），其余文件 camelCase 或 kebab-case；组件内类名沿用原有 BEM-like 命名。
- 缩进 2 空格，导出组件使用具名导出（需要 `React.lazy` 的视图附默认导出）。
- 数据统一放 `src/data/`，用 `.map()` 渲染，不要在模板里重复写死同一份内容。
- 共享状态走 `src/lib/store.ts`（`useSyncExternalStore`），路由数据注入走 `TripDataContext`，滚动监听走 `composables/useScroll.ts`。
- 遵循 `eslint-plugin-react-hooks` 规则：不在 render 期间读写 ref、不在 `useEffect` 内同步 `setState` 派生状态。
- 保留可见 focus ring、`prefers-reduced-motion`、44px 触控尺寸；SVG 必须带 `role="img"` / `aria-hidden` 与完整 `aria-label`。

## Testing Guidelines

提交前过一遍自动化与手动检查：

1. `npm run lint && npm run typecheck && npm run build` 通过；
2. `npm run test:unit && npm run test:routes && npm run test:i18n` 通过；
3. 启动 `npm run dev` 后运行 `npm run test:home && npm run test:route-browser` 通过；
4. 375px / 390px / 桌面三档宽度与 `prefers-reduced-motion`、`打印 / 存为 PDF` 预览正常。

## Commit & Pull Request Guidelines

短祈使句标题，例如 `Migrate itinerary to React components`。PR 需说明影响页面、附改动前后截图，并列出已验证的检查项。

## Security & Configuration Tips

保持纯静态部署，不加服务端依赖、不写死密钥。外链资源尽量本地化；`src/data/` 中的 FAQ 文案通过 `dangerouslySetInnerHTML` 渲染，只允许项目内静态内容进入该字段。
