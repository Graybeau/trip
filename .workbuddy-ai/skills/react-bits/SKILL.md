---
name: react-bits
description: "在 React 项目中按需选择、接入、改造或审查 React Bits 视觉动效时使用。适用场景包括首屏文字渐现、数字过渡、卡片聚光、轻量入场等；不用于接管弹窗、表单等业务交互，也不为普通 CSS 修改强行引入动效库。"
agent_created: true
---

# React Bits：按需接入视觉动效

## 工作流程

1. 确定落点、触发条件和静态终态。先检查项目已有同类组件；能用 CSS 过渡、关键帧或现有轻量组件解决时，优先复用，不为同一种效果叠加两套实现。品牌站通常只在一两个明确位置加动效，不抢图片、正文和按钮的注意力。
2. 先读 [官方安装说明](https://reactbits.dev/get-started/installation) 与目标组件的 Code 页。优先核对 TypeScript + Tailwind（`TS-TW`）或 TypeScript + CSS（`TS-CSS`）版本，审查导入、外部资源、许可和传递依赖。只复制实际需要的源码；若使用 registry，先核对组件条目和将修改的文件。区分上游组件与项目自写的同类实现，不把项目中的组件名当成官方 registry 名称。
3. 默认不为首屏引入 GSAP、Motion、OGL、Three.js 或 Matter.js；确有需求时说明体积、兼容性和降级代价。用 `opacity` / `transform` 优先；控件和容器保持原有尺寸。指针跟随优先更新 CSS 变量，必要时用 `requestAnimationFrame` 限频，清理帧、事件和 observer；避免每次移动都触发整棵组件树更新。
4. 让语义、最终内容和交互先可用，再叠加动效。按字符分割时保留可换行和完整可访问文本；隐藏仅用于动效的副本，避免读屏逐字或重复播报。数字滚动仅作展示，不改业务金额，也不逐帧更新 live region。没有 JS、媒体能力或 observer 时仍能看到内容。
5. 为 `prefers-reduced-motion: reduce` 和打印提供静态终态（数字在打印时显示最终值）；JS 动效也响应减少动态偏好的变更。指针效果只在支持 hover 的精确指针上启用，触控、键盘不依赖 hover。查看动画前、中、后，以及快速切换和卸载，不出现文字隐没、尺寸跳动、横向溢出或点击目标漂移。
6. 运行项目现有 lint、类型、构建与相关页面回归；若新增依赖，核对生产入口是否被拖入新 chunk。对外说明是官方源码、基于源码适配，还是项目自写同类组件。

## Trip 专用（仅在当前仓库结构匹配时）

- 从 `src/components/reactbits/` 复用 `FadeContent`、`TextReveal`、`NumberTicker`、`SpotlightCard` 等本地实现；先读当前实现，不假设每项都已有全部降级保护。新增代码沿用 `src/styles/tailwind.css` 的动效层，或者使用页面独立样式。用 `/ui-kit` 验收，不为展示组件改首页首屏结构或恢复已移除的标题。
- 维持默认不自动播放；禁止用于卡片图片的 hover / focus 放大。玻璃光晕只是非遮挡装饰，不改短码、布局、价格等业务数据。启动项目后按影响范围运行 `npm run test:ui-kit`、`npm run test:home`、`npm run test:route-browser`。

## 触发示例

- “给活动标题加一次轻淡入，减少动效模式下直接显示。”
- “把这个 React Bits 聚光卡片改成 TS + Tailwind，别动图片大小。”
