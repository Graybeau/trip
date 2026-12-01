import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp } from 'node:fs/promises'
import path from 'node:path'

import { resolveDevServerUrl } from './lib/dev-server-url.mjs'

// /ui-kit 组件库接入验收页的无头回归：验证 shadcn 交互原语与 React Bits 轻量动效，
// 并确认新增路由没有破坏首页 / 详情页。HOME_URL 可覆盖端口（与其它 browser 脚本一致）。
const baseUrl = await resolveDevServerUrl(process.env.HOME_URL ?? process.env.TRIP_TEST_URL)
const root = path.resolve('node_modules/.perf')
const profile = await mkdtemp(path.join(root, 'uikit-'))
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
let ws
try {
  const endpoint = await new Promise((resolve, reject) => {
    let log = ''
    const timer = setTimeout(() => reject(new Error(`Chrome 启动超时：${log.slice(-600)}`)), 15000)
    chrome.stderr.on('data', chunk => { log += chunk; const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/); if (match) { clearTimeout(timer); resolve(match[1]) } })
    chrome.once('error', reject)
    chrome.once('exit', code => { clearTimeout(timer); reject(new Error(`Chrome 提前退出 ${code}：${log.slice(-600)}`)) })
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
    const job = pending.get(message.id); pending.delete(message.id)
    message.error ? job.reject(new Error(JSON.stringify(message.error))) : job.resolve(message.result)
  })
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const key = ++id
    pending.set(key, { resolve, reject })
    ws.send(JSON.stringify({ id: key, method, params, ...(sessionId ? { sessionId } : {}) }))
  })
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails))
    return result.result.value
  }
  const waitFor = condition => evaluate(`new Promise((resolve,reject)=>{let frame;const timer=setTimeout(()=>{cancelAnimationFrame(frame);reject(new Error('等待超时：'+${JSON.stringify(condition)}))},15000);const check=()=>{if(${condition}){clearTimeout(timer);resolve(true)}else frame=requestAnimationFrame(check)};check()})`)
  await send('Runtime.enable', {}, sessionId)
  await send('Page.enable', {}, sessionId)
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId)
  await send('Page.navigate', { url: `${baseUrl}/ui-kit` }, sessionId)
  await waitFor('document.querySelector(".ui-kit-title")')

  assert.equal(await evaluate('document.querySelectorAll(".ui-panel").length'), 15, '应有 15 个组件面板（6 交互底座 + 9 React Bits 适配）')
  assert.ok(await evaluate('document.querySelector(\'[data-slot="animated-content"]\') !== null'), 'AnimatedContent 应渲染并带 data-slot')
  for (const [slot, label] of [['specular-button', 'SpecularButton'], ['reflective-card', 'ReflectiveCard'], ['profile-card', 'ProfileCard'], ['accordion-gallery', 'AccordionGallery'], ['flex-carousel', 'FlexCarousel'], ['chroma-grid', 'ChromaGrid']]) {
    assert.ok(await evaluate(`document.querySelector('[data-slot="${slot}"]') !== null`), `${label} 应渲染`)
  }
  assert.ok(await evaluate('document.querySelector(".rb-gooey-nav__indicator") !== null'), 'GooeyNavIndicator 应渲染')
  // RefineFrame：马赛克画布 + 状态 chip + 阶段属性
  const refineCount = await evaluate('document.querySelectorAll(".ui-panel [data-status] canvas").length')
  assert.ok(refineCount >= 2, 'RefineFrame 应渲染马赛克画布')
  assert.ok(await evaluate('document.querySelector(".ui-panel .rb-refine-chip") !== null'), 'RefineFrame 应显示状态 chip')

  // ChromaGrid：静止灰度，鼠标悬浮后聚光跟随恢复颜色（官方 mask 算法）
  await evaluate('document.querySelector("[data-slot=chroma-grid]").scrollIntoView({block:"center"})')
  await evaluate('new Promise(r=>setTimeout(r,150))')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".rb-chroma-grid__gray")).filter'), 'grayscale(1)', 'ChromaGrid 静止应为灰度')
  await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
  const chromaCard = await evaluate('(()=>{const r=document.querySelector(".rb-chroma-grid__card").getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()')
  await evaluate(`(()=>{const g=document.querySelector('[data-slot=chroma-grid]');g.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:${chromaCard.x},clientY:${chromaCard.y},pointerType:'mouse'}))})()`)
  await waitFor('parseFloat(getComputedStyle(document.querySelector(".rb-chroma-grid__color")).opacity) > 0.3')
  assert.ok(await evaluate('getComputedStyle(document.querySelector(".rb-chroma-grid__color")).maskImage.includes("radial-gradient")'), 'ChromaGrid 彩色层应用径向遮罩')
  assert.ok(await evaluate('parseFloat(document.querySelector("[data-slot=chroma-grid]").style.getPropertyValue("--chroma-power")) > 0.3'), '聚光 power 应随鼠标升高')
  assert.ok(await evaluate('document.querySelector("[data-slot=input]") !== null'), 'Input 应渲染')
  assert.ok(await evaluate('document.querySelector("[data-slot=textarea]") !== null'), 'Textarea 应渲染')
  assert.ok(await evaluate('document.querySelector("[data-slot=checkbox]") !== null'), 'Checkbox 应渲染')
  assert.ok(await evaluate('document.querySelector("[data-slot=select-trigger]") !== null'), 'Select 应渲染')
  assert.ok(await evaluate('document.querySelector("[data-slot=accordion-trigger]") !== null'), 'Accordion 应渲染')
  assert.ok(await evaluate('document.querySelector("[data-slot=number-ticker]") !== null'), 'NumberTicker 应渲染')
  assert.ok(await evaluate('document.querySelector("[data-slot=text-reveal] .rb-text-reveal__unit") !== null'), 'TextReveal 应切分文字')
  assert.ok(await evaluate('document.querySelector(".ui-kit-title").textContent.includes("组件库接入验收")'), '文案应完整')

  // 表单交互：受控输入后用原生 setter 派发 input（与首页搜索用例一致）
  await evaluate(`(()=>{const input=document.querySelector('[data-slot=input]');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(input,'张');input.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await waitFor('document.querySelector("[role=alert]") !== null')
  // Select 键盘原语：打开后应有 3 项
  await evaluate('document.querySelector("[data-slot=select-trigger]").click()')
  await waitFor('document.querySelector("[data-slot=select-content]") !== null')
  assert.equal(await evaluate('document.querySelectorAll("[data-slot=select-item]").length'), 3, 'Select 应有 3 项')
  await evaluate('document.body.click()')
  // Popover
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("打开 Popover")).click()')
  await waitFor('document.querySelector("[data-slot=popover-content]") !== null')
  await evaluate('document.body.click()')
  // Sheet 抽屉 + 遮罩
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("打开抽屉")).click()')
  await waitFor('document.querySelector("[data-slot=sheet-content]") !== null')
  assert.ok(await evaluate('document.querySelector("[data-slot=sheet-overlay]") !== null'), 'Sheet 应有遮罩')
  await evaluate('document.querySelector("[data-slot=sheet-close]").click()')
  await waitFor('document.querySelector("[data-slot=sheet-content]") === null')
  // Accordion 单开
  await evaluate('document.querySelectorAll("[data-slot=accordion-trigger]")[1].click()')
  await waitFor('document.querySelectorAll("[data-slot=accordion-trigger][data-state=open]").length === 1')
  // NumberTicker rAF 终值
  await new Promise(resolve => setTimeout(resolve, 1200))
  assert.equal(await evaluate('document.querySelector("[data-slot=number-ticker]").textContent'), '¥12,880', 'NumberTicker 应落到终值')

  // reduced-motion：数字直接终值、文字入场关闭
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId)
  await send('Page.navigate', { url: `${baseUrl}/ui-kit` }, sessionId)
  await waitFor('document.querySelector("[data-slot=number-ticker]")')
  assert.equal(await evaluate('document.querySelector("[data-slot=number-ticker]").textContent'), '¥12,880', 'reduced-motion 下应直接终值')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".rb-text-reveal__unit")).animationName'), 'none', 'reduced-motion 下禁用动画')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".rb-profile-card")).transform'), 'none', 'reduced-motion 下 ProfileCard 不应倾斜')

  // 新增路由未破坏首页 / 详情页
  await send('Emulation.setEmulatedMedia', { features: [] }, sessionId)
  await send('Page.navigate', { url: `${baseUrl}/` }, sessionId)
  await waitFor('document.querySelector("#hero-title") && document.querySelector(".trip-card-face")')
  assert.equal(await evaluate('document.querySelector(".hero") !== null'), true, '首页应仍正常渲染')
  await send('Page.navigate', { url: `${baseUrl}/cd1` }, sessionId)
  await waitFor('document.querySelector(".trip-hero__price .hero-price__num")')

  assert.deepEqual(errors, [], `不应有运行时异常：${JSON.stringify(errors)}`)
  console.log('组件库回归通过：shadcn 表单 / 选择 / 浮层 / 抽屉 / 手风琴原语、React Bits NumberTicker 终值与 reduced-motion 门禁，首页与详情页不受影响。')
} finally {
  ws?.close()
  if (chrome.exitCode === null) { const exited = new Promise(resolve => chrome.once('exit', resolve)); chrome.kill('SIGTERM'); await exited }
}
