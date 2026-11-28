# Trip · 设计规范系统 v1.1

> 面向桌面浏览器、全自适应的旅行线路站点。视觉语言来自三件事：**宣纸的底色、路书的排版、高原土墙的赭红**。
> 本规范把这套语言拆成可复用的令牌与组件，让新页面不需要重新「找感觉」。
>
> **v1.1 更新**（2026-11-20）：新增图标系统、表单 / 浮层 / 反馈 / 状态等扩展组件（Layer 2b）、
> 全量深色模式令牌、文案语气 / 动效原则 / 设计治理三章；规范站支持令牌与图标一键复制、组件搜索、
> 响应式预览、模态 / Toast 交互演示。原有令牌值与既有组件类保持不变，已上线页面不受影响。

---

## 1. 文件结构

```
Trip/
├── index.html                      # Vite 入口（app 挂载点 + 首屏底色 + 三层设计系统 CSS <link>）
├── src/
│   ├── styles/
│   │   ├── brandmark.css           # BrandMark 共享样式（全局类 .brandmark）
│   │   ├── home.css                # 首页页面层，作用域 .home-page（已接 tokens）
│   │   └── trip.css                # 详情页页面层，作用域 .trip-page（已接 tokens）
│   ├── components/                 # BrandMark / SiteFooter / home/* / trip/*
│   └── data/                       # trip.ts · home.ts：文案与行程数据
├── public/
│   ├── design-system.html          # 规范站：可视化查阅（浏览器直接打开）
│   ├── assets/img/                 # 首屏 hero-namcha-{720…1920}.webp + 路线 / 行程实景图
│   └── assets/design-system/
│       ├── tokens.css              # Layer 0 · 设计令牌（唯一事实来源）
│       ├── base.css                # Layer 1 · 重置 / 排版基线 / 无障碍
│       ├── components.css          # Layer 2a · 核心组件库（v1.0）
│       ├── components-ext.css      # Layer 2b · 扩展组件（v1.1：表单/浮层/反馈/状态/徽标）
│       ├── icons.css               # 图标驱动样式（v1.1）
│       ├── icons.svg               # 图标 sprite 库（v1.1，50 枚线性图标）
│       └── spec.css                # 仅规范站外壳，业务页面勿引用
└── DESIGN.md                       # 本文档：开发者交接说明
```

**引入顺序不可颠倒：**

```html
<!-- index.html：令牌 → 基础 → 核心组件 → 扩展组件 → 图标；构建后内联，首屏零额外请求 -->
<link rel="stylesheet" href="/assets/design-system/tokens.css">
<link rel="stylesheet" href="/assets/design-system/base.css">
<link rel="stylesheet" href="/assets/design-system/components.css">
<link rel="stylesheet" href="/assets/design-system/components-ext.css">
<link rel="stylesheet" href="/assets/design-system/icons.css">
```

```ts
// src/main.ts
import './styles/brandmark.css'     // 共享品牌标识
import './styles/home.css'          // 页面层：只写布局，值全部取自令牌
// trip.css 由 TripView 按需引入
```

> **落地现状（v1.1）**：`index.html` 已全量引入三层 + 扩展层 + 图标层；`home.css` / `trip.css` 的颜色、字体、
> 间距、圆角、阴影、动效均读 `tokens.css`。两页沿用各自的重置与布局写法（未强制改写为 base.css），
> 但**新增页面应直接使用 base.css 的 `.container` / `.grid` / `.scroll-x` 等原语与 components(-ext) 组件**。
>
> **页面级变量（有意保留）**
>
> | 变量 | 作用域 | 原因 |
> |------|--------|------|
> | `--nav-h` 56px | `.home-page` / `.trip-page` | 令牌在 ≤640 收到 52px；页面断点与 `useScroll` 锚点偏移按 56 实测，断点改造前不动 |
> | `--gutter` 24px / `--content-max` 1200px | `.home-page` | 首页容器宽度，令牌 `--content-max` 用于正文宽 |
> | `--ease-cinematic` `cubic-bezier(.2,.65,.3,1)` | `.home-page` | 唯一例外：首屏路线舞台 / 轮播转场的电影式减速；交互类动效一律 `--ease-standard` |
> | `--bb-h` / `--anchor-gap` / `--day-strip-h` / `--cream` / `--content-max` | `.trip-page` | 详情页底栏、锚点、日程条布局尺寸 |
>
> 照片上的文字与渐变（`#fff`、`rgba(...)`、`#2b2a26`、`#4a4339`）属于"压图"色，不进令牌。
> 入口 CSS 由 `scripts/inline-entry-css.mjs` 在构建后内联进 HTML，少一个渲染阻塞请求；
> 详情页样式随路由按需加载，首页不下载。

---

## 2. 设计原则

| # | 原则 | 具体约束 |
|---|------|----------|
| 01 | **细线优于阴影** | 层级靠 1px 细线与底色深浅区分，不用投影堆叠；圆角只出现在「可点」元素上 |
| 02 | **衬线只给标题和数字** | 中文衬线承担路书气质，正文一律无衬线；两者不混用在同一段落内 |
| 03 | **一种强调色** | 赭红是全站唯一强调色；松绿只表达「川西 / 地理分界」这一种语义 |
| 04 | **桌面优先 + 全自适应 + 可打印** | 默认样式面向桌面；向下适配平板与手机；行程页必须能一键打印成 PDF |
| 05 | **令牌是唯一事实来源** | 页面与组件内禁止出现写死的十六进制色值、字号、间距 |

---

## 3. 颜色

### 3.1 纸感底色

| 令牌 | 值 | 用途 |
|------|-----|------|
| `--paper` | `#faf7f2` | 页面主底色 |
| `--paper-2` | `#f1e9dd` | 交替区块底色（Hero / 路线 / 提示） |
| `--paper-3` | `#efe6d8` | 三级底色、内嵌槽 |
| `--surface` | `#fffdf9` | 卡片与浮层 |
| `--surface-sunk` | `#f5efe4` | 下沉面、禁用态 |

绝不使用纯白 `#fff` 与纯黑 `#000`。

### 3.2 文字层级（对比度在 `--paper` 上实测）

| 令牌 | 值 | 对比度 | 用途 |
|------|-----|--------|------|
| `--ink` | `#1b1a17` | 16.3:1 AAA | 标题与正文 |
| `--ink-2` | `#46423b` | 9.3:1 AAA | 次级正文、说明 |
| `--ink-3` | `#6f675e` | 5.2:1 AA | 辅助文字最浅档 |
| `--ink-4` | `#8b8378` | 3.5:1 ✗ | **仅** ≥19px 粗体 / 图形 / 分隔线，禁止用于正文 |

### 3.3 品牌色

| 令牌 | 值 | 对比度 |
|------|-----|--------|
| `--accent` | `#ad412c` 高原赭红 | 5.5:1（白字 5.9:1） |
| `--accent-2` | `#c9603f` | 渐变尾 / hover |
| `--accent-deep` | `#8a3222` | 按下态 |
| `--accent-soft` | `#f5e4dc` | 强调标签底 |
| `--jade` | `#4c6a5b` 川西松绿 | 5.6:1 |

### 3.4 语义色（均通过 AA）

`--success` `#4c6a5b` · `--warning` `#96661a` · `--danger` `#a83227` · `--info` `#4a6075`

### 3.5 深色反转面（页脚）

`--dark-bg` `#1b1a17` · `--dark-1` `#f3ece1` (14.8:1) · `--dark-2` `#a8a094` (6.7:1)
`--dark-3` `#8b8378` (4.7:1) · `--dark-accent` `#e08363` (6.3:1)

### 3.6 深色模式

`tokens.css` 已内置 `[data-theme="dark"]` 令牌覆盖。规范站右上「深色预览」按钮可实时验证整套令牌的主题化能力。

---

## 4. 字体排印

**字族**

- `--font-serif`：Songti SC / Source Han Serif SC / Noto Serif SC → H1–H5、品牌字标、数字、引言
- `--font-sans`：-apple-system / PingFang SC / Microsoft YaHei → 正文、按钮、表格、导航
- `--font-mono`：SF Mono / JetBrains Mono → 代码、色值、等宽数字

**字阶**（1rem = 16px）

| 令牌 | 桌面 | ≤640px | 行高 |
|------|------|--------|------|
| `--fs-display` | clamp(38, 7.6vw, 68) | 31 → 44 | 1.2 |
| `--fs-h1` | 56 | 34 | 1.2 |
| `--fs-h2` | 34 | 26 | 1.35 |
| `--fs-h3` | 26 | 19 | 1.4 |
| `--fs-h4` | 20 | 18 | 1.4 |
| `--fs-body-l` | 17 | 17 | 1.75 |
| `--fs-body` | 16（下限） | 16 | 1.75 → 1.85 |
| `--fs-body-s` | 15 | 15 | 1.75 |
| `--fs-caption` | 13 | 13 | 1.75 |
| `--fs-micro` | 12 | 12 | — |

**字重**：中文实际只渲染 400 / 600。禁止 500（浏览器会伪粗）。
**字距**：eyebrow `.24em`、表头/元信息 `.1em`、英文小字 `.16em`、正文 0。

> 移动端正文**不得小于 16px**，否则 iOS Safari 聚焦输入框时会自动放大页面。

---

## 5. 间距与布局

**4pt 基准**：`--sp-1`=4 · `--sp-2`=8 · `--sp-3`=12 · `--sp-4`=16 · `--sp-5`=20 · `--sp-6`=24 · `--sp-7`=28 · `--sp-8`=32 · `--sp-10`=40 · `--sp-12`=48 · `--sp-14`=56 · `--sp-16`=64 · `--sp-18`=72 · `--sp-20`=80 · `--sp-24`=96

**容器**：`--container-wide` 1160（入口页）· `--container` 1080（内容页）· `--container-narrow` 720（长文）

**断点**（令牌暂保留；后续按桌面优先统一）

| 令牌 | 宽度 | 变化 |
|------|------|------|
| `--bp-xs` | 380px | 收紧留白（iPhone SE / 折叠屏外屏） |
| `--bp-sm` | 480px | 大屏手机修正 |
| `--bp-md` | 640px | **主断点**：单列→多列，正文行高放宽到 1.85 |
| `--bp-lg` | 900px | 区块留白 72→56，栅格间隙 24→20 |
| `--bp-xl` | 1160px | 桌面满宽 |

**栅格**：12 列，gap 24（≤640px 单列，gap 16）

> 所有 fixed 定位元素必须叠加 `env(safe-area-inset-bottom, 0px)`。

---

## 6. 形状、层级与动效

**圆角与连续曲率**：全站卡片与浮层统一遵循 **Apple 连续曲率**（G2 几何连续性，squircle）与同心圆角法则（Concentric Radius Hierarchy，外卡片 > 内卡片 > 缩略图）。原生支持浏览器走 CSS `corner-shape: squircle`（即 `superellipse(2)`）；Safari / iOS / 微信等通过 `useSquircleClip` 生成同轮廓 clip-path 兜底，图片与内容同步裁切（`.sq-clip-self`）。CSS `superellipse()` 的数字参数越大越方、会渲染成近直角，故全站统一用 `squircle` 关键字，不写数字参数。
- **PC 桌面端**：弹窗与浮层面板 32px（`--radius-glass-panel`）· 路线大卡 30px（`--radius-card`）· 内容卡片 24px（`--radius-glass-card`，含行程/费用/退改/FAQ/用车/空态）· A/B 路线切换卡 18px · 内嵌亮点与主题卡 16px · 缩略图与舞台 12px~16px · 数据统计格 10px。
- **H5 移动端**：浮层面板与底部抽屉 20px（`--radius-glass-panel-mobile`）· 内容卡片 20px · 路线切换卡 14px · 内嵌亮点卡 14px · 缩略图 10px，避免窄屏视觉笨重。
- **直角与小控件**：`none` 0 · `pill` 999px（按钮/Chip）· `full` 50%（圆形控件）。小控件刻意不走超椭圆，避免形变。

**深度**：优先 1px 细线（`--line` / `--line-soft`）表达层级；阴影只给真正浮起的元素（弹层 `--shadow-3`、卡片 hover `--shadow-2`）。首页主推路线卡常态 `--line-soft` + `--shadow-1`，hover 换 `--line` + `--shadow-2`；风景笔记无底无框，只有图片圆角；hover 不做位移，只换细线 / 阴影 / 透明度，图片最多 `scale(1.02)`。

**阴影**（极少用）：`--shadow-1` 极轻浮起 · `--shadow-2` 回到顶部/卡片 hover · `--shadow-3` 弹层 · `--ring-focus` 输入框

**层级**：`--z-raise` 10 · `--z-float` 50 · `--z-nav` 60 · `--z-overlay` 90 · `--z-skiplink` 100

**动效**：`--dur-fast` 150ms（颜色）· `--dur-base` 200ms（按钮 hover）· `--dur-mid` 250ms（卡片浮起）· `--dur-slow` 300ms（吸顶导航，首页为淡入 + 毛玻璃，不再整条下滑）· `--dur-reveal` 750ms（入场；首页 `v-reveal` 只做淡入 + 8px 轻抬）；曲线统一 `cubic-bezier(.4,0,.2,1)`

> 基础层已全局声明 `prefers-reduced-motion` 降级，新增动效不要再写自己的降级分支。

---

## 7. 组件清单

| 组件 | 类名 | 说明 |
|------|------|------|
| 品牌标识 | `<BrandMark>`（`.brandmark`） | 线框地球 + `TRIP` 字标（15px / .24em），可带路线名；首页头部与详情页导航共用，不再使用「T」圆形徽标 |
| 区块小标签 | `.eyebrow` | 全大写 + .24em 字距，永远在 h2 之前 |
| 区块标题组 | `.section-head` | eyebrow + h2（可带 `.thin`）+ `.lede` |
| 入口区 | `.hero` / `.hero__sub` | 纸纹渐变 + 赭红左边线导语 |
| 按钮 | `.btn--primary / outline / neutral / ghost` | 4 变体 × 3 尺寸，触控 ≥44px |
| 标签 | `.chip` / `.chip--hi / jade / solid` | 行程关键词 |
| 价格胶囊 | `.price-chip` | 详情页顶栏 |
| 住宿标签 | `.stay-badge` | 松绿底，仅用于住宿信息 |
| 卡片 | `.card` / `.card--interactive` | 细线 + 暖白底 |
| 特性格 | `.feature-grid` / `.feature` | 1px 间隙模拟分隔线 |
| 规格卡 | `.spec-grid` / `.spec-card` | 车型等参数对比 |
| 数据格 | `.stat-group` / `.stat` | 5 列，≤900px 转 2 列 |
| 键值元信息 | `.meta-list` / `.meta-item` | Hero 底部四宫格 |
| 时间轴 | `.timeline` / `.tl-item` / `.tl-dot` | 圆形日期节点 + 赭红虚线竖轴 |
| 表格 | `.table-wrap` / `.data-table` | 必须包在 `.scroll-x` 内 |
| 折叠问答 | `.faq` / `.faq__item` / `.faq__q` / `.faq__a` | 原生 details，无 JS 依赖 |
| 行内提示 | `.note` / `.note--accent` | 左侧细线 |
| 提示框 | `.callout` / `--warning / danger / info` | 带底色 |
| 引言 | `.pull` | 衬线 + 上边线 |
| 清单 | `.check-list` / `.check-item` | 费用包含项 |
| 滚动提示 | `.hint` | ≤900px 才显示 |
| 吸顶导航 | `.nav` / `.is-on` / `.nav__progress` | 滚动 >420px 滑入 |
| 回到顶部 | `.backtop` / `.is-on` | 滚动 >800px 出现 |
| 页脚 | `.site-footer.on-dark` | 深色反转面 |
| 图表 | `.chart` + `.chart-*` | SVG 内部禁止写死颜色 |
| 图例 | `.legend` | 图表下方文字说明 |
| 入场动效 | `.reveal` / `.is-in` | JS 加类 |

### 7.1 v1.1 新增组件（`components-ext.css`）

| 组件族 | 类名 | 说明 |
|--------|------|------|
| 图标 | `.icon` / `.icon--{xs,sm,md,lg,xl,2xl}` / `.icon-btn` | 24 视窗线性图标，currentColor；sprite 见 `icons.svg` |
| 表单字段 | `.field` / `__label` / `__hint` / `__error` / `.is-error` | 标签→控件→提示固定结构 |
| 输入控件 | `.input` / `.select` / `.textarea` / `.input-wrap` | 44px 高，聚焦用 `--ring-focus` |
| 复选 / 单选 / 开关 | `.check` / `.radio` / `.switch` | 隐藏原生控件，保留 focus 环与 44px 触控 |
| 分段控件 | `.segmented` / `.segmented__item` | `aria-pressed` 驱动选中态 |
| 选项卡 | `.tabs` / `.tabs__item` | `aria-selected` 驱动，底部 2px 指示线 |
| 模态框 | `.overlay` / `.overlay__scrim` / `.modal` | 锁滚动、焦点移入、Esc 关闭、焦点归还 |
| 抽屉 | `.drawer` | 右侧滑入，同模态的可访问性约束 |
| Toast | `.toast-region` / `.toast` / `--error/warning/info` | `aria-live=polite`，2.4s 自动消失 |
| Tooltip | `.tooltip[data-tip]` | 纯 CSS，hover / focus 显示 |
| 加载 / 骨架 | `.spinner` / `.loading-block` / `.skeleton` | `--sm/--lg`、`--text/title/avatar` |
| 空状态 / 进度 | `.empty-state` / `.progress` / `.progress__bar` | 图标 + 标题 + 说明 + 行动 |
| 徽标 / 头像 | `.badge` / `.avatar` / `.breadcrumb` | `--jade/muted`、`--sm/lg` |

---

## 8. 数据图形规范

| 类 | 作用 | 规格 |
|----|------|------|
| `.chart-track` | 主线描边 | 2px · round · `--accent` |
| `.chart-track-glow` | 主线外发光 | 9px · opacity .10 |
| `.chart-track--jade` | 川西段主线 | `--jade` |
| `.chart-node` | 途经节点 | 纸底填充 + 2px 描边，r=5 |
| `.chart-node--fill` | 关键节点 | 实心，r=5.5 |
| `.chart-label` | 地名 | 13.5px（`--lead` 14.5px） |
| `.chart-sublabel` | 副标 | 10.5px · `--ink-4` |
| `.chart-daytag` | 天编号 | 9.5px · letter-spacing 1 |
| `.chart-region` | 区域标题 | 11px · letter-spacing 4 |

**必填**：每张图表 SVG 必须有 `role="img"` 与完整 `aria-label`（如「拉萨至成都 12 天路线示意」），下方保留文字版 `.legend`。

---

## 9. 无障碍（目标 WCAG 2.1 AA）

- **对比度**：正文 ≥4.5:1，大字 ≥3:1（`--ink-4` 是唯一例外，仅限装饰）
- **颜色不是唯一线索**（1.4.1）：正文链接保留下划线，状态用图标 + 文字双重表达
- **键盘可达**（2.1.1）：全站统一 `:focus-visible` 焦点环，禁止 `outline:none`
- **跳转链接**（2.4.1）：每页首行 `<a class="skip-link" href="#main-content">`，`<main id="main-content" tabindex="-1">`
- **触控目标**（2.5.5）：≥44×44，导航项与品牌区均满足
- **语义**（3.1.1）：`<html lang="zh-CN">`，区块用 `aria-labelledby` 关联标题
- **动效**（2.3.3）：全局 `prefers-reduced-motion` 降级
- **高对比**：`@media (forced-colors: active)` 补回边框
- **文本缩放**：字号用 rem，无高度写死，200% 缩放不破版

---

## 10. 打印策略

行程页需能一键打印为 A4 PDF，基础层已统一处理：

- `@page { size: A4; margin: 13mm 12mm 14mm; }`
- 交互元素（`.nav` / `.backtop` / `.hint` / `.no-print` / `.skip-link`）不打印
- 横向滚动容器 `.scroll-x` 强制 `overflow: visible`，否则 SVG 与表格被裁切
- 卡片类 `break-inside: avoid`；标题 `break-after: avoid`
- 打印宽度约 700px 会命中 900px 断点，需在打印态强制恢复桌面栅格（见现有详情页 `@media print` 内的覆盖）

---

## 11. 迁移对照（现有代码 → 规范）

### 11.1 色值冲突收敛

| 语义 | 旧值（冲突） | 统一为 | 影响 |
|------|-------------|--------|------|
| 交替区块底 | `#f1e9dd` / `#f3ece1` | `--paper-2` `#f1e9dd` | home.css、详情页 |
| 次级正文 | `#504a42` / `#46423b` | `--ink-2` `#46423b` | home.css、详情页 |
| 分隔线 | `#ded3c3` / `#e3d9ca` | `--line` `#ded3c3` | home.css、详情页 |
| 辅助文字 | `#6f675e` / `#8b8378` | `--ink-3`（正文）/ `--ink-4`（装饰） | 两页均有 |
| 卡片底 | `#fffdf9`（写死） | `--surface` | 两页均有 |

### 11.2 类名迁移

| 现有 | 规范 | 说明 |
|------|------|------|
| `.trip-link` | `.btn.btn--outline` | 描边次级按钮 |
| `.trip-card` / `.excl` | `.card` | 细线卡片 |
| `.car` | `.spec-card` | 规格卡 |
| `.why` | `.feature` | 编号特性格 |
| `.stat .n` / `.t` | `.stat__n` / `.stat__t` | BEM 化 |
| `.day` / `.rail .d` | `.tl-item` / `.tl-dot` | 时间轴 |
| `.faq summary` | `.faq__q` | 配 `.faq__item` |
| `.hm .k` / `.v` | `.meta-item__k` / `.meta-item__v` | 键值元信息 |
| `.inc` / `.tick` | `.check-item` / `.check-item__tick` | 费用清单 |
| `.route-scroll` / `.elev-scroll` / `.ov-scroll` | `.scroll-x` | 横向滚动容器 |
| `.ov-t` | `.data-table` | 数据表格 |

### 11.3 接入步骤

1. 在 `home.css` 之前引入三层（tokens → base → components）
2. 删除 `home.css` 里的 `:root` 令牌块（与 tokens.css 重复）
3. 把散值替换为令牌：`#faf7f2` → `var(--paper)`，18px/22px/26px/38px → 归拢到 `--sp-*`
4. 详情页的内联 `<style>` 拆到 `assets/trip.css`，按同样顺序引入
5. 回归：375 / 390 宽度 + 打印预览 + Tab 键全量走查

---

## 12. 图标系统

- **规格**：24×24 视窗、`--icon-stroke: 1.7` 描边、`currentColor` 着色、round 端点。
- **尺寸**：只用 `--icon-xs/sm/md/lg/xl/2xl`（14/16/20/24/32/48），禁止散值。
- **引用**：外部 sprite，`<svg class="icon icon--md" aria-hidden="true"><use href="/assets/design-system/icons.svg#i-mountain"/></svg>`。
- **无障碍**：装饰图标 `aria-hidden="true"`；表达语义时 `<svg role="img" aria-label="...">`。
- **新增图标**：先加进 `icons.svg`（`<symbol id="i-xxx">`），再在规范站图标网格登记。当前 50 枚，覆盖方向 / 操作 / 行程地理 / 交通住宿 / 天气自然 / 状态 / 通讯 / 内容。
- **图标按钮**：`.icon-btn` 提供 44×44 触控区，`.icon-btn--bordered` 为描边态。

---

## 13. 深色模式

`tokens.css` 的 `[data-theme="dark"]` 提供**全量**覆盖：纸感底色、四级文字、细线、品牌色（赭红转 `#e08363`）、
语义色（降饱和版，均 ≥4.5:1）、阴影（靠亮度而非黑色堆叠）、表单 / 浮层 / 骨架令牌。

- 接入：`<html data-theme="dark">`，规范站右上「深色预览」可实时验证。
- **规则**：新增任何语义色令牌，必须同步提供深色覆盖值，否则禁用在深色模式下。
- 当前产品以浅色为主视觉，深色仅用于页脚反转面与规范站预览；完整夜间模式为后续能力。

---

## 14. 文案语气（Voice & Tone）

产品讲的是「路上的事」，语气像去过很多次的朋友在讲路，而非旅行社念说明书。三原则：**具体、克制、有温度**。

| 原则 | 要这样写 | 不要这样写 |
|------|----------|------------|
| 具体优先 | 「穿过嘎隆拉隧道，气候在一小时里翻页」 | 「沿途风景优美，令人流连忘返」 |
| 克制不夸张 | 「3 人 1 车，走非铺装路段」 | 「豪华越野，极致体验，震撼心灵」 |
| 有温度不煽情 | 「第一天不安排行程，早点睡」 | 「让心灵在圣洁高原得到终极洗礼」 |
| 数字说人话 | 「12 天 11 晚 · 13880 元 / 人」 | 「Duration: 12D11N · Price: ¥13880」 |

**术语**：天数连写（12 天 11 晚）；海拔 `m` 留空格（3650 m）；价格「元 / 人」；路段用「→」连接。

---

## 15. 动效原则

1. **短、轻、可中断**：常规 150–300ms；出场比进场快（`--ease-exit`）；可被打断、不阻塞输入。
2. **不承载信息**：关掉动画后内容必须完整可读；全局 `prefers-reduced-motion` 降级。
3. **曲线统一**：进场 `--ease-enter`、退场 `--ease-exit`、回弹 `--ease-spring`，禁止逐元素手调贝塞尔。
4. **尊重性能**：只动 `transform` / `opacity`，避免布局重排；列表错峰总延迟 ≤60ms。

---

## 16. 设计治理

| 规则 | 说明 |
|------|------|
| 值只在 tokens.css 定义 | 颜色/字号/间距/圆角/阴影/动效/层级，组件与页面禁止写死色值散值 |
| 新值先加令牌再用 | 确需新值先在 tokens.css 增语义令牌并注释，再引用 |
| 只新增不破坏 | 扩展组件走 `components-ext.css`，不改 `components.css` 既有类 |
| 深色模式同步 | 新增语义色令牌必须在 `[data-theme="dark"]` 提供覆盖 |
| 图标入 sprite | 新图标先加进 `icons.svg` 并在规范站登记 |

规范站 `design-system.html` 已实现：令牌/图标一键复制、章节与令牌搜索、桌面/平板/手机预览宽度、
深色实时预览、模态 / 抽屉 / Toast 交互演示、目录滚动高亮。

---

## 17. 验收清单

- [ ] 页面上没有任何写死的十六进制色值
- [ ] 所有 margin / padding / gap 落在 4 的倍数上
- [ ] 375px 宽度下无横向滚动条
- [ ] 打印预览中 SVG 与表格完整展开、卡片不跨页断裂
- [ ] Tab 键遍历时焦点环始终可见且不被裁切
- [ ] 开启系统「减弱动态效果」后入场动画消失、内容完整可读
- [ ] 所有 SVG 图表有 `role="img"` + `aria-label`
- [ ] 移动端正文 ≥16px
- [ ] 新增语义色令牌已提供深色模式覆盖
- [ ] 图标均来自 `icons.svg`，无内联一次性绘制

---

**版本**：v1.1 · **日期**：2026-11-20 · **状态**：可供开发接入
**规范站**：浏览器打开 `public/design-system.html` 可交互查阅全部令牌与组件
