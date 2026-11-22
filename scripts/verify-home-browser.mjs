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
  // 首屏：路线主张只保留眉题 / 标题 / 一句话，事实条与主 CTA 已移除；保留足够呼吸感
  const claim = await evaluate('document.querySelector("#hero-title").textContent')
  for (const text of ['藏东秘境', '川藏中线']) assert.ok(claim.includes(text), `首屏应包含 ${text}`)
  assert.equal(await evaluate('document.querySelector(".hero-actions,.hero-facts,.hero-cta,.hero-copy .btn") === null'), true, '首屏不应再有事实条、主 CTA 或旧按钮组')
  assert.equal(await evaluate('document.querySelector(".hero-eyebrow") !== null && document.querySelector(".hero-lede") !== null'), true, '首屏应保留路线眉题与引导语')
  assert.ok(await evaluate('parseFloat(getComputedStyle(document.querySelector(".hero-content")).columnGap) >= 48'), '主张区与轮播区应保留足够横向呼吸')
  // 照片在首屏盒底边干净收口
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".hero")).overflow'), 'hidden')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".hero"),"::after").content'), 'none')
  // H-P0-10：main 可编程聚焦，hero 不再同时有 aria-label 与 aria-labelledby
  assert.equal(await evaluate('document.querySelector("main").getAttribute("tabindex")'), '-1')
  assert.equal(await evaluate('document.querySelector(".hero").hasAttribute("aria-label")'), false)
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
  // 路线类别切换：全部（默认 4 张）/ 进藏（藏东 A+B 合 1 张）/ 冬游西藏（措美+库拉岗日+珠峰 3 张）
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".category-tab")).map(b=>b.textContent.trim())'), ['全部', '进藏', '冬游西藏'], '应有全部 / 进藏 / 冬游西藏三个类别 tab')
  assert.equal(await evaluate('document.querySelector(".category-tab.is-active").textContent.trim()'), '全部', '默认展示全部')
  assert.equal(await evaluate('document.querySelectorAll(".trip-card").length'), 4, '全部应展示 4 张真实路线卡')
  await evaluate('Array.from(document.querySelectorAll(".category-tab")).find(b=>b.textContent.trim()==="进藏").click()')
  await waitFor('document.querySelectorAll(".trip-card").length===1')
  assert.ok((await evaluate('document.querySelector(".trip-card h3").textContent')).includes('藏东'), '进藏只展示藏东（A/B 合一张）')
  await evaluate('Array.from(document.querySelectorAll(".category-tab")).find(b=>b.textContent.trim()==="冬游西藏").click()')
  await waitFor('document.querySelectorAll(".trip-card").length===3')
  assert.equal(await evaluate('document.querySelector(".winter-empty") === null'), true, '冬游西藏应有 3 张真实路线卡，不再显示空态')
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".trip-card h3")).map(h=>h.textContent.trim())'), ['藏南措美 · 古如拉措轻越野', '藏南措美 · 库拉岗日轻越野', '珠峰环线 · 喜马拉雅 9 日'], '冬游西藏应为措美 / 库拉岗日 / 珠峰三条')
  await evaluate('Array.from(document.querySelectorAll(".category-tab")).find(b=>b.textContent.trim()==="全部").click()')
  await waitFor('document.querySelectorAll(".trip-card").length===4')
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
  assert.ok((await evaluate('document.querySelector(".scene-action").textContent')).includes('看 D'), '风景动作应写明「看 Dn 安排」')
  // 当前风景用赭红左边线归属到轮播区，与「接下来」形成层级（UI/UX 改善）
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
    const layout = await evaluate(`(()=>{const b=s=>document.querySelector(s).getBoundingClientRect();return {noOverflow:document.documentElement.scrollWidth<=innerWidth+1,headerBottom:b('.site-header').bottom,titleTop:b('.hero-copy').top,cardsBottom:b('.hero-copy').bottom,controlsTop:b('.hero-bottom').top,titleRight:b('#hero-title').right,width:innerWidth}})()`)
    assert.ok(layout.noOverflow, `${width}px 不应横向溢出`)
    assert.ok(layout.titleTop > layout.headerBottom, `${width}px 标题不能与导航重叠`)
    assert.ok(layout.cardsBottom < layout.controlsTop, `${width}px 主张区不能与底栏重叠`)
    if (width === 390) {
      await screenshot('home-mobile')
      // 窄屏卡片：封面图底与眉标之间只留正常内边距，不应有大块空白横条
      const gap = await evaluate(`(()=>{const c=[...document.querySelectorAll('.trip-card')].find(x=>x.textContent.includes('珠峰')),m=c.querySelector('.trip-card-media').getBoundingClientRect(),e=c.querySelector('.trip-card-eyebrow').getBoundingClientRect();return Math.round(e.top-m.bottom)})()`)
      assert.ok(gap >= 0 && gap <= 24, `窄屏封面图与眉标间距应≤24px，实际 ${gap}`)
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
  await evaluate(`(()=>{const card=document.querySelector('.hero-copy');card.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',isPrimary:true,pointerId:2,button:0,clientX:200,clientY:550,bubbles:true}));card.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',isPrimary:true,pointerId:2,button:0,clientX:80,clientY:550,bubbles:true}))})()`)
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
  assert.ok((await evaluate('document.querySelector(".scene-action").getAttribute("href")')).endsWith(`#${sceneIndex[1].dayId}`))
  await evaluate('document.querySelector(".hero-play").click()')
  const pausedScene = await evaluate('document.querySelector(".hero").dataset.activeSlide')
  await evaluate('new Promise(resolve=>setTimeout(resolve,9000))')
  assert.equal(await evaluate('document.querySelector(".hero").dataset.activeSlide'), pausedScene, '暂停后不应继续切换')
  assert.equal(await evaluate('document.querySelector(".hero-play").getAttribute("aria-label")'), '播放风景轮播')
  await evaluate('document.querySelector(".scene-action").click()')
  await waitFor('document.querySelectorAll(".day").length===12')
  assert.equal(await evaluate('location.hash'), `#${sceneIndex[1].dayId}`)
  assert.equal(await evaluate('document.querySelector("#d12 .day-previews .highlight-caption").textContent.trim()'), '结斯沟')
  assert.deepEqual(errors, [])
  console.log('首页通过：头部（无咨询行程 + 关于我们弹层与焦点管理）、首屏（眉题+标题+一句话，无事实条/主 CTA/向下探索，留白更宽松，当前风景赭红引导线、风景小卡、照片在首屏底边收口、播放/暂停按钮）、七状态背景轮播、循环箭头、键盘、搜索（进详情日 / 首屏预览）、默认不自动播放与手动播放/暂停、无路线总览、路线锚点落点、吸顶切换点、同版式同尺寸路线卡、整卡可点无咨询链接、点名路线的三张带图笔记、纸色轻量页脚、grid 首屏、路线卡、手机横滑渐隐提示、320/375/390/768/1280布局和对应日期详情；无运行时异常。')
  console.log(`已保存7张桌面截图和移动端截图：${root}`)
} finally {
  ws?.close()
  if (chrome.exitCode === null) { const exited = new Promise(resolve => chrome.once('exit', resolve)); chrome.kill('SIGTERM'); await exited }
}
