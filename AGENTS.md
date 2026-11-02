# Repository Guidelines

## Project Structure & Module Organization

Vue 3 + Vite 旅行站（PC 优先、全自适应），两个页面：`/`（线路入口）与 `/trip/cangdong-12d`（行程详情）。

```
src/
├── main.ts              # 入口：挂载 app、注册 v-reveal、引入全局样式
├── App.vue              # 只有 <RouterView />
├── router/index.ts      # 路由 + 每页 title / description / theme-color
├── views/               # HomeView.vue / TripView.vue（页面级骨架）
├── components/          # SiteHeader、SiteFooter、home/*、trip/*
├── data/                # trip.ts / home.ts：所有文案与行程数据
├── composables/         # useScroll：全局 rAF 合并的滚动订阅
├── directives/          # reveal：IntersectionObserver 淡入指令
└── styles/              # home.css（.home-page 作用域）/ trip.css（.trip-page 作用域）
public/                  # 静态资源：assets/img 首屏图、assets/design-system、design-system.html、favicon.svg
scripts/                 # 构建后处理：inline-entry-css.mjs
```

**内容改动只动 `src/data/*.ts`**，不要直接改组件里的文案。页面样式按页面作用域隔离（`.home-page` / `.trip-page`），避免两个页面互相污染。

设计令牌仍以 `public/assets/design-system/tokens.css` 为唯一事实来源，`design-system.html` 是可查阅的规范站；`spec.css` 只给规范站用。

## Build, Test, and Development Commands

```bash
npm install          # 首次
npm run dev          # 本地开发（默认 5173）
npm run build        # vue-tsc 类型检查 → vite build → 内联入口 CSS
npm run preview      # 预览 dist 产物
npm run typecheck    # 只跑类型检查
```

`npm run build` 里的 `emptyOutDir` 为 false，CI 部署前请先 `rm -rf dist`，避免旧 hash 文件堆积。

## Coding Style & Naming Conventions

- 组件文件名 PascalCase（`HeroSection.vue`），其余文件 kebab-case；组件内类名沿用原有 BEM-like 命名。
- 缩进 2 空格，`<script setup lang="ts">` 放最前，`<template>` 其次。
- 数据统一放 `src/data/`，用 `v-for` 渲染，不要在模板里重复写死同一份内容。
- 交互状态用 `ref` + 组合式函数，滚动类逻辑走 `composables/useScroll.ts`，不要在组件里各自绑 `scroll`。
- 保留可见 focus ring、`prefers-reduced-motion`、44px 触控尺寸；SVG 必须带 `role="img"` 与完整 `aria-label`。

## Testing Guidelines

没有自动化测试。提交前手动过一遍：

1. `npm run build` 通过（含类型检查）；
2. 375px / 390px / 桌面三档宽度下两个页面无横向滚动、无遮挡；
3. 首页 → 详情页 → 返回，路由切换后滚动位置归零、标题正确；
4. 详情页导航栏在滚动 420px 后出现、进度条随滚动增长、回到顶部按钮可用；
5. 键盘 Tab 走查一遍，`prefers-reduced-motion` 下动画关闭；
6. 详情页「打印 / 存为 PDF」预览正常。

## Commit & Pull Request Guidelines

短祈使句标题，例如 `Migrate itinerary to data-driven components`。PR 需说明影响页面、附改动前后截图，并列出已手动验证的检查项。

## Security & Configuration Tips

保持纯静态部署，不加服务端依赖、不写死密钥。外链资源尽量本地化；`src/data/` 中的 FAQ 文案通过 `v-html` 渲染，只允许项目内静态内容进入该字段。
