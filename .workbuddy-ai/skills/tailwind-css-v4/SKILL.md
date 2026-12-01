---
name: tailwind-css-v4
description: "在使用 Tailwind CSS v4 的项目中配置或排查 CSS-first 主题、设计令牌、Vite/PostCSS 集成、@layer、@theme、@source、响应式和工具类生成，或从 v3 迁移时使用。单纯导入 shadcn/ui 组件或 React Bits 动效时，仅在涉及共享样式或编译配置时搭配使用。"
agent_created: true
---

# Tailwind CSS v4：CSS-first 集成与样式排查

## 工作流程

1. 查 `package.json`、锁文件、构建插件与实际 CSS 入口，确认是 v4 后再改。Vite 项目优先沿用现有 `@tailwindcss/vite`；已有 PostCSS 方案时核对 `@tailwindcss/postcss`，不同时重复编译同一入口。不要把 `tailwindcss init -p`、`@tailwind base/components/utilities` 或靠 JS `content` 数组扫描的 v3 流程当成 v4 的默认方案。处理迁移先查浏览器支持、旧插件、前缀、断点和基线视觉。
2. 保留原 CSS 层的显式顺序与样式作用域。全新项目可用 `@import "tailwindcss";`；已有 reset / Preflight 决策时保留现有导入方式，不盲目全量导入。排查冲突时在浏览器检查 CSS 是否生成、层级及样式来源；普通未分层样式优先于普通分层样式，不能只比较选择器权重。先修层级和命名，再考虑覆盖，不默认加 `!important`。
3. 让现有设计令牌成为单一来源。用顶层 `@theme` 声明需要生成 utility 的令牌；引用另一个在页面或主题作用域变化的 CSS 变量时，用 `@theme inline` 映射不同名的语义令牌，例如 `--color-paper: var(--paper);`。普通运行时变量和覆盖值仍放 `:root` / 主题或页面选择器。不新建同名令牌，也不要写自引用变量。未用于 utility 的变量通常保留普通 CSS。
4. 保持工具类字符串可被静态扫描：为每个变体写完整类名（如 `const tones = { calm: 'bg-paper text-ink', hot: 'bg-accent text-white' }`），不拼接 `bg-${tone}`。确有运行时数值时传 CSS 变量，用可扫描的静态类消费。用 `@source` 精准补登记源码（路径相对该样式表），只在确有必要时用 `@source inline()`；检查 `@source not inline()` 是否故意禁用了冲突类。不要靠大范围 safelist 隐藏错误。
5. 复用颜色、字级、间距、触控尺寸和动效令牌；不要用大段硬编码值替换响应式设计。验证桌面和窄屏、键盘焦点、减少动效和打印；运行生产构建，在实际目标元素检查计算样式而不只看开发服务器。

## Trip 专用（仅在当前仓库结构匹配时）

- `public/assets/design-system/tokens.css` 是设计令牌来源，`src/styles/tailwind.css` 将令牌映射到 utility。保留 `@layer theme, ds, base, components, utilities`、定制的 DS base、现有扫描规则与 `@source not inline("container ring")`；不要恢复 Tailwind 的裸 `container` / `ring` 或重复导入 Preflight。
- `.home-page` 与 `.trip-page` 分开；首页字号与间距沿用响应式令牌，勿新增全局大字号覆盖；卡片图片不因 hover 放大。需要兼容旧 WebView 时验证页面现有原生/JS 连续曲率分支，不把 Tailwind 的现代浏览器支持等同于项目全部旧设备都受支持。
- 先跑 `npm run lint`、`npm run typecheck`、`npm run build`；按影响范围加 `/ui-kit`、首页及详情的现有浏览器回归，并检查 375px、390px、桌面和打印样式。

## 官方参考

- [Vite 集成](https://tailwindcss.com/docs/installation/using-vite) · [主题变量](https://tailwindcss.com/docs/theme) · [源码检测](https://tailwindcss.com/docs/detecting-classes-in-source-files) · [升级指南](https://tailwindcss.com/docs/upgrade-guide)

## 触发示例

- “Tailwind v4 构建后某个 utility 丢了，查扫描路径和层级。”
- “把现有设计令牌映射成 Tailwind 类，不改全站 reset。”
