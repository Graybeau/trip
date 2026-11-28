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
  await waitFor('document.querySelector(".hero-cover")?.naturalWidth > 0')
  // 首屏默认不自动播放，提供明确的播放 / 暂停按钮；只保留一条进度条
  assert.equal(await evaluate('document.querySelector(".hero-play") !== null'), true, '首屏应有轮播播放 / 暂停按钮')
  assert.equal(await evaluate('document.querySelector(".hero-time-progress") === null && document.querySelectorAll("[role=progressbar]").length === 1'), true)
  // 首屏主张区已整体移除：只留沉浸式夜景 + 风景轮播 + 控制条，无标题 / 眉题 / 引导语 / 主 CTA
  assert.equal(await evaluate('document.querySelector("#hero-title,.hero-eyebrow,.hero-lede,.hero-actions,.hero-facts,.hero-cta") === null'), true, '首屏不应再有主张区文字 / 事实条 / 主 CTA')
  assert.equal(await evaluate('document.querySelector(".hero-content > .hero-carousel") !== null'), true, '首屏应只保留风景轮播')
  // 仅首屏轮播区贴右：宽屏下轮播内容右缘应贴视口右侧 gutter（留白≤44px），左侧让给风景照
  assert.ok(await evaluate(`(()=>{const c=document.querySelector('.hero-carousel');if(!c)return false;return innerWidth-c.getBoundingClientRect().right<=44})()`), true, '首屏轮播区应贴右缘（右侧留白≤44px），不受 container 居中影响')
  // 首屏底栏（合集说明/照片来源）不设横向分割线——用留白承接首屏
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.hero-bottom')).borderTopWidth`), '0px', '首屏底栏不应有横向分割线')
  assert.ok(await evaluate('parseFloat(getComputedStyle(document.querySelector("#route-list-title")).fontSize) <= 52'), '章节标题字号应受响应式令牌约束（≤52px）')
  // 玻璃拟态首屏背景：香槟金进度线 + 夜景底 + 双柔光斑
  const glass = await evaluate(`(()=>{const bg=getComputedStyle(document.querySelector('.hero')),p=getComputedStyle(document.querySelector('.hero-progress span')),b=getComputedStyle(document.querySelector('.hero-backdrop'),'::before');return {heroTint:bg.backgroundColor,progress:p.backgroundColor,spot:b.content}})()`)
  assert.equal(glass.progress, 'rgb(228, 184, 99)', '进度线应为香槟金 #e4b863')
  assert.notEqual(glass.spot, 'none', '背景应有柔光斑伪元素')
  // 连续曲率：全站卡片用 squircle（计算值 superellipse(2)；原生不支持则 composable 用 clip-path 兜底）
  const cardCorners = await evaluate(`(()=>{const sels=['.trip-card-face','.note-card-media','.note-card--placeholder','.hero-route-card','.trip-empty','.winter-empty'];return sels.map(s=>{const e=document.querySelector(s);return e?getComputedStyle(e).cornerShape:'missing'}).filter(v=>v!=='missing')})()`)
  assert.ok(cardCorners.length > 0 && cardCorners.every(c => c === 'superellipse(2)'), `卡片应为连续曲率 squircle 圆角（实际 ${JSON.stringify(cardCorners)}）`)
  // 交互增强护栏：导航下划线 / 风景卡标题抬升 / 按钮按压反馈（均为非图片反馈）
  const interactionRules = await evaluate(`(()=>{
    const rules=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}});
    const has=sel=>rules.some(r=>r.selectorText&&r.selectorText.includes(sel));
    return has('.header-link:hover::after')&&has('.hero-route-card:hover .hero-route-card-copy strong')&&has('.hero-play:active');
  })()`)
  assert.equal(interactionRules, true, '首页应有导航下划线、风景卡标题抬升、按钮按压等交互反馈')
  // 卡片 hover 时图片必须保持静止（用户明确不要图片跟着放大）
  const imgZoomRules = await evaluate(`(()=>{
    const rules=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}});
    return rules.filter(r=>r.selectorText&&/hover|focus-within/.test(r.selectorText)&&/img|route-card-image/.test(r.selectorText)&&/scale\\(/.test(r.style?.transform||'')).map(r=>r.selectorText);
  })()`)
  assert.deepEqual(imgZoomRules, [], `卡片 hover 不应有图片放大规则（实际：${imgZoomRules.join('; ')}）`)
  // 照片在首屏盒底边干净收口
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".hero")).overflow'), 'hidden')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".hero"),"::after").content'), 'none')
  // H-P0-10：main 可编程聚焦；标题移除后 hero 用 aria-label 提供可访问名称（不再同时用 labelledby）
  assert.equal(await evaluate('document.querySelector("main").getAttribute("tabindex")'), '-1')
  assert.equal(await evaluate('document.querySelector(".hero").hasAttribute("aria-labelledby")'), false)
  const heroAriaLabel = await evaluate('document.querySelector(".hero").getAttribute("aria-label") || ""')
  assert.ok(heroAriaLabel.length > 0, '首屏应有 aria-label 可访问名称')
  // 头部：移除「咨询行程」，新增「关于我们」入口，点击弹出「这一页还在路上」提示
  assert.equal(await evaluate('document.querySelector(".header-consult") === null'), true, '头部不应再有「咨询行程」入口')
  assert.ok((await evaluate('document.querySelector(".header-about")?.textContent')).includes('关于我们'), '头部应有「关于我们」入口')
  await evaluate('document.querySelector(".header-about").click()')
  await waitFor('document.querySelector("#header-about-dialog").open')
  assert.ok((await evaluate('document.querySelector("#header-about-text").textContent')).includes('这一页还在路上'), '关于我们提示应为「这一页还在路上」')
  assert.equal(await evaluate('document.activeElement?.classList.contains("dialog-close")'), true, '打开关于弹层后焦点应落在关闭按钮')
  await evaluate('document.querySelector(".about-dialog-ok").click()')
  await waitFor('!document.querySelector("#header-about-dialog").open')
  // 首屏风景 = routes/*.json 里的真实带图景点（scripts/build-scenes.mjs 生成），id 规则与 scenery.ts 一致
  const sceneIndex = JSON.parse(await readFile(path.resolve('src/data/scenes.json'), 'utf8'))
  const scenes = sceneIndex.map((scene, index) => `${scene.slug}-${scene.dayId}-${index}`)
  const firstScene = scenes[0]
  const secondScene = scenes[1]
  const lastScene = scenes[scenes.length - 1]
  // 搜索用例：措美线的古如拉措（真实景点，同名图已在藏南线去重）
  const searchIndex = sceneIndex.findIndex(scene => scene.slug === 'cuomei-2d' && scene.title.includes('古如拉措'))
  const searchScene = `${sceneIndex[searchIndex].slug}-${sceneIndex[searchIndex].dayId}-${searchIndex}`
  const searchKeyword = sceneIndex[searchIndex].title
  assert.equal(await evaluate('document.querySelectorAll(".hero-rail .hero-route-card").length'), scenes.length - 1, '风景小卡应列出当前以外的全部风景')
  assert.equal(await evaluate('(()=>{var c=document.querySelector(".hero-rail .hero-route-card");return c.querySelectorAll(".hero-route-card-route,.hero-route-card-region,.hero-route-card-meta").length===0&&c.querySelectorAll(".hero-route-card-top span,.hero-route-card-copy strong").length===2})()'), true, '风景小卡只保留 D 序号 + 景点名，去掉路线 pill / 地区 / 副标题')
  for (let index = 0; index < scenes.length; index++) {
    if (index) await evaluate('document.querySelector("[aria-label=\\"下一个景观\\"]").click()')
    await waitFor(`document.querySelector('.hero')?.dataset.activeSlide === '${scenes[index]}' && !document.querySelector('.hero-copy-enter-active,.hero-copy-leave-active,.hero-card-move,.hero-card-leave-active,.hero-cover-enter-active,.hero-cover-leave-active')`)
    assert.equal(await evaluate('document.querySelector(".hero-pagination strong").textContent'), String(index + 1).padStart(2, '0'))
    assert.equal(await evaluate('document.querySelector(".hero-cover").naturalWidth > 0'), true)
    await screenshot(`home-scene-${index + 1}`)
  }
  await evaluate('document.querySelector("[aria-label=\\"下一个景观\\"]").click()')
  await waitFor(`document.querySelector(".hero")?.dataset.activeSlide === ${JSON.stringify(firstScene)}`)
  await evaluate('document.querySelector("[aria-label=\\"上一个景观\\"]").click()')
  await waitFor(`document.querySelector(".hero")?.dataset.activeSlide === ${JSON.stringify(lastScene)}`)
  await evaluate('document.querySelector(".hero").dispatchEvent(new KeyboardEvent("keydown",{key:"Home",bubbles:true}))')
  await waitFor(`document.querySelector(".hero")?.dataset.activeSlide === ${JSON.stringify(firstScene)}`)
  await evaluate('document.querySelector(".hero").dispatchEvent(new KeyboardEvent("keydown",{key:"End",bubbles:true}))')
  await waitFor(`document.querySelector(".hero")?.dataset.activeSlide === ${JSON.stringify(lastScene)}`)
  await evaluate('document.querySelector("[aria-label=\\"搜索路线与风景\\"]").click()')
  await waitFor('document.querySelector("dialog").open')
  // 未输入关键词时底部给「看完整行程」入口；输入后隐藏
  assert.equal(await evaluate('document.querySelector(".dialog-route").getAttribute("href")'), '/cd1', '站内详情入口应为短码')
  await evaluate(`const input=document.querySelector("dialog input");input.value=${JSON.stringify(searchKeyword)};input.dispatchEvent(new Event("input",{bubbles:true}))`)
  // P1-4：路线结果（.explore-result--route）在前、风景结果在后；关键词只命中一处风景
  await waitFor('document.querySelectorAll(".explore-result:not(.explore-result--route)").length===1')
  assert.ok((await evaluate('document.querySelector(".explore-result:not(.explore-result--route)").textContent')).includes(searchKeyword))
  // 只有 1 条路线，收藏入口已隐藏
  assert.equal(await evaluate('document.querySelector(".result-save") === null'), true)
  // H-P1-15：去掉开发者文案；输入框 ≥16px；结果主链接进详情对应日，「首屏预览」才切换轮播
  const dialogText = await evaluate('document.querySelector("dialog").textContent')
  for (const text of ['EXPLORE BEYOND', '当前收录', '真实路线']) assert.ok(!dialogText.includes(text), `搜索面板不应出现「${text}」`)
  assert.ok(await evaluate('parseFloat(getComputedStyle(document.querySelector("dialog input")).fontSize) >= 16'), '搜索输入框字号应 ≥16px')
  assert.equal(await evaluate('document.querySelector(".explore-result:not(.explore-result--route) .explore-result-main").getAttribute("href")'), '/cm2#d2')
  assert.equal(await evaluate('document.querySelector(".dialog-route") === null'), true, '有关键词时不显示「看完整行程」入口')
  await evaluate('document.querySelector(".explore-result-preview").click()')
  await waitFor(`!document.querySelector("dialog").open && document.querySelector(".hero")?.dataset.activeSlide===${JSON.stringify(searchScene)}`)
  await evaluate('document.querySelector("[aria-label=\\"搜索路线与风景\\"]").click()')
  await waitFor('document.querySelector("dialog").open')
  await evaluate('document.querySelector(".dialog-close").click()')
  await waitFor('!document.querySelector("dialog").open')
  // 路线卡整卡可点（标题链接 ::after 铺满整卡），无「看行程」按钮 / 胖按钮 / 咨询文字链（咨询统一走详情页费用区）
  assert.equal(await evaluate('document.querySelector("#route-list-title").textContent.trim()'), '旅行路线')
  assert.equal(await evaluate('document.querySelector(".trip-card-consult") === null'), true, '路线卡不应再有「咨询行程」链接')
  assert.ok(!(await evaluate('document.querySelector("#route-list").textContent')).includes('看行程'), '路线卡不应再有「看行程」按钮')
  assert.equal(await evaluate('document.querySelector("#route-list .btn") === null'), true, '路线卡不应有胖按钮')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".trip-card-link"),"::after").position'), 'absolute', '整卡仍应由标题链接的 ::after 覆盖可点')
  // 编辑式视觉语言：无底板层（底部干净无露边）、face 层、序号眉题、无投影无模糊
  assert.equal(await evaluate('document.querySelector(".trip-card-plate") === null'), true, '不应有底板层（底部露边已移除）')
  assert.equal(await evaluate('document.querySelector(".trip-card-face") !== null'), true, '应有 face 层')
  const hasIndexRule = await evaluate(`[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}}).some(r=>r.selectorText&&r.selectorText.includes('.trip-card-index::before')&&/counter\\(/.test(r.style?.content||''))`)
  assert.equal(hasIndexRule, true, '眉题应有 counter 序号')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".trip-card-face")).boxShadow'), 'none', 'face 不应有投影')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".trip-card-variants")).backdropFilter'), 'none', '走法切换不应有模糊')
  // 连续曲率圆角：face 用 squircle（计算值 superellipse(2)）
  assert.ok(await evaluate(`/superellipse\\(2\\)/.test(getComputedStyle(document.querySelector('.trip-card-face')).cornerShape)`), 'face 应为连续曲率 squircle(superellipse(2))')
  // 半径必须是产品卡自己的 30px，不能被玻璃拟态的 --radius-glass-card(24px) 覆盖
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.trip-card')).getPropertyValue('--radius-card').trim()`), '30px', '产品卡圆角半径应为 30px，不被玻璃样式覆盖')
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.trip-card-face')).borderTopLeftRadius`), '30px', 'face 圆角半径应为 30px')
  // 不支持 corner-shape 的 WebView 由 useSquircleClip 生成超椭圆 clip-path 兜底
  assert.ok(await evaluate(`typeof window.CSS !== 'undefined' && CSS.supports('corner-shape','squircle')`), '回归环境应支持原生 corner-shape（否则由 composable 兜底）')
  // 路线类别切换：全部（默认 5 张）/ 进藏（藏东 A+B 合 1 张）/ 冬游西藏（措美+库拉岗日+珠峰+边境线 4 张）
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".category-tab")).map(b=>b.textContent.trim())'), ['全部', '进藏', '冬游西藏'], '应有全部 / 进藏 / 冬游西藏三个类别 tab')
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
  // 边境线 A/B：合并为一张产品卡，卡内切换；B 线显示自己的路线名、10 天、独立报价 ¥10,880、指向独立短码
  const borderCard = 'article[aria-labelledby="trip-himalaya-border-8d-title"]'
  assert.equal(await evaluate(`document.querySelectorAll('${borderCard} .trip-card-variant').length`), 2, '边境线产品卡应有 A/B 两个走法按钮')
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('${borderCard} .trip-card-variant b')].map(b=>b.textContent.trim())`), ['A 线', 'B 线'], '走法按钮应为 A 线 / B 线')
  // 早鸟价提前 10 天截止：1/1 团期在 12/22 00:00 失效；在此之前首页卡显示优惠价
  const borderEarlyBirdActive = Date.now() < Date.parse('2026-12-22T00:00:00+08:00')
  assert.equal(await evaluate(`document.querySelector('${borderCard} .trip-card-price strong').textContent.trim()`), borderEarlyBirdActive ? '¥7,000' : '¥7,880', 'A 线首页卡显示早鸟价或恢复原价')
  assert.equal(await evaluate(`document.querySelector('${borderCard} .trip-card-price-was')?.textContent.trim() ?? null`), borderEarlyBirdActive ? '¥7,880' : null, 'A 线早鸟期应划线原价')
  await evaluate(`document.querySelectorAll('${borderCard} .trip-card-variant')[1].click()`)
  await waitFor(`document.querySelector('${borderCard} .trip-card-link').textContent.includes('B 线')`)
  assert.ok((await evaluate(`document.querySelector('${borderCard} .trip-card-link').getAttribute('href')`)).includes('/hb10'), 'B 线卡片应指向 /hb10')
  assert.equal(await evaluate(`document.querySelector('${borderCard} .trip-card-price strong').textContent.trim()`), borderEarlyBirdActive ? '¥10,000' : '¥10,880', 'B 线首页卡显示早鸟价或恢复原价')
  assert.equal(await evaluate(`document.querySelector('${borderCard} .trip-card-price-was')?.textContent.trim() ?? null`), borderEarlyBirdActive ? '¥10,880' : null, 'B 线早鸟期应划线原价')
  assert.ok((await evaluate(`document.querySelector('${borderCard} .trip-card-eyebrow').textContent`)).includes('10'), 'B 线眉题应显示 10 天')
  await evaluate(`document.querySelectorAll('${borderCard} .trip-card-variant')[0].click()`)
  await waitFor(`document.querySelector('${borderCard} .trip-card-link').getAttribute('href').includes('/hb8')`)
  assert.equal(await evaluate(`document.querySelector('${borderCard} .trip-card-price-was')?.textContent.trim() ?? null`), borderEarlyBirdActive ? '¥7,880' : null, '切回 A 线后划线应同步为 A 线原价')
  // 卡片精简：只有眉标/标题/走法/价格/咨询，无描述段、海拔用车、状态胶囊、核算说明；卡片更矮
  assert.equal(await evaluate('document.querySelector(".trip-card-desc, .trip-card-meta, .trip-status") === null'), true, '卡片不应有描述段/海拔用车/状态胶囊等冗余文字')
  assert.ok((await evaluate('document.querySelector(".trip-card").getBoundingClientRect().height')) <= 280, '路线卡应紧凑，高度不超过 280px')
  // 交互：卡片 hover 有微动效，但不要圆形箭头标（用户明确不要）
  assert.equal(await evaluate('document.querySelector(".trip-card-go, .trip-card-consult") === null'), true, '卡片不应有圆形箭头标或咨询链接')
  // 首页不再放 RouteOverview（THE LINE + 海拔剖面）；底部「向下探索」已移除
  assert.equal(await evaluate('document.querySelector(".route-overview,#route-overview,.route-diagram,.route-hit,#overview-title") === null'), true, '首页不应出现路线总览 / 海拔图')
  assert.ok(!(await evaluate('document.querySelector("main").textContent')).includes('THE LINE'), '首页不应出现 THE LINE')
  assert.equal(await evaluate('document.querySelector(".hero-scroll") === null'), true, '首页首屏不应再有「向下探索」')
  assert.equal(await evaluate('document.querySelector("#route-list")?.classList.contains("trip-section")'), true, '路线卡区块仍应存在')
  // H-P1-13：三张带图卡片，链接到详情对应日
  await waitFor('document.querySelectorAll(".note-card:not(.note-card--placeholder)").length===3')
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".note-card-link")).map(a=>a.getAttribute("href"))'), ['/cd1#d2', '/cd1#d4', '/cd1#d7'])
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".note-card img")).every(img=>img.srcset && img.getAttribute("width"))'), true)
  assert.equal(await evaluate('document.querySelector(".card-hover-arrow") === null'), true)
  // 多条路线：同一版式、同尺寸；价格位永远保留；风景笔记标题点名路线；笔记图不与首屏轮播重复
  assert.equal(await evaluate('document.querySelector(".trip-card--compact") === null'), true)
  assert.equal(await evaluate('new Set(Array.from(document.querySelectorAll(".trip-card")).map(c=>{const r=c.getBoundingClientRect();return Math.round(r.width)+"x"+Math.round(r.height)})).size'), 1, '路线卡尺寸应一致')
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".trip-card")).every(c=>c.querySelector(".trip-card-price strong")?.textContent.trim())'), true, '每张卡都要有价格位')
  // 特价团期与详情页同源（cangdong-12d.json promotions）：团期结束（北京时间 11-07 00:00）前首页卡显示 6,880 + 13,880 划线，之后恢复原价
  const cangdongPrice = await evaluate('(()=>{const p=document.querySelector("article[aria-labelledby=\\"trip-cangdong-12d-title\\"] .trip-card-price");return {now:p.querySelector("strong").textContent.trim(),was:p.querySelector(".trip-card-price-was")?.textContent.trim()??null}})()')
  if (Date.now() < Date.parse('2026-11-07T00:00:00+08:00')) assert.deepEqual(cangdongPrice, { now: '¥6,880', was: '¥13,880' }, '特价团期内首页卡显示特价与划线原价')
  else assert.deepEqual(cangdongPrice, { now: '¥13,880', was: null }, '团期结束后首页卡恢复原价')
  assert.equal(await evaluate('document.querySelectorAll("article[aria-labelledby=\\"trip-cuomei-2d-title\\"] .trip-card-price-was, article[aria-labelledby=\\"trip-zangnan-6d-title\\"] .trip-card-price-was").length'), 0, '无特价路线不划线')
  assert.ok((await evaluate('document.querySelector(".notes-heading h2").textContent')).includes('藏东秘境'), '风景笔记标题应点名路线')
  assert.ok(!(await evaluate('Array.from(document.querySelectorAll(".note-card img")).map(i=>i.getAttribute("src")).join(" ")')).includes('medog-wide'), '笔记图不应复用首屏墨脱图')
  // 方案 A 页脚：纸色轻量工具栏，无大标语 / 双按钮 / 事实表
  assert.equal(await evaluate('document.querySelector(".site-footer .footer-big,.site-footer .footer-actions,.site-footer .footer-meta,.site-footer .btn") === null'), true)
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
  assert.equal(await evaluate('document.querySelector(".scene-action") === null'), true, '风景区不应再有「看 Dn 安排」跳转链接')
  // 当前风景用香槟金左边线归属到轮播区，与「接下来」形成层级（UI/UX 改善）
  assert.ok(await evaluate('getComputedStyle(document.querySelector(".hero-scene")).borderLeftWidth !== "0px"'), '当前风景应有赭红引导线')
  // H-P1-14：首屏 grid 布局，高度封顶 900px；背景图提供 srcset/sizes
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false }, sessionId)
  await evaluate('new Promise(requestAnimationFrame)')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".hero")).display'), 'grid')
  assert.ok(await evaluate('document.querySelector(".hero").getBoundingClientRect().height <= 901'), '高屏下首屏不应超过 900px')
  assert.equal(await evaluate('document.querySelector(".hero-cover").getAttribute("sizes")'), '100vw')
  assert.equal(await evaluate('document.querySelector(".hero-cover").naturalWidth > 0'), true, '首屏背景图应可加载')
  for (const width of [320, 375, 390, 768, 1280]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 600 }, sessionId)
    await waitFor('!document.querySelector(".hero-copy-enter-active,.hero-copy-leave-active,.hero-card-move,.hero-card-leave-active,.hero-cover-enter-active,.hero-cover-leave-active")')
    await evaluate('new Promise(requestAnimationFrame)')
    const layout = await evaluate(`(()=>{const b=s=>document.querySelector(s).getBoundingClientRect(),c=b('.hero-carousel');return {noOverflow:document.documentElement.scrollWidth<=innerWidth+1,headerBottom:b('.site-header').bottom,carouselTop:c.top,carouselBottom:c.bottom,controlsTop:b('.hero-bottom').top,carouselRight:c.right,width:innerWidth}})()`)
    assert.ok(layout.noOverflow, `${width}px 不应横向溢出`)
    assert.ok(layout.carouselTop > layout.headerBottom, `${width}px 轮播不能与导航重叠`)
    assert.ok(layout.carouselBottom < layout.controlsTop, `${width}px 轮播不能与底栏重叠`)
    if (width === 390) {
      await screenshot('home-mobile')
      // 窄屏卡片：大图铺底、文字叠字——眉标应落在图片区域内，且文字层不溢出卡片
      const overlay = await evaluate(`(()=>{const c=[...document.querySelectorAll('.trip-card')].find(x=>x.textContent.includes('珠峰')),m=c.querySelector('.trip-card-media').getBoundingClientRect(),e=c.querySelector('.trip-card-eyebrow').getBoundingClientRect(),p=c.querySelector('.trip-card-price').getBoundingClientRect(),cr=c.getBoundingClientRect();return {eyebrowInImg:e.top>=m.top&&e.top<=m.bottom,priceInCard:p.bottom<=cr.bottom+1,textOverImg:Math.round(e.top-m.top)}})()`)
      assert.equal(overlay.eyebrowInImg, true, '窄屏眉标应叠在封面图区域内')
      assert.equal(overlay.priceInCard, true, '窄屏价格应完整落在卡片内')
    }
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, sessionId)
  await evaluate('new Promise(requestAnimationFrame)')
  // 取消底部「向下探索」后，窄屏顶部保留「旅行路线」且顶栏不换行
  assert.equal(await evaluate('(()=>{const route=document.querySelector(".header-nav .header-link:not(.header-about)"),cs=getComputedStyle(route),r=route.getBoundingClientRect(),h=document.querySelector(".site-header").getBoundingClientRect();return cs.display!=="none"&&cs.whiteSpace==="nowrap"&&r.height<=48&&r.bottom<=h.bottom})()'), true, '窄屏「旅行路线」应单行显示')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".header-about")).display'), 'none', '窄屏隐藏次要的「关于我们」')
  // 移动端横滑轨道保留右侧渐隐，提示「还有更多」可滑动（UI/UX 改善）
  assert.ok((await evaluate('getComputedStyle(document.querySelector(".hero-rail-viewport")).maskImage')).includes('gradient'), '移动端横滑应有渐隐提示')
  await evaluate('document.querySelector(".hero").dispatchEvent(new KeyboardEvent("keydown",{key:"End",bubbles:true}))')
  await waitFor(`document.querySelector(".hero")?.dataset.activeSlide === ${JSON.stringify(lastScene)}`)
  // 在首屏其他区域横滑仍可切换
  await evaluate(`(()=>{const card=document.querySelector('.hero');card.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',isPrimary:true,pointerId:2,button:0,clientX:200,clientY:550,bubbles:true}));card.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',isPrimary:true,pointerId:2,button:0,clientX:80,clientY:550,bubbles:true}))})()`)
  await waitFor(`document.querySelector(".hero")?.dataset.activeSlide === ${JSON.stringify(firstScene)}`)
  await evaluate('new Promise(resolve=>setTimeout(resolve,500))')
  // 轮播默认静止（可访问性）；用户主动播放后按真实 8 秒计时切换，再点暂停即停止。
  await evaluate('document.querySelector(".hero").dispatchEvent(new PointerEvent("pointerenter",{pointerType:"mouse"}))')
  await evaluate('new Promise(resolve=>setTimeout(resolve,9000))')
  assert.equal(await evaluate('document.querySelector(".hero").dataset.activeSlide'), firstScene, '默认不应自动切换')
  assert.equal(await evaluate('document.querySelector(".hero-play").getAttribute("aria-label")'), '播放风景轮播')
  await evaluate('document.querySelector(".hero-play").click()')
  await waitFor(`document.querySelector(".hero")?.dataset.activeSlide === ${JSON.stringify(secondScene)}`)
  await waitFor('!document.querySelector(".hero-copy-enter-active,.hero-copy-leave-active")')
  await evaluate('document.querySelector(".hero-play").click()')
  const pausedScene = await evaluate('document.querySelector(".hero").dataset.activeSlide')
  await evaluate('new Promise(resolve=>setTimeout(resolve,9000))')
  assert.equal(await evaluate('document.querySelector(".hero").dataset.activeSlide'), pausedScene, '暂停后不应继续切换')
  assert.equal(await evaluate('document.querySelector(".hero-play").getAttribute("aria-label")'), '播放风景轮播')
  // 兜底模式不能改掉卡片本体的定位：.trip-card-face 原本是 absolute + inset:0，
  // 若被强制成 relative 会塌成 0 高，整张路线卡连带数据一起消失。
  await send('Page.navigate', { url: `${baseUrl}/?forceSquircle=1` }, sessionId)
  await waitFor('document.querySelector(".trip-card-face.sq-fallback")')
  await evaluate('new Promise(requestAnimationFrame)')
  const fallbackFace = await evaluate(`(()=>{const face=document.querySelector('.trip-card-face'),card=face.closest('.trip-card'),f=face.getBoundingClientRect(),c=card.getBoundingClientRect(),img=face.querySelector('img');return {position:getComputedStyle(face).position,h:Math.round(f.height),cardH:Math.round(c.height),imgH:img?Math.round(img.getBoundingClientRect().height):0}})()`)
  assert.equal(fallbackFace.position, 'absolute', '兜底模式下路线卡 face 应保持 absolute 定位')
  assert.ok(fallbackFace.h > 0 && Math.abs(fallbackFace.h - fallbackFace.cardH) <= 1, `兜底模式下路线卡不应塌高（face=${fallbackFace.h} card=${fallbackFace.cardH}）`)
  assert.ok(fallbackFace.imgH > 0, '兜底模式下路线卡封面图应可见')
  assert.deepEqual(errors, [])
  console.log('首页通过：头部（无咨询行程 + 关于我们弹层与焦点管理）、首屏（无主张区文字/CTA，沉浸式玻璃拟态夜景：香槟金引导线/进度线+柔光斑+风景轮播+播放/暂停）、七状态背景轮播、循环箭头、键盘、搜索（进详情日 / 首屏预览）、默认不自动播放与手动播放/暂停、无路线总览、路线锚点落点、吸顶切换点、同版式同尺寸路线卡、整卡可点无咨询链接、点名路线的三张带图笔记、纸色轻量页脚、grid 首屏、路线卡、手机横滑渐隐提示、320/375/390/768/1280布局和对应日期详情；无运行时异常。')
  console.log(`已保存7张桌面截图和移动端截图：${root}`)
} finally {
  ws?.close()
  if (chrome.exitCode === null) { const exited = new Promise(resolve => chrome.once('exit', resolve)); chrome.kill('SIGTERM'); await exited }
}
