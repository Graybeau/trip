# TripH5

纯静态旅行线路项目，可直接部署到 Docker Nginx 的静态目录。

## 页面

- `index.html`：主页面，展示线路入口
- `trip/藏东川藏中线穿越12日.html`：线路详情页
- `assets/home.css`：主页面样式（**已内联进 `index.html`**，改动后需重新生成）
- `assets/img/`：首屏图，AVIF / WebP 各 4 档宽度 + JPEG 兜底

## 性能优化说明

首屏只发 **2 个请求**（HTML + 1 张图），CSS 与图标全部内联，图片走本地多格式响应式资源。

| 指标（Slow 4G · 4× CPU · 390×844） | 优化前 | 优化后 |
| --- | --- | --- |
| FCP | 516 ms | **308 ms** |
| LCP | 2472 ms | **624 ms** |
| 首屏传输量 | 367.6 KB | **74.3 KB** |
| 请求数 | 4（HTML + CSS + 外链图 + favicon） | **2** |
| CLS | 0 | 0 |

具体做法：

1. **CSS 内联**：`<style id="critical">` 内联全部页面层样式，去掉 1 个渲染阻塞请求。
   源文件仍是 `assets/home.css`，改完执行：
   ```bash
   node tools/inline-css.mjs
   ```
2. **首屏图本地化 + 响应式**：Unsplash 外链（349 KB）换成本地 `assets/img/hero-*.avif|webp`，
   480/720/1080/1440 四档宽度 + `sizes` + `srcset`，浏览器按视口与 DPR 取最小够用的一档
   （桌面 1440 只下 27 KB，手机 390@3x 下 55 KB），`<link rel="preload">` 提前发起，
   `width/height` 固定比例，CLS 为 0。
3. **跳过离屏渲染**：首屏以下的三个区块加 `content-visibility: auto` + `contain-intrinsic-size`，
   首帧只布局视口内的内容。
4. **图标内联**：favicon 用 data URI SVG，省掉一次 404 请求。
5. **行程页滚动优化**：滚动监听改为 `requestAnimationFrame` 合并、缓存文档高度、
   进度条从改 `width` 换成 `transform: scaleX()`（合成层，不触发布局）；
   移动端关闭导航栏 `backdrop-filter`，避免滚动时反复重算高斯模糊。

## 部署

将 `TripH5/` 目录下的全部内容上传到服务器的 Nginx 静态目录：

```bash
scp -r ./TripH5/. root@你的服务器IP:/opt/nginx-static/site/
```

访问：

```text
https://你的域名/
```

主页面会链接到：

```text
https://你的域名/trip/藏东川藏中线穿越12日.html
```

**建议开启压缩与缓存**（Nginx）：

```nginx
gzip on;
gzip_comp_level 6;
gzip_min_length 1k;
gzip_types text/html text/css application/javascript image/svg+xml;

location ~* \.(avif|webp|jpg|png|svg)$ {
    expires 30d;
    add_header Cache-Control "public, max-age=2592000, immutable";
}
```

`assets/img/` 下的文件名带尺寸后缀，换图时请一并更换文件名，才能吃到长缓存。

## 设计规范

- `design-system.html`：设计规范站，浏览器直接打开即可查阅全部令牌与组件
- `DESIGN.md`：规范文档（令牌表、组件用法、无障碍标准、迁移对照）
- `assets/design-system/tokens.css`：设计令牌（唯一事实来源）
- `assets/design-system/base.css`：重置 / 排版基线 / 无障碍
- `assets/design-system/components.css`：组件库
- `assets/design-system/spec.css`：仅规范站外壳使用，业务页面勿引用

新页面请按 `tokens.css → base.css → components.css → 页面样式` 的顺序引入，页面层不再写死色值与间距。
