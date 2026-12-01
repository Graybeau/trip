---
name: shadcn-ui
description: "在 React 项目中复用、接入或审查 shadcn/ui 组件源码及其 Radix 或 Base UI 原语时使用。适用于 Dialog、Popover、Sheet、Select、Accordion、Command、Tabs、表单控件，以及组件换肤、registry 或组件可访问性问题；不负责纯装饰动画或 Tailwind 编译问题。"
agent_created: true
---

# shadcn/ui：交互组件的复用、接入与换肤

## 工作流程

1. 先读依赖与锁文件、`components.json`（若存在）、CSS 入口、路径别名和现有 `ui` 组件。确认应用框架、React/TypeScript 版本、Tailwind 主版本、已有底层原语（Radix / Base UI / 原生）、文案国际化和测试护栏。复用现有组件；仅在确有新需求或可访问性缺口时新增或替换，不因换库重写成熟模块。
2. 核对 [官方组件文档](https://ui.shadcn.com/docs/components) 和 [components.json](https://ui.shadcn.com/docs/components-json)。shadcn/ui 是由项目维护的组件源码，不是一次性安装整套运行时。选择与仓库一致的源码变体，检查 registry 依赖、安装目标、许可证和全局 CSS 改动。已有设计系统优先手工接入或审阅新增文件；未经确认不运行 `init` 覆盖入口，也不批量 `add` 或 `--overwrite`。只增加缺少的依赖，更新同一包管理器的锁文件。
3. 保留可访问的行为契约。弹窗/抽屉验证可访问名称、初始焦点、模态 Tab 循环、Escape、关闭后焦点回归；菜单、选择器、Accordion/Tabs 按其角色检查所需的方向键、选择和展开状态。表单关联标签、说明与错误，保留原生提交及禁用语义；本地校验或演示不算接通报名/保存。使用 `asChild` 时只传一个可组合子元素，并保证 props/ref 传递，不嵌套按钮。使用 Portal 时实测主题变量、堆叠、视口碰撞和滚动锁；原生 `<dialog>` 的顶层与 `body` Portal 不可只靠改 `z-index` 兼容，必要时选择容器或保留同类交互。
4. 把语义配色、间距、边框、圆角、浮层与焦点映射到项目令牌，复用已有 `cn` / cva 和图标约定；不要再复制一套默认 SaaS 主题或额外 reset。检查各变体、禁用、错误及高对比/焦点状态；触控目标遵循项目尺寸要求。
5. 运行 lint、类型和构建，加交互回归：至少覆盖真实键盘操作、焦点恢复及移动端溢出。若只做基座，说明哪些只是演示，哪些真正接到了业务页面。

## Trip 专用（仅在当前仓库结构匹配时）

- 原语放 `src/components/ui/`，复用 `src/lib/utils.ts` 的 `cn()`。按用途使用 `--paper`、`--accent`、`--color-night`、`--color-champagne` 及 `--field-*`、`--scrim`、`--z-overlay`；焦点沿用项目 outline / `shadow-(--ring-focus)`，勿以裸 `ring` 覆盖。可点击控件保留 44px 触控目标；紧凑控件可通过标签扩展点击范围。
- 保留首页搜索、FAQ、走法菜单与 `useAnimatedDialog` 的既有交互；不要把原生 `<dialog>` 原地替换成 Radix Dialog。先查 `/ui-kit` 与 `npm run test:ui-kit`，共享交互改动再跑首页和详情回归。

## 触发示例

- “做报名抽屉和团期下拉，沿用项目暖纸色和焦点样式。”
- “Popover 在弹窗里打不开，按键盘、焦点和 Portal 路径排查。”
