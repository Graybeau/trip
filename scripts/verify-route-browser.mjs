import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp } from 'node:fs/promises'
import path from 'node:path'

import { resolveDevServerUrl } from './lib/dev-server-url.mjs'

// 首页轮播由 verify-home-browser.mjs 独立校验，本脚本专注真实路线详情。
// 未指定 TRIP_TEST_URL 时自动在 127.0.0.1 / [::1] / localhost 间探测（Vite 在 macOS 常只监听 [::1]）。
const baseUrl = await resolveDevServerUrl(process.env.TRIP_TEST_URL ?? process.env.HOME_URL)
const root = path.resolve('node_modules/.perf')
const profile = await mkdtemp(path.join(root, 'routes-'))
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { env: { ...process.env, TMPDIR: path.join(root, 'tmp') }, stdio: ['ignore', 'ignore', 'pipe'] })
let ws
try {
  const endpoint = await new Promise((resolve, reject) => {
    let log = ''
    const timer = setTimeout(() => reject(new Error(`Chrome 启动超时：${log.slice(-1200)}`)), 15000)
    chrome.stderr.on('data', chunk => {
      log += chunk
      const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/)
      if (match) { clearTimeout(timer); resolve(match[1]) }
    })
    chrome.once('error', reject)
    chrome.once('exit', code => { clearTimeout(timer); reject(new Error(`Chrome 提前退出 ${code}：${log.slice(-1200)}`)) })
  })
  ws = new WebSocket(endpoint)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true })
    ws.addEventListener('error', reject, { once: true })
  })
  let id = 0
  const pending = new Map()
  const errors = []
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data)
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails)
    if (!pending.has(message.id)) return
    const job = pending.get(message.id)
    pending.delete(message.id)
    clearTimeout(job.timer)
    if (message.error) job.reject(new Error(JSON.stringify(message.error)))
    else job.resolve(message.result)
  })
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const key = ++id
    const timer = setTimeout(() => { pending.delete(key); reject(new Error(`CDP 超时：${method}`)) }, 20000)
    pending.set(key, { resolve, reject, timer })
    ws.send(JSON.stringify({ id: key, method, params, ...(sessionId ? { sessionId } : {}) }))
  })
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails))
    return result.result.value
  }
  const waitFor = condition => evaluate(`new Promise((resolve,reject)=>{
    const check=()=>{if(${condition}){observer.disconnect();clearTimeout(timer);resolve(true)}};
    const observer=new MutationObserver(check);
    const timer=setTimeout(()=>{observer.disconnect();reject(new Error('页面条件等待超时'))},15000);
    observer.observe(document,{childList:true,subtree:true,attributes:true});check()
  })`)
  await send('Runtime.enable', {}, sessionId)
  await send('Page.enable', {}, sessionId)
  await send('Page.navigate', { url: `${baseUrl}/` }, sessionId)
  // 首页路线卡整卡可点：入口是标题上的 .trip-card-link（已无「看行程」按钮 .card-action）
  await waitFor('document.querySelector("#route-list .trip-card-link")')
  assert.equal(await evaluate('document.querySelector(".card-action") === null'), true, '路线卡不应再有「看行程」按钮')
  assert.equal(await evaluate('document.querySelector("#route-list .trip-card-link").getAttribute("href")'), '/trip/cangdong-12d')
  await evaluate('document.querySelector("#route-list .trip-card-link").click()')
  await waitFor('document.querySelectorAll(".day").length === 12')
  // TripNav（DS .nav）：章节按数据存在与否生成；藏东 12 日全量 7 个章节，且每个锚点都有对应区块
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".nav__links a")).map(el=>el.textContent.trim())'), ['总览', '行程', '手帐', '费用', '用车', 'FAQ', '提示'])
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".nav__links a")).filter(a=>!document.querySelector(a.getAttribute("href"))).map(a=>a.getAttribute("href"))'), [], '导航锚点都应有对应区块')
  assert.equal(await evaluate('document.querySelector("#elev") === null'), true, '海拔剖面不应再渲染')
  assert.equal(await evaluate('document.querySelector(".trip-page .hero .hero-actions") === null && document.querySelectorAll(".trip-page .hero .btn").length === 0'), true, '详情 Hero 不应再有「复制咨询信息 / 看 N 天行程」双 CTA')
  assert.equal(await evaluate('document.querySelector("#route") === null'), true, '路线区块不应再渲染')
  assert.equal(await evaluate('document.querySelector(".why-sec") === null'), true, '非常规时刻区块不应再渲染')
  assert.equal(await evaluate('document.querySelector(".nav").classList.contains("is-on")'), false, '首屏不应显示导航')
  assert.ok(await evaluate('document.querySelector(".nav").getBoundingClientRect().top < -20'), '导航初始应隐藏在视口上方')
  // 按首屏结束标记 #hero-end 计算「滚过首屏」，不写死像素（首屏高度随视口 / 内容变化，小视口下会超过 1200px）。
  // 导航显隐靠 IntersectionObserver：先把标记滚进视口中部再越过，模拟真实连续滚动；
  // 一步瞬移跳过视口时 IO 不会触发（标记从「视口下方」直接到「视口上方」，交叉状态始终为 false）。
  const scrollThroughHeroEnd = offset => evaluate(`(async()=>{const top=()=>document.querySelector('#hero-end').getBoundingClientRect().top+scrollY;const frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));scrollTo({top:Math.max(0,top()-innerHeight/2),behavior:'instant'});await frames();scrollTo({top:${offset},behavior:'instant'});await new Promise(r=>setTimeout(r,450))})()`)
  await scrollThroughHeroEnd('top()+200')
  assert.equal(await evaluate('document.querySelector(".nav").classList.contains("is-on")'), true, '滚过首屏后导航应出现')
  assert.ok(Math.abs(await evaluate('document.querySelector(".nav").getBoundingClientRect().top')) <= 1, '滚动后导航应吸附在顶部')
  await scrollThroughHeroEnd('0')
  assert.equal(await evaluate('document.querySelector(".nav").classList.contains("is-on")'), false, '回到首屏后导航应隐藏')
  assert.equal(await evaluate('document.querySelector("#d1 .day-toggle").getAttribute("aria-expanded")'), 'true', 'D1 应默认展开')
  assert.equal(await evaluate('document.querySelector("#d2 .day-toggle").getAttribute("aria-expanded")'), 'false', '其余日期应默认收起')
  assert.equal(await evaluate('document.querySelector("#d1 .day-previews") === null'), true)
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll("#d12 .day-previews .highlight-caption")).map(el=>el.textContent)'), ['理小路', '结斯沟'], 'D12 预览应与 cangdong-12d.json 的 highlights 一致')
  await evaluate('document.querySelector("#d2 .day-toggle").click()')
  assert.equal(await evaluate('document.querySelector("#d2 .day-toggle").getAttribute("aria-expanded")'), 'true')
  await evaluate(`Array.from(document.querySelectorAll('#d2 .day-panel .itinerary-highlight')).find(el=>el.textContent.includes('佛掌沙丘')).click()`)
  await waitFor('Array.from(document.querySelectorAll(".highlight-gallery")).some(d=>d.open)')
  assert.equal(await evaluate(`Array.from(document.querySelectorAll('.highlight-gallery')).find(d=>d.open).querySelectorAll('.gallery-thumbs button').length`), 3, '佛掌沙丘应有 3 张素材')
  await evaluate(`Array.from(document.querySelectorAll('.highlight-gallery')).find(d=>d.open).querySelector('.gallery-nav--next').click()`)
  // 大图有 gallery-fade 转场：切换瞬间新旧两张 .gallery-image 并存，以当前缩略图 + 转场结束后的唯一大图为准
  await waitFor(`(()=>{const d=Array.from(document.querySelectorAll('.highlight-gallery')).find(d=>d.open);return d && d.querySelectorAll('.gallery-stage .gallery-image').length===1})()`)
  assert.ok((await evaluate(`Array.from(document.querySelectorAll('.highlight-gallery')).find(d=>d.open).querySelector('.gallery-thumbs button.active img').getAttribute('src')`)).includes('foyu-camel'), '下一张应切换到骆驼素材（缩略图）')
  assert.ok((await evaluate(`Array.from(document.querySelectorAll('.highlight-gallery')).find(d=>d.open).querySelector('.gallery-stage .gallery-image').getAttribute('src')`)).includes('foyu-camel'), '下一张应切换到骆驼素材')
  await evaluate(`Array.from(document.querySelectorAll('.highlight-gallery')).find(d=>d.open).querySelector('.gallery-close').click()`)
  await waitFor('!Array.from(document.querySelectorAll(".highlight-gallery")).some(d=>d.open)')
  // 底栏「二维码」：单独弹层只出详情页二维码图（origin+pathname，不展示链接文字）+ 保存图片；本地地址给出提示
  await scrollThroughHeroEnd('top()+200')
  assert.equal(await evaluate('document.querySelectorAll(".bb-actions .bb-cta").length'), 1, '咨询主按钮应保持唯一')
  await evaluate('document.querySelector(".bb-qr").click()')
  await waitFor('document.querySelector(".qr-dialog").open && document.querySelector(".qr-dialog .qr-image, .qr-dialog [role=alert]")')
  assert.equal(await evaluate('document.querySelector(".qr-dialog [role=alert]")?.textContent ?? null'), null, '二维码不应生成失败')
  await evaluate('document.querySelector(".qr-dialog .qr-image").decode()')
  const qrState = await evaluate(`(()=>{const d=document.querySelector('.qr-dialog');const img=d.querySelector('.qr-image');const save=d.querySelector('.poster-save');return {urlEl:!!d.querySelector('.qr-url'),hasUrlText:d.textContent.includes(location.host+location.pathname),warn:!!d.querySelector('.poster-warn'),w:img.naturalWidth,h:img.naturalHeight,href:save.getAttribute('href'),download:save.getAttribute('download'),posterOpen:document.querySelector('.poster-dialog:not(.qr-dialog)').open}})()`)
  assert.equal(qrState.urlEl, false, '二维码弹层不应有短网址元素')
  assert.equal(qrState.hasUrlText, false, '二维码弹层不应展示链接地址')
  assert.equal(qrState.warn, true, '本地地址应提示手机扫码打不开')
  assert.deepEqual([qrState.w, qrState.h], [960, 960], '二维码图应为 960×960（不含网址文字）')
  assert.ok(qrState.href?.startsWith('blob:'), '保存图片应指向生成的 blob')
  assert.equal(qrState.download, 'cangdong-12d-qrcode.png')
  assert.equal(qrState.posterOpen, false, '二维码按钮不应打开整张海报')
  await evaluate('document.querySelector(".qr-dialog .poster-close").click()')
  await waitFor('!document.querySelector(".qr-dialog").open')
  await scrollThroughHeroEnd('0')
  const navigate = async target => evaluate(`(async()=>{
    const router=document.querySelector('#app').__vue_app__.config.globalProperties.$router;
    await router.push(${JSON.stringify(target)});await new Promise(requestAnimationFrame);
    return {path:location.pathname,title:document.title,days:document.querySelectorAll('.day').length,body:document.body.innerText}
  })()`)
  for (const target of ['/trip/not-entered', '/trip/toString', '/trip/not-entered/nested']) {
    const result = await navigate(target)
    assert.equal(result.path, target)
    assert.equal(result.days, 0)
    assert.ok(result.body.includes('路线不存在或尚未录入'))
    assert.ok(!result.body.includes('南迦巴瓦'))
    assert.ok(result.title.includes('路线不存在'))
  }
  const restored = await navigate('/trip/cangdong-12d')
  assert.equal(restored.days, 12)
  assert.ok(restored.title.includes('藏东秘境'))
  assert.equal(await evaluate('document.querySelector("#d2 .day-toggle").getAttribute("aria-expanded")'), 'false')
  assert.equal(await evaluate('document.querySelector("#d1 .day-toggle").getAttribute("aria-expanded")'), 'true')
  assert.equal((await navigate('/trip/藏东川藏中线穿越12日.html')).path, '/trip/cangdong-12d')
  for (const width of [390, 1280]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 600 }, sessionId)
    await evaluate('new Promise(requestAnimationFrame)')
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), true)
    assert.ok(await evaluate('document.querySelector(".bb-actions").getBoundingClientRect().right <= innerWidth + 1'), `${width} 宽下底栏按钮不应溢出`)
  }
  assert.deepEqual(errors, [])
  console.log('详情回归通过：首页入口、12天内容、景点预览、独立展开、底栏二维码、未知路线、折叠复位、历史链接和390/1280布局。')
} finally {
  ws?.close()
  if (chrome.exitCode === null) {
    const exited = new Promise(resolve => chrome.once('exit', resolve))
    chrome.kill('SIGTERM')
    await exited
  }
}
