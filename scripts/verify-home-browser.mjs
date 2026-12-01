import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { resolveDevServerUrl } from './lib/dev-server-url.mjs'

// HOME_URL 可指向其他端口（例如 5173 被别的项目占用时：HOME_URL=http://127.0.0.1:5199/ npm run test:home）；
// 未指定时自动在 127.0.0.1 / [::1] / localhost 间探测（Vite 在 macOS 常只监听 [::1]）。
const baseUrl = await resolveDevServerUrl(process.env.HOME_URL ?? process.env.TRIP_TEST_URL)
const root = path.resolve('node_modules/.perf')
const profile = await mkdtemp(path.join(root, 'home-'))
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { env: { ...process.env, TMPDIR: path.join(root, 'tmp') }, stdio: ['ignore', 'ignore', 'pipe'] })
let ws
try {
  const endpoint = await new Promise((resolve, reject) => {
    let log = ''
    const timer = setTimeout(() => reject(new Error(`Chrome 启动超时：${log.slice(-800)}`)), 15000)
    chrome.stderr.on('data', chunk => { log += chunk; const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/); if (match) { clearTimeout(timer); resolve(match[1]) } })
    chrome.once('error', reject)
    chrome.once('exit', code => { clearTimeout(timer); reject(new Error(`Chrome 提前退出 ${code}：${log.slice(-800)}`)) })
  })
  ws = new WebSocket(endpoint)
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }) })
  let id = 0
  const pending = new Map()
  const errors = []
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data)
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails)
    if (!pending.has(message.id)) return
    const job = pending.get(message.id); pending.delete(message.id); clearTimeout(job.timer)
    message.error ? job.reject(new Error(JSON.stringify(message.error))) : job.resolve(message.result)
  })
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const key = ++id
    const timer = setTimeout(() => { pending.delete(key); reject(new Error(`CDP 超时：${method}`)) }, 20000)
    pending.set(key, { resolve, reject, timer }); ws.send(JSON.stringify({ id: key, method, params, ...(sessionId ? { sessionId } : {}) }))
  })
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails))
    return result.result.value
  }
  const waitFor = condition => evaluate(`new Promise((resolve,reject)=>{let frame;const timer=setTimeout(()=>{cancelAnimationFrame(frame);reject(new Error('等待超时：'+${JSON.stringify(condition)}))},15000);const check=()=>{if(${condition}){clearTimeout(timer);resolve(true)}else frame=requestAnimationFrame(check)};check()})`)
  const screenshot = async name => {
    const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
    await writeFile(path.join(root, `${name}.png`), Buffer.from(result.data, 'base64'))
  }
  await send('Runtime.enable', {}, sessionId)
  await send('Page.enable', {}, sessionId)
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId)
  await send('Page.navigate', { url: `${baseUrl}/` }, sessionId)
  await waitFor('document.querySelector("#hero-title") && document.querySelector(".trip-card-face") && document.querySelectorAll(".category-tab").length === 5 && document.querySelector(".category-tab.is-active")')
  // 环绕转图首屏：暖纸底、无全局 Loading 阻塞、无顶部底线/AI角标/旅途索引卡，保留主标题与导语。
  assert.equal(await evaluate('document.querySelector(".hero-carousel, .hero-cover, .hero-play, .hero-kicker, .hero-index, .section-head-note") === null'), true, '首屏与路线标题不应再有多余角标、索引卡或路线计数')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".site-header-inner")).borderBottomWidth'), '0px', '顶栏非吸顶态不应有底部分割线')
  assert.equal(await evaluate('document.querySelector("#hero-title [data-slot=\\"text-reveal\\"]") !== null && document.querySelector(".hero-lede") !== null'), true, '首屏应保留 TextReveal 标题与导语')
  // AnimatedContent：官方 GSAP ScrollTrigger 入场；首屏 mount 触发后可见，滚动章节也带 data-slot
  assert.equal(await evaluate('document.querySelector(".hero-intro").getAttribute("data-slot")'), 'animated-content', '首屏应由 AnimatedContent 驱动入场')
  assert.equal(await evaluate('document.querySelectorAll("[data-slot=\\"animated-content\\"]").length >= 2'), true, '首页标题区应接入 AnimatedContent')
  assert.equal(await evaluate('document.querySelector(".header-tools .header-icon").dataset.slot'), 'button')
  assert.ok(await evaluate('parseFloat(getComputedStyle(document.querySelector("#hero-title")).fontSize) <= 72'), '首屏标题字号不应超过 72px')
  const sceneIndex = JSON.parse(await readFile(path.resolve('src/data/scenes.json'), 'utf8'))
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.home-page')).overflowX`), 'clip')
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.hero'),'::after').content`), 'none')
  assert.ok(await evaluate('parseFloat(getComputedStyle(document.querySelector("#route-list-title")).fontSize) <= 52'), '章节标题字号应受响应式令牌约束（≤52px）')
  const outdoorPalette = await evaluate(`(()=>{const page=getComputedStyle(document.querySelector('.home-page')),hero=getComputedStyle(document.querySelector('.hero')),header=getComputedStyle(document.querySelector('.site-header')),price=getComputedStyle(document.querySelector('article[aria-labelledby="trip-himalaya-border-8d-title"] .trip-card-price strong'));return {pageBg:page.backgroundColor,heroBg:hero.backgroundColor,headerColor:header.color,promoPriceColor:price.color}})()`)
  assert.equal(outdoorPalette.pageBg, 'rgb(250, 247, 242)', '首页页面底色应为暖宣纸 #faf7f2')
  assert.equal(outdoorPalette.heroBg, 'rgb(250, 247, 242)', '首屏应使用与页面统一的 #faf7f2 暖宣纸底色')
  // 首屏环绕转图：双层椭圆轨道照片铺满首屏背景、不拦截点击，向下滚动后平滑淡出
  await waitFor('[...document.querySelectorAll(".hero-orbit-card img")].every(img => img.complete && img.naturalWidth > 0)')
  const orbit = await evaluate(`(()=>{const o=document.querySelector('.hero-orbit'),h=document.querySelector('.hero');if(!o||!h)return null;const r=o.getBoundingClientRect(),hr=h.getBoundingClientRect();const cards=o.querySelectorAll('.hero-orbit-card');return {covers:Math.abs(r.width-hr.width)<4&&Math.abs(r.height-hr.height)<4,pe:getComputedStyle(o).pointerEvents,hidden:o.getAttribute('aria-hidden'),count:cards.length,opacity:parseFloat(getComputedStyle(o).opacity)}})()`)
  assert.ok(orbit && orbit.covers, '首屏环绕转图画布应铺满 hero')
  assert.equal(orbit.pe, 'none', '环绕转图背景不应拦截点击')
  assert.equal(orbit.hidden, 'true', '环绕转图装饰层应对读屏隐藏')
  assert.equal(orbit.count, 43, '三层环绕转图应渲染 43 张实景照片（外层 20 + 中层 14 + 内层 9）')
  assert.equal(await evaluate('["outer","middle","inner"].every(r => document.querySelectorAll(`.hero-orbit-card--${r}`).length > 0)'), true, '首屏环绕转图应包含外/中/内三层')
  assert.ok(orbit.opacity > 0.95, `顶部初始状态环绕转图应完全可见（实际 ${orbit.opacity}）`)
  assert.equal(await evaluate('document.querySelector(".header-center-pct")?.textContent.trim()'), '0%', '顶部初始滚动进度应为 0%')
  await evaluate('window.scrollTo({ top: 520, behavior: "instant" })')
  await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
  const fadedOpacity = await evaluate('parseFloat(getComputedStyle(document.querySelector(".hero-orbit")).opacity)')
  const scrolledPct = await evaluate('document.querySelector(".header-center-pct")?.textContent.trim()')
  assert.ok(fadedOpacity < 0.25, `向下滚动后环绕转图应平滑淡化（实际 opacity=${fadedOpacity}）`)
  assert.notEqual(scrolledPct, '0%', `向下滚动后顶栏进度百分比应更新（实际 ${scrolledPct}）`)
  await evaluate('window.scrollTo({ top: 0, behavior: "instant" })')
  await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')

  assert.equal(outdoorPalette.headerColor, 'rgb(27, 26, 23)', '统一浅底上导航应使用墨色字')
  // 官方 GooeyNav：WebGL2 canvas 药丸 + 三个 tab；药丸由 shader 绘制，宿主不叠任何边框
  const goo = await evaluate(`(()=>{const nav=document.querySelector('.category-tabs-wrap nav'),canvas=nav?.querySelector('canvas'),active=document.querySelector('.category-tab.is-active');if(!nav||!canvas||!active)return null;const cs=getComputedStyle(active);const rim=nav.querySelector(':scope > span');const overlay=nav.querySelector('ul:last-child');return {canvas:canvas.width>0&&canvas.height>0,ratio:canvas.width/canvas.getBoundingClientRect().width,clip:getComputedStyle(overlay).clipPath,activeText:active.textContent.trim(),outline:cs.outlineStyle,rim:rim?getComputedStyle(rim).boxShadow:'none',tabs:document.querySelectorAll('.category-tab').length}})()`)
  assert.ok(goo && goo.canvas, '官方 GooeyNav 应渲染 WebGL2 药丸画布')
  assert.ok(goo.ratio <= 1.6, 'GooeyNav 高 DPI 画布像素比应限流，避免粒子动画卡顿')
  assert.ok(goo.clip.startsWith('path('), 'GooeyNav 文字层应保留药丸裁切路径')
  assert.equal(goo.tabs, 5, '类别应有五个 tab')
  assert.equal(goo.activeText, '全部', '默认选中全部')
  assert.equal(goo.outline, 'none', '选中项不应有额外 outline')
  assert.equal(goo.rim, 'none', '官方轨道不应有内边框高光')
  assert.equal(goo.rim, 'none', '官方轨道不应有内边框高光')
  assert.equal(outdoorPalette.promoPriceColor, 'rgb(27, 26, 23)', '路线卡价格主数字颜色应统一为墨色')
  // 连续曲率：全站卡片用 squircle（计算值 superellipse(2)；原生不支持则 composable 用 clip-path 兜底）
  const cardCorners = await evaluate(`(()=>{const sels=['.trip-card-face','.trip-empty','.winter-empty'];return sels.map(s=>{const e=document.querySelector(s);return e?getComputedStyle(e).cornerShape:'missing'}).filter(v=>v!=='missing')})()`)
  assert.ok(cardCorners.length > 0 && cardCorners.every(c => c === 'superellipse(2)'), `卡片应为连续曲率 squircle 圆角（实际 ${JSON.stringify(cardCorners)}）`)
  // 交互增强护栏：导航下划线 / 走法按钮按压反馈（均为非图片反馈）
  const interactionRules = await evaluate(`(()=>{
    const rules=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}});
    const has=sel=>rules.some(r=>r.selectorText&&r.selectorText.includes(sel));
    return has('.header-link:hover::after')&&has('.trip-card-variant:active');
  })()`)
  assert.equal(interactionRules, true, '首页应有导航下划线与按钮按压交互反馈')
  // 卡片 hover 时图片必须保持静止（用户明确不要图片跟着放大）
  const imgZoomRules = await evaluate(`(()=>{
    const rules=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}});
    return rules.filter(r=>r.selectorText&&/hover|focus-within/.test(r.selectorText)&&/img|route-card-image/.test(r.selectorText)&&/scale\\(/.test(r.style?.transform||'')).map(r=>r.selectorText);
  })()`)
  assert.deepEqual(imgZoomRules, [], `卡片 hover 不应有图片放大规则（实际：${imgZoomRules.join('; ')}）`)
  // 景点胶囊悬停只改边框色、不位移：上移 1px 会让圆角上边框被同行容器直边遮住
  const pillHoverRule = await evaluate(`(()=>{
    const flat=s=>[...(s.cssRules||[])].flatMap(r=>r.cssRules?[r,...flat(r)]:[r]);
    const rules=[...document.styleSheets].flatMap(s=>{try{return flat(s)}catch(e){return []}});
    const r=rules.find(r=>r.selectorText&&r.selectorText.includes('.spot-pill:hover')&&r.style?.zIndex);
    return r?{transform:r.style.transform,zIndex:r.style.zIndex,css:r.style.cssText}:null;
  })()`)
  assert.ok(pillHoverRule && !pillHoverRule.transform && pillHoverRule.zIndex === '1', `景点胶囊悬停不应位移、且应抬高层级避免边框被遮（实际：${JSON.stringify(pillHoverRule)}）`)
  // H-P0-10：main 可编程聚焦；hero 用 aria-labelledby 关联 #hero-title
  assert.equal(await evaluate('document.querySelector("main").getAttribute("tabindex")'), '-1')
  assert.equal(await evaluate('document.querySelector(".hero").getAttribute("aria-labelledby")'), 'hero-title')
  await evaluate('document.fonts.ready.then(() => true)')
  await waitFor('[...document.querySelectorAll(".hero .rb-text-reveal__unit, .hero .rb-fade-content")].every(el=>getComputedStyle(el).opacity === "1")')
  await screenshot('home-desktop-top')
  assert.equal(await evaluate('document.querySelector(".hero-dot-grid") === null'), true, '首屏不应再有点阵画布')
  for (const media of [{ features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, { media: 'print' }]) {
    await send('Emulation.setEmulatedMedia', media, sessionId)
    assert.ok(await evaluate('[...document.querySelectorAll(".hero .rb-text-reveal__unit, .hero .rb-fade-content")].every(el=>{const s=getComputedStyle(el);return s.opacity==="1" && s.animationName==="none"})'), '减少动效和打印下首屏文字应直接可见')
    await send('Emulation.setEmulatedMedia', { media: '', features: [] }, sessionId)
  }
  // 头部：移除「咨询行程」，新增「关于我们」入口，点击弹出「这一页还在路上」提示
  assert.equal(await evaluate('document.querySelector(".header-consult") === null'), true, '头部不应再有「咨询行程」入口')
  assert.ok((await evaluate('document.querySelector(".header-about")?.textContent')).includes('关于我们'), '头部应有「关于我们」入口')
  const pressKey = async (key, code) => {
    const params = { key, code: key, windowsVirtualKeyCode: code }
    const text = key === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}
    await send('Input.dispatchKeyEvent', { type: 'keyDown', ...params, ...text }, sessionId)
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...params }, sessionId)
  }
  await send('Page.bringToFront', {}, sessionId)
  await evaluate('new Promise(requestAnimationFrame)')
  await evaluate('document.querySelector(".header-about").focus()')
  assert.equal(await evaluate('document.activeElement?.classList.contains("header-about")'), true, '桌面「关于我们」应可键盘聚焦')
  await pressKey('Enter', 13)
  await waitFor('document.querySelector("#header-about-dialog").open && document.activeElement?.classList.contains("dialog-close")')
  assert.ok((await evaluate('document.querySelector("#header-about-text").textContent')).includes('这一页还在路上'), '关于我们提示应为「这一页还在路上」')
  await pressKey('Escape', 27)
  await waitFor('!document.querySelector("#header-about-dialog").open && document.activeElement?.classList.contains("header-about")')
  // 搜索弹层：措美线古如拉措可搜到对应风景条目，直接链接详情日锚点（无「首屏预览」）
  const searchIndex = sceneIndex.findIndex(scene => scene.slug === 'cuomei-2d' && scene.title.includes('古如拉措'))
  const searchKeyword = sceneIndex[searchIndex].title
  await evaluate('document.querySelector("[aria-label=\\"搜索路线与风景\\"]").click()')
  await waitFor('document.querySelector("dialog").open')
  assert.equal(await evaluate('document.querySelector(".dialog-route").getAttribute("href")'), '/cd1', '站内详情入口应为短码')
  await evaluate(`const input=document.querySelector("dialog input");input.value=${JSON.stringify(searchKeyword)};input.dispatchEvent(new Event("input",{bubbles:true}))`)
  await waitFor('document.querySelectorAll(".explore-result:not(.explore-result--route)").length===1')
  assert.ok((await evaluate('document.querySelector(".explore-result:not(.explore-result--route)").textContent')).includes(searchKeyword))
  assert.equal(await evaluate('document.querySelector(".result-save") === null'), true)
  const dialogText = await evaluate('document.querySelector("dialog").textContent')
  for (const text of ['EXPLORE BEYOND', '当前收录', '真实路线']) assert.ok(!dialogText.includes(text), `搜索面板不应出现「${text}」`)
  assert.ok(await evaluate('parseFloat(getComputedStyle(document.querySelector("dialog input")).fontSize) >= 16'), '搜索输入框字号应 ≥16px')
  assert.equal(await evaluate('document.querySelector(".explore-result:not(.explore-result--route) .explore-result-main").getAttribute("href")'), '/cm2#d2')
  assert.equal(await evaluate('document.querySelector(".explore-result-preview") === null'), true, '去掉首屏轮播后搜索项不应再有首屏预览按钮')
  assert.equal(await evaluate('document.querySelector(".dialog-route") === null'), true, '有关键词时不显示「看完整行程」入口')
  await evaluate('document.querySelector(".dialog-close").click()')
  await waitFor('!document.querySelector("dialog").open')
  // 路线卡整卡可点（标题链接 ::after 铺满整卡），无「看行程」按钮 / 胖按钮 / 咨询文字链（咨询统一走详情页费用区）
  assert.equal(await evaluate('document.querySelector("#route-list-title").textContent.trim()'), '旅行路线')
  assert.equal(await evaluate('document.querySelector(".trip-card-consult") === null'), true, '路线卡不应再有「咨询行程」链接')
  assert.ok(!(await evaluate('document.querySelector("#route-list").textContent')).includes('看行程'), '路线卡不应再有「看行程」按钮')
  assert.equal(await evaluate('document.querySelector("#route-list .btn") === null'), true, '路线卡不应有胖按钮')
  // 整卡可点：透明覆盖链接铺满 face；标题链接保留语义与键盘焦点
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".trip-card-link"),"::after").position'), 'absolute', '标题链接的 ::after 仍应存在')
  const overlay = await evaluate('(()=>{const f=document.querySelector(".trip-card-face"),o=f?.querySelector(".trip-card-overlay");if(!o)return null;const a=o.getBoundingClientRect(),b=f.getBoundingClientRect();return {covers:a.width>=b.width-4&&a.height>=b.height-4,href:o.getAttribute("href"),z:getComputedStyle(o).zIndex,hidden:o.getAttribute("aria-hidden"),tab:o.tabIndex}})()')
  assert.ok(overlay && overlay.covers, '整卡应有透明覆盖链接铺满卡片')
  assert.ok(/^\/[a-z0-9]+$/.test(overlay.href), '覆盖链接应指向短码详情')
  assert.equal(overlay.hidden, 'true', '覆盖链接对读屏隐藏')
  assert.equal(overlay.tab, -1, '覆盖链接不进键盘 tab 序列（标题链接保留焦点）')
  // 编辑式视觉语言：无底板层、face 层、去掉多余的序号徽章与重复入口文字
  assert.equal(await evaluate('document.querySelector(".trip-card-plate") === null'), true, '不应有底板层（底部露边已移除）')
  assert.equal(await evaluate('document.querySelector(".trip-card-face") !== null'), true, '应有 face 层')
  // 产品卡不做全息箔/光斑闪光：没有 mix-blend-mode 装饰层，悬浮只保留轻微倾斜反馈
  assert.equal(await evaluate('document.querySelector(".trip-card-holo, .trip-card-glare") === null'), true, '产品卡不应有全息箔/光斑闪光层')
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".trip-card-face")).some(f=>f.style.getPropertyValue("--pc-rotate-x")!=="")'), true, '产品卡应保留轻微倾斜反馈（--pc-rotate-x）')
  // 产品卡封面：RefineFrame 从马赛克渐显到清晰（无状态 chip，不遮挡标题）
  const refine = await evaluate(`(()=>{const rf=document.querySelector('.trip-card .trip-card-refine');if(!rf)return null;return {status:rf.getAttribute('data-status'),chip:!!rf.querySelector('.rb-refine-chip'),canvas:!!rf.querySelector('canvas'),img:!!rf.querySelector('img'),covers:(()=>{const m=rf.closest('.trip-card-media').getBoundingClientRect(),r=rf.getBoundingClientRect();return Math.abs(r.width-m.width)<4&&Math.abs(r.height-m.height)<4})()}})()`)
  assert.ok(refine && refine.status === 'complete', '产品卡封面应为 RefineFrame complete 态')
  assert.ok(refine.canvas && refine.img && refine.covers, 'RefineFrame 应含马赛克画布与原图且铺满封面')
  assert.equal(refine.chip, false, '产品卡封面不应显示状态 chip（避免遮挡标题）')

  assert.equal(await evaluate('document.querySelector(".trip-card-index") === null && document.querySelector(".trip-card-more") === null'), true, '路线卡不应有左上角序号徽章和右下角重复入口文字')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".trip-card-face")).backgroundColor'), 'rgb(255, 253, 249)', '路线卡应为暖白纸面 #fffdf9')
  // 连续曲率圆角：face 用 squircle（计算值 superellipse(2)），Apple Card 比例 28px 外框 + 18px 同心内框
  assert.ok(await evaluate(`/superellipse\\(2\\)/.test(getComputedStyle(document.querySelector('.trip-card-face')).cornerShape)`), 'face 应为连续曲率 squircle(superellipse(2))')
  assert.ok(await evaluate(`/superellipse\\(2\\)/.test(getComputedStyle(document.querySelector('.trip-card-frame')).cornerShape)`), '内嵌照片框也应匹配连续曲率 squircle(superellipse(2))')
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.trip-card')).getPropertyValue('--radius-card').trim()`), '28px', '产品卡圆角半径应为 Apple 式 28px')
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.trip-card-face')).borderTopLeftRadius`), '28px', 'face 圆角半径应为 28px')
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.trip-card-frame')).borderTopLeftRadius`), '18px', '内嵌照片框应保持 18px 同心圆角（28 - 10）')
  // 不支持 corner-shape 的 WebView 由 useSquircleClip 生成超椭圆 clip-path 兜底
  assert.ok(await evaluate(`typeof window.CSS !== 'undefined' && CSS.supports('corner-shape','squircle')`), '回归环境应支持原生 corner-shape（否则由 composable 兜底）')
  // 路线类别切换：全部（默认 5 张）/ 进藏（藏东 A+B 合 1 张）/ 冬游西藏（措美+库拉岗日+珠峰+边境线 4 张）
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".category-tab")).map(b=>b.textContent.trim())'), ['全部', '进藏', '冬游西藏', '川西', '新疆'], '应有全部 / 进藏 / 冬游西藏 / 川西 / 新疆五个类别 tab')
  assert.equal(await evaluate('document.querySelector(".category-tab.is-active").textContent.trim()'), '全部', '默认展示全部')
  assert.equal(await evaluate('document.querySelectorAll(".trip-card").length'), 5, '全部应展示 5 张真实路线卡')
  await evaluate('Array.from(document.querySelectorAll(".category-tab")).find(b=>b.textContent.trim()==="进藏").click()')
  await waitFor('document.querySelectorAll(".trip-card").length===1')
  assert.ok((await evaluate('document.querySelector(".trip-card h3").textContent')).includes('藏东'), '进藏只展示藏东（A/B 合一张）')
  await evaluate('Array.from(document.querySelectorAll(".category-tab")).find(b=>b.textContent.trim()==="冬游西藏").click()')
  await waitFor('document.querySelectorAll(".trip-card").length===4')
  assert.equal(await evaluate('document.querySelector(".winter-empty") === null'), true, '冬游西藏应有 4 张真实路线卡，不再显示空态')
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".trip-card h3")).map(h=>h.textContent.trim())'), ['藏南措美 · 古如拉措轻徒步', '藏南措美 · 库拉岗日轻徒步', '珠峰环线 · 喜马拉雅 9 日', '喜马拉雅边境线 · 珠峰南麓'], '冬游西藏应为措美 / 库拉岗日 / 珠峰 / 边境线四条')
  await evaluate('Array.from(document.querySelectorAll(".category-tab")).find(b=>b.textContent.trim()==="全部").click()')
  await waitFor('document.querySelectorAll(".trip-card").length===5')
  // 边境线产品卡：首页只展示默认 A 线（卡内 A/B 切换已移除，详情页仍可选择走法）
  const borderCard = 'article[aria-labelledby="trip-himalaya-border-8d-title"]'
  // 早鸟价提前 10 天截止：1/1 团期在 12/22 00:00 失效；在此之前首页卡显示优惠价
  const borderEarlyBirdActive = Date.now() < Date.parse('2026-12-22T00:00:00+08:00')
  assert.equal(await evaluate(`document.querySelector('${borderCard} .trip-card-price strong').textContent.trim()`), borderEarlyBirdActive ? '¥7,000' : '¥7,880', 'A 线首页卡显示早鸟价或恢复原价')
  assert.equal(await evaluate(`document.querySelector('${borderCard} .trip-card-price-was')?.textContent.trim() ?? null`), borderEarlyBirdActive ? '¥7,880' : null, 'A 线早鸟期应划线原价')
  // 户外路线卡：精简掉冗余行程描述，只保留海拔/起终点/车型参数与可出发状态
  assert.equal(await evaluate('document.querySelector(".trip-card-desc") === null && document.querySelector(".trip-card-specs") !== null && document.querySelector(".trip-card-status") !== null'), true, '路线卡应精简掉冗余描述，保留海拔/起终点/车型与状态徽标')
  // 交互：卡片 hover 有微动效，但不要圆形箭头标或咨询链接
  assert.equal(await evaluate('document.querySelector(".trip-card-go, .trip-card-consult") === null'), true, '卡片不应有圆形箭头标或咨询链接')
  // 首页不再放 RouteOverview（THE LINE + 海拔剖面）；底部「向下探索」已移除
  assert.equal(await evaluate('document.querySelector(".route-overview,#route-overview,.route-diagram,.route-hit,#overview-title") === null'), true, '首页不应出现路线总览 / 海拔图')
  assert.ok(!(await evaluate('document.querySelector("main").textContent')).includes('THE LINE'), '首页不应出现 THE LINE')
  assert.equal(await evaluate('document.querySelector(".hero-scroll") === null'), true, '首页首屏不应再有「向下探索」')
  assert.equal(await evaluate('document.querySelector("#route-list")?.classList.contains("trip-section")'), true, '路线卡区块仍应存在')
  // 已移除底部 FlexCarousel 风景轮播区块，替换为全路线景点双行胶囊墙
  assert.equal(await evaluate('document.querySelector(".scenery-carousel-section, .scenery-carousel-frame, .flex-carousel") === null'), true, '首页不应再渲染底部弯曲风景轮播区块')
  await waitFor('document.querySelectorAll(".spots-marquee-group:not([aria-hidden=\\"true\\"]) .spot-pill").length === 60')
  const marqueeInfo = await evaluate(`(async()=>{
    const sec=document.querySelector('.spots-marquee-section');
    const rows=sec.querySelectorAll('.spots-marquee-row').length;
    const groups=[...sec.querySelectorAll('.spots-marquee-group:not([aria-hidden="true"])')];
    const pills=groups.flatMap(g=>[...g.querySelectorAll('.spot-pill')]);
    const imgs=pills.map(p=>p.querySelector('.spot-pill-thumb'));
    await Promise.all(imgs.map(i=>i.complete?Promise.resolve():i.decode().catch(()=>{})));
    const ready=imgs.filter(i=>i.complete&&i.naturalWidth>0).length;
    const texts=pills.map(p=>p.querySelector('.spot-pill-title')?.textContent?.trim()||'');
    const pillRadius=pills[0]?getComputedStyle(pills[0]).borderTopLeftRadius:'';
    const headBottom=sec.querySelector('.spots-marquee-head').getBoundingClientRect().bottom;
    const topGap=pills[0]?Math.round(pills[0].getBoundingClientRect().top-headBottom):-1;
    return {rows,count:pills.length,ready,pillRadius,topGap,hasSouthPeak:texts.includes('南迦巴瓦峰'),hasKingPeak:texts.includes('国王峰'),hasGuRu:texts.includes('古如拉措')};
  })()`)
  assert.equal(marqueeInfo.rows, 2, '全路线景点胶囊墙应分为两行滚动展示')
  assert.equal(marqueeInfo.count, 60, '全路线景点胶囊墙应汇总现有 7 条路线的 60 处去重景点')
  assert.equal(marqueeInfo.ready, 60, '全部 60 处景点封面缩略图均应成功加载')
  assert.equal(marqueeInfo.pillRadius, '999px', '景点胶囊应保持标准圆角矩形胶囊（999px），不得被 50% 压成椭圆')
  assert.ok(marqueeInfo.topGap >= 16 && marqueeInfo.topGap <= 28, `副标题与首行胶囊间距应紧凑但留白完整（实测 ${marqueeInfo.topGap}px）`)
  assert.equal(marqueeInfo.hasSouthPeak && marqueeInfo.hasKingPeak && marqueeInfo.hasGuRu, true, '景点墙应覆盖藏东 / 措美 / 边境线 B 等所有路线景点')
  // 仅随页面滚动产生双向位移：静止时不自转，上滚 / 下滚方向相反
  const marqueeScroll = await evaluate(`(async()=>{
    const tracks=()=>[...document.querySelectorAll('.spots-marquee-track')].map(t=>new DOMMatrixReadOnly(getComputedStyle(t).transform).m41);
    const y0=window.scrollY;
    await new Promise(r=>setTimeout(r,420));
    const tIdle1=tracks();
    await new Promise(r=>setTimeout(r,260));
    const tIdle2=tracks();
    window.scrollTo({top:y0+300,behavior:'instant'});
    await new Promise(r=>setTimeout(r,600));
    const tDown=tracks();
    window.scrollTo({top:y0+100,behavior:'instant'});
    await new Promise(r=>setTimeout(r,600));
    const tUp=tracks();
    window.scrollTo({top:y0,behavior:'instant'});
    await new Promise(r=>setTimeout(r,600));
    return {idleSame:Math.abs(tIdle1[0]-tIdle2[0])<0.25&&Math.abs(tIdle1[1]-tIdle2[1])<0.25,idleDelta:[tIdle2[0]-tIdle1[0],tIdle2[1]-tIdle1[1]],scrollY:y0,downR0:tDown[0]-tIdle2[0],downR1:tDown[1]-tIdle2[1],upR0:tUp[0]-tDown[0],upR1:tUp[1]-tDown[1]};
  })()`)
  assert.equal(marqueeScroll.idleSame, true, `页面未滚动时景点胶囊墙应保持静止（${JSON.stringify(marqueeScroll)}）`)
  assert.ok(marqueeScroll.downR0 > 8 && marqueeScroll.downR1 < -8, `页面向下滚动时上行向右、下行向左（${JSON.stringify(marqueeScroll)}）`)
  assert.ok(marqueeScroll.upR0 < -8 && marqueeScroll.upR1 > 8, `页面向上滚动时上行向左、下行向右（${JSON.stringify(marqueeScroll)}）`)
  assert.equal(await evaluate('document.querySelector(".card-hover-arrow") === null'), true)
  // 多条路线：同一版式、同宽；价格位永远保留；风景笔记标题点名路线；笔记图不与首屏轮播重复
  assert.equal(await evaluate('document.querySelector(".trip-card--compact") === null'), true)
  assert.equal(await evaluate('new Set(Array.from(document.querySelectorAll(".trip-card")).map(c=>Math.round(c.getBoundingClientRect().width))).size'), 1, '路线卡宽度应一致')
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".trip-card")).every(c=>c.querySelector(".trip-card-price strong")?.textContent.trim())'), true, '每张卡都要有价格位')
  // 特价团期与详情页同源（cangdong-12d.json promotions）：团期结束（北京时间 11-07 00:00）前首页卡显示 6,880 + 13,880 划线，之后恢复原价
  const cangdongPrice = await evaluate('(()=>{const p=document.querySelector("article[aria-labelledby=\\"trip-cangdong-12d-title\\"] .trip-card-price");return {now:p.querySelector("strong").textContent.trim(),was:p.querySelector(".trip-card-price-was")?.textContent.trim()??null}})()')
  if (Date.now() < Date.parse('2026-11-07T00:00:00+08:00')) assert.deepEqual(cangdongPrice, { now: '¥6,880', was: '¥13,880' }, '特价团期内首页卡显示特价与划线原价')
  else assert.deepEqual(cangdongPrice, { now: '¥13,880', was: null }, '团期结束后首页卡恢复原价')
  assert.equal(await evaluate('document.querySelectorAll("article[aria-labelledby=\\"trip-cuomei-2d-title\\"] .trip-card-price-was, article[aria-labelledby=\\"trip-zangnan-6d-title\\"] .trip-card-price-was").length'), 0, '无特价路线不划线')
  // 方案 A 页脚：纸色轻量工具栏，无大标语 / 双按钮 / 事实表
  assert.equal(await evaluate('document.querySelector(".site-footer .footer-big,.site-footer .footer-actions,.site-footer .footer-meta,.site-footer .btn") === null'), true)
  assert.equal(await evaluate('(()=>{const f=document.querySelector(".site-footer");return f.querySelectorAll(".footer-credits, details, summary, a").length===0&&!f.textContent.includes("图片来源")})()'), true, '首页页脚不应再展示图片来源入口')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".site-footer"),"::before").content'), 'none')
  assert.ok(await evaluate('(()=>{const c=getComputedStyle(document.querySelector(".site-footer")).backgroundColor;return c==="rgba(0, 0, 0, 0)"||c==="transparent"})()'), '页脚应沿用纸色底')
  // 「向下探索」落点：ROUTES 标题停在吸顶条下约 24px
  await evaluate('document.documentElement.style.scrollBehavior="auto";document.querySelector("#route-list").scrollIntoView();document.documentElement.style.scrollBehavior=""')
  await evaluate('new Promise(r=>setTimeout(r,400))')
  // 测 #route-list（无 v-reveal，不受淡入 transform 干扰）的落点，等价于首个子元素 section-head 的静态位置
  const landing = await evaluate('document.querySelector("#route-list").getBoundingClientRect().top')
  assert.ok(Math.abs(landing - (56 + 24)) <= 4, `路线标题应落在导航下 24px，实际 top=${landing}`)
  assert.equal(await evaluate('document.querySelector(".site-header").classList.contains("is-stuck")'), true)
  // 吸顶切换点 = 首屏底边碰到导航底：首屏底边在导航底下方 2px 时未吸顶，越过后吸顶
  await evaluate('(()=>{const h=document.querySelector(".hero");scrollTo(0,h.offsetTop+h.offsetHeight-56-8)})()')
  await evaluate('new Promise(r=>setTimeout(r,300))')
  assert.equal(await evaluate('document.querySelector(".site-header").classList.contains("is-stuck")'), false, '首屏底边未到导航底时不应吸顶')
  await evaluate('(()=>{const h=document.querySelector(".hero");scrollTo(0,h.offsetTop+h.offsetHeight-56+8)})()')
  await waitFor('document.querySelector(".site-header").classList.contains("is-stuck")')
  await evaluate('scrollTo(0,0)')
  await waitFor('!document.querySelector(".site-header").classList.contains("is-stuck")')
  // 占满首屏的环绕转图：桌面及窄屏 320/375/390/768/1280 无横向溢出
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false }, sessionId)
  await evaluate('new Promise(requestAnimationFrame)')
  assert.ok(await evaluate('(() => { const h = document.querySelector(".hero").getBoundingClientRect().height; return h >= window.innerHeight * 0.95 && h <= window.innerHeight * 1.1; })()'), '首屏应占满视口高度（100svh）')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".trip-card h3")).whiteSpace'), 'nowrap', '路线卡标题应保持单行不换行')
  for (const width of [320, 375, 390, 768, 1280]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 600 }, sessionId)
    await evaluate('new Promise(requestAnimationFrame)')
    const layout = await evaluate(`(()=>{const b=s=>document.querySelector(s).getBoundingClientRect(),t=b('#hero-title'),nav=b('.site-header-inner'),tools=b('.header-tools');return {sw:document.documentElement.scrollWidth,iw:innerWidth,toolsR:Math.round(tools.right),navR:Math.round(nav.right),brandW:Math.round(b('.brandmark').width),linksW:Math.round(b('.header-links').width),toolsW:Math.round(tools.width),centerDisp:getComputedStyle(document.querySelector('.header-center-pill')).display,noOverflow:document.documentElement.scrollWidth<=innerWidth+1 && tools.right<=nav.right+1,headerBottom:nav.bottom,titleTop:t.top}})()`)
    assert.ok(layout.noOverflow, `${width}px 不应横向溢出 (${JSON.stringify(layout)})`)
    assert.ok(layout.titleTop > layout.headerBottom, `${width}px 首屏标题不能与顶部导航重叠`)
    if (width === 390) {
      await screenshot('home-mobile')
      // 窄屏横向货架竖版名片：眉标叠在封面图底部，状态徽标与价格均完整落在卡片内，首卡不溢出视口且可横向滚动
      const mobileCard = await evaluate(`(()=>{const list=document.querySelector('.trip-list'),cards=[...document.querySelectorAll('.trip-card')],c=cards.find(x=>x.textContent.includes('珠峰')),m=c.querySelector('.trip-card-media').getBoundingClientRect(),e=c.querySelector('.trip-card-eyebrow').getBoundingClientRect(),p=c.querySelector('.trip-card-price').getBoundingClientRect(),cr=c.getBoundingClientRect();const statusOk=cards.every(x=>{const sr=x.querySelector('.trip-card-status')?.getBoundingClientRect(),xr=x.getBoundingClientRect();return sr&&sr.right<=xr.right-4})&&cards[0].getBoundingClientRect().right<=innerWidth+1&&list.scrollWidth>list.clientWidth;return {belowImg:e.top<m.bottom+1,priceInCard:p.bottom<=cr.bottom+1,statusOk}})()`)
      assert.equal(mobileCard.belowImg, true, '窄屏眉标应叠在封面图底部')
      assert.equal(mobileCard.priceInCard, true, '窄屏价格应完整落在卡片内')
      assert.equal(mobileCard.statusOk, true, '窄屏状态徽标与卡片右边缘不应被裁切')
    }
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, sessionId)
  await evaluate('new Promise(requestAnimationFrame)')
  // 取消底部「向下探索」后，窄屏顶部保留「旅行路线」且顶栏不换行
  assert.equal(await evaluate('(()=>{const route=document.querySelector(".header-nav .header-link:not(.header-about)"),cs=getComputedStyle(route),r=route.getBoundingClientRect(),h=document.querySelector(".site-header").getBoundingClientRect();return cs.display!=="none"&&cs.whiteSpace==="nowrap"&&r.height<=48&&r.bottom<=h.bottom})()'), true, '窄屏「旅行路线」应单行显示')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".header-about")).display'), 'none', '窄屏隐藏次要的「关于我们」')
  // 兜底模式不能让卡片本体塌高：竖版名片 face 有 10px 内边距，高度略小于 card 属正常，
  // 但不能塌成 0 或被压扁（应至少占卡片 90%）。
  await send('Page.navigate', { url: `${baseUrl}/?forceSquircle=1` }, sessionId)
  await waitFor('document.querySelector(".trip-card-face.sq-fallback")')
  await evaluate('new Promise(requestAnimationFrame)')
  const fallbackFace = await evaluate(`(()=>{const face=document.querySelector('.trip-card-face'),card=face.closest('.trip-card'),f=face.getBoundingClientRect(),c=card.getBoundingClientRect(),img=face.querySelector('img');return {h:Math.round(f.height),cardH:Math.round(c.height),imgH:img?Math.round(img.getBoundingClientRect().height):0}})()`)
  assert.ok(fallbackFace.h > fallbackFace.cardH * 0.9, `兜底模式下路线卡不应塌高（face=${fallbackFace.h} card=${fallbackFace.cardH}）`)
  assert.ok(fallbackFace.imgH > 0, '兜底模式下路线卡封面图应可见')

  // 多语言切换（LocaleSwitcher）：zh-CN -> en -> zh-TW -> zh-CN
  await send('Page.navigate', { url: `${baseUrl}/` }, sessionId)
  await waitFor('document.querySelector(".locale-switcher__select")')
  const switchLocale = async code => {
    await evaluate(`(()=>{const s=document.querySelector('.locale-switcher__select');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(s,${JSON.stringify(code)});s.dispatchEvent(new Event('change',{bubbles:true}))})()`)
    await waitFor(`document.documentElement.lang === ${JSON.stringify(code)}`)
  }
  const enLocale = JSON.parse(await readFile(path.resolve('src/locales/en.json'), 'utf8'))
  const enHeroTitle = enLocale.meta.homeTitle.replace(/^TRIP\s*·\s*/i, '')
  await switchLocale('en')
  await waitFor('document.querySelector("#route-list-title")?.textContent.trim() === "Routes"')
  assert.equal(await evaluate('document.title'), enLocale.meta.homeTitle, '首页切英文后 document.title 应同步更新')
  assert.equal(await evaluate('document.querySelector(".locale-switcher__short").textContent.trim()'), 'EN')
  assert.equal(await evaluate('document.querySelector("#hero-title").textContent.trim()'), enHeroTitle)
  assert.ok(await evaluate(`(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return r('.hero-intro').right<=innerWidth && r('.header-tools').right<=innerWidth})()`), '英文手机端标题与工具组不能溢出')
  await switchLocale('zh-TW')
  await waitFor('document.querySelector("#route-list-title")?.textContent.trim() === "旅行路線"')
  assert.equal(await evaluate('document.querySelector(".locale-switcher__short").textContent.trim()'), '繁')
  await switchLocale('zh-CN')
  await waitFor('document.querySelector("#route-list-title")?.textContent.trim() === "旅行路线"')
  await evaluate('localStorage.removeItem("trip.locale")')

  assert.deepEqual(errors, [])
  console.log('首页通过：分组导航（无顶部底线）与弹层键盘焦点、克制纸感首屏（无AI角标与索引卡）、减少动效与打印降级、路线筛选与走法、搜索、320/375/390/768/1280 响应式布局、三语切换；无运行时异常。')
  console.log(`已保存桌面端与移动端截图：${root}`)
} finally {
  ws?.close()
  if (chrome.exitCode === null) { const exited = new Promise(resolve => chrome.once('exit', resolve)); chrome.kill('SIGTERM'); await exited }
}
