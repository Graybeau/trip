import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { resolveDevServerUrl } from './lib/dev-server-url.mjs'
import { checkHeroCarousel } from './lib/hero-carousel-checks.mjs'

// 首页轮播由 verify-home-browser.mjs 独立校验，本脚本专注真实路线详情。
// 未指定 TRIP_TEST_URL 时自动在 127.0.0.1 / [::1] / localhost 间探测（Vite 在 macOS 常只监听 [::1]）。
const baseUrl = await resolveDevServerUrl(process.env.TRIP_TEST_URL ?? process.env.HOME_URL)
// 活动层是否开启由数据开关决定，回归断言跟随数据，不在脚本里写死
const flashDemoEnabled = /\benabled\s*:\s*true\b/.test(readFileSync(path.resolve('src/data/flashDemo.ts'), 'utf8'))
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
  assert.equal(await evaluate('document.querySelector("#route-list .trip-card-link").getAttribute("href")'), '/cd1', '站内卡片链接应为短码，不暴露 slug')
  await evaluate('document.querySelector("#route-list .trip-card-link").click()')
  await waitFor('document.querySelectorAll(".day").length === 12')
  // 活动层（视觉占位演示）：由 flashDemo.enabled 决定是否渲染。关闭时信息层直接轻压轮播底边。
  const flashDemo = await evaluate(`(()=>{const s=document.querySelector('.flash-demo'),cd=s?.querySelector('.flash-demo__countdown b');const car=document.querySelector('.trip-hero .hero-carousel'),card=document.querySelector('.trip-hero__card');const main=s?.querySelector('.flash-demo__main');const mb=main?.getBoundingClientRect(),cb=car?.getBoundingClientRect(),ct=card?.getBoundingClientRect();const y=el=>Math.round(el+scrollY),note=s?.querySelector('.flash-demo__note'),nb=note?.getBoundingClientRect();return !!s?{mainFullWidth:Math.abs(mb.left)<=1&&Math.abs(innerWidth-mb.right)<=1,atImageBottom:Math.abs(y(mb.top)-y(cb.bottom))<=2,cardOverlaps:y(ct.top)<y(mb.bottom)-8&&y(ct.top)>y(mb.bottom)-40,noStore:!s.querySelector('.flash-demo__store'),noteHidden:!!nb&&nb.width<=1&&nb.height<=1,tag:s.querySelector('.flash-demo__tag')?.textContent.trim(),note:note?.textContent,countdown:cd?.textContent}:null})()`)
  if (flashDemoEnabled) {
    assert.ok(flashDemo && flashDemo.mainFullWidth, '开启时红橙秒杀券应撑满内容容器宽度，两侧不留 .wrap 空带')
    assert.ok(flashDemo.atImageBottom, '开启时红橙秒杀券应贴住轮播图底边')
    assert.ok(flashDemo.cardOverlaps, '开启时信息层应反压红橙券下缘')
    assert.ok(flashDemo.noStore, '不应出现满减券条')
    assert.ok(flashDemo.noteHidden, '演示标记不应出现在视觉上，只能供读屏读取')
    assert.ok(flashDemo.tag && /演示|DEMO/i.test(flashDemo.tag) && /非真实报价|not a real quote/i.test(flashDemo.note), '活动板块必须明确标注为演示、非真实报价')
    assert.ok(/^\d{2}:\d{2}:\d{2}$/.test(flashDemo.countdown), '活动板块应有倒计时')
    await new Promise(r => setTimeout(r, 1200))
    assert.notEqual(await evaluate(`document.querySelector('.flash-demo__countdown b')?.textContent`), flashDemo.countdown, '活动倒计时应逐秒递减')
  } else {
    assert.equal(flashDemo, null, 'flashDemo.enabled=false 时不应渲染活动层卡片')
    const seam = await evaluate(`(()=>{const car=document.querySelector('.trip-hero .hero-carousel'),card=document.querySelector('.trip-hero__card');return Math.round(car.getBoundingClientRect().bottom-card.getBoundingClientRect().top)})()`)
    assert.ok(seam >= 16 && seam <= 24, `活动层关闭时信息层应直接轻压轮播底边 24/16（实际 ${seam}）`)
  }
  // 用户明确：鼠标悬浮时图片不要变大。详情页所有 hover/focus-within 图片放大规则都禁止。
  const detailImgZoomRules = await evaluate(`(()=>{
    const rules=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}});
    return rules.filter(r=>r.selectorText&&/hover|focus-within/.test(r.selectorText)&&/img/.test(r.selectorText)&&/scale\\(/.test(r.style?.transform||'')).map(r=>r.selectorText);
  })()`)
  assert.deepEqual(detailImgZoomRules, [], `详情页卡片 hover 不应有图片放大规则（实际：${detailImgZoomRules.join('; ')}）`)
  // 行程外卡不可使用胶囊圆角；手机端摘要占足宽度，缩略图不可被长文字撑高。
  for (const width of [320, 375, 390, 640, 641, 768, 1280]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width <= 640 }, sessionId)
    const layout = await evaluate(`(() => {
      const card = document.querySelector('.itinerary-card')
      const bounds = card.getBoundingClientRect()
      const heading = document.querySelector('#days .days-heading')
      const wrap = document.querySelector('#days .wrap')
      const wrapStyle = getComputedStyle(wrap)
      const headingToggle = heading.querySelector(':scope > .itinerary-toggle-all')
      const toggle = card.querySelector('#d1 .day-toggle').getBoundingClientRect()
      const thumbnail = card.querySelector('#d1 .day-panel .has-photo .highlight-visual').getBoundingClientRect()
      const preview = card.querySelector('.day:not(.is-expanded) .day-previews .highlight-visual').getBoundingClientRect()
      return {
        radius: getComputedStyle(card).borderRadius,
        toggleBesideTitle: !!headingToggle && !card.querySelector('.itinerary-toggle-all') && !document.querySelector('.itinerary-heading'),
        toggleRightAligned: Math.abs(headingToggle.getBoundingClientRect().right - (wrap.getBoundingClientRect().right - parseFloat(wrapStyle.paddingRight))) < 1,
        cardStartsWithDay: card.firstElementChild.tagName === 'H3' && card.firstElementChild.nextElementSibling.classList.contains('day'),
        fits: bounds.left >= 0 && bounds.right <= innerWidth && card.scrollWidth <= card.clientWidth + 1,
        titleHasNoMeta: card.querySelector('#d1 .day-meta') === null,
        touchHeight: toggle.height,
        squareThumbnail: thumbnail.width > 0 && Math.abs(thumbnail.width - thumbnail.height) < 1,
        previewRatio: preview.width / preview.height,
      }
    })()`)
    // 玻璃拟态全站化后行程面板用规范 card 圆角 24px（原纸感 12px）
    assert.equal(layout.radius, '24px', `${width}px 行程面板保持玻璃卡片圆角 24px`)
    // 独立卡片/面板继续用 squircle；首屏信息层是连续内容底座，边角由首屏测试单独校验。
    const cornerStates = await evaluate(`(()=>['.itinerary-card','.cost-panel','.refund-card','.trip-faq','.tip','.route-variant__item','.car','.itinerary-highlight','.highlight-visual','.story-figure','.day-badge'].map(s=>{const el=document.querySelector(s);return el?[s,getComputedStyle(el).cornerShape]:null}).filter(Boolean))()`)
    const wrongCorners = cornerStates.filter(([, value]) => value !== 'superellipse(2)')
    assert.ok(cornerStates.length >= 6 && wrongCorners.length === 0, `${width}px 详情独立卡片应为连续曲率 squircle(superellipse(2))（异常：${JSON.stringify(wrongCorners)}）`)
    // 天数跳转条设计成与行程卡一致的玻璃卡片（用户要求：不再用单独实色块）：
    // 玻璃填充 8% 白 + backdrop-blur + 圆角 + 连续曲率，色调与右侧行程卡统一。
    if (width >= 1100) {
      const jumpCard = await evaluate(`(()=>{const cs=getComputedStyle(document.querySelector('.day-jump'));return {bg:cs.backgroundColor,filter:cs.backdropFilter,radius:cs.borderTopLeftRadius,corner:cs.cornerShape,shadow:cs.boxShadow}})()`)
      assert.ok(jumpCard.bg === 'rgba(255, 255, 255, 0.08)', `${width}px 天数跳转条应为玻璃填充（实际 ${jumpCard.bg}）`)
      assert.ok(jumpCard.filter.includes('blur('), `${width}px 天数跳转条应有 backdrop-blur（实际 ${jumpCard.filter}）`)
      assert.ok(jumpCard.radius === '24px', `${width}px 天数跳转条应有 24px 圆角（实际 ${jumpCard.radius}）`)
      assert.ok(jumpCard.shadow !== 'none', `${width}px 天数跳转条应有玻璃卡片阴影`)
      assert.ok(jumpCard.corner === 'superellipse(2)', `${width}px 天数跳转条应为连续曲率 squircle（实际 ${jumpCard.corner}）`)
    }
    assert.ok(layout.toggleBesideTitle && layout.toggleRightAligned && layout.cardStartsWithDay, `${width}px 全部展开按钮在标题行、与内容区右缘对齐，卡片从首日开始`)
    assert.ok(layout.fits, `${width}px 行程面板不溢出`)
    assert.equal(layout.titleHasNoMeta, true, `${width}px 日期卡不应显示海拔/住宿/关键词 meta 小字`)
    if (width <= 640) assert.ok(layout.touchHeight >= 44, `${width}px 展开按钮至少 44px 可点击高度`)
    assert.ok(layout.squareThumbnail, `${width}px 展开态缩略图不被长文字拉伸`)
    assert.ok(Math.abs(layout.previewRatio - (width < 900 ? 3 / 2 : 4 / 3)) < 0.02, `${width}px 收起态缩略图保持比例`)
  }
  // 时间线图标：景点（sight）用本地雪山图标，其余节点仍用各自图标（交通=bus、住宿=hotel）
  assert.deepEqual(await evaluate(`(()=>{const e=[...document.querySelectorAll('#d2 .day-panel .timeline-event')].find(el=>el.querySelector('.timeline-title')?.textContent.trim()==='景点');const car=[...document.querySelectorAll('#d2 .day-panel .timeline-event')].find(el=>el.querySelector('.timeline-icon.is-car'));return {sight:e?.querySelector('.timeline-icon img')?.getAttribute('src'),car:car?.querySelector('.timeline-icon img')?.getAttribute('src')}})()`), {
    sight: '/assets/img/icons/trip-sight.png',
    car: 'https://lf3-static.bytednsdoc.com/obj/eden-cn/zljybvzly_lcpahu_lmps_shjvs/ljhwZthlaukjlkulzlp/img/common/trip/trip-bus.png',
  }, '景点节点应使用本地雪山图标，交通节点仍用巴士图标')
  assert.equal(await evaluate(`(async()=>{const r=await fetch('/assets/img/icons/trip-sight.png');return r.ok})()`), true, '景点图标资源应可访问')
  // 每个时间线节点都要有可见的类型标题（集合 / 用车 / 景点 / 体验 / 住宿 / 餐饮 / 散团）。
  // 标题不能再被 sr-only 视觉隐藏——用户要求节点带 title；同时校验图标与标题首行垂直居中。
  // 「当日安排」节点已按用户要求移除，所有行程都不应再出现。
  assert.equal(await evaluate(`[...document.querySelectorAll('#d1 .day-panel .timeline-title')].every(el=>el.textContent.trim()!=='当日安排')`), true, '时间线不应再有「当日安排」节点')
  assert.equal(await evaluate(`(()=>{
    const events=[...document.querySelectorAll('#d1 .day-panel .timeline-event')];
    if(!events.length) return false;
    return events.every(el=>{
      const h=el.querySelector('.timeline-title');
      if(!h||!h.textContent.trim()) return false;
      const cs=getComputedStyle(h),r=h.getBoundingClientRect();
      const hidden=cs.position==='absolute'&&parseFloat(cs.width)<=1&&parseFloat(cs.height)<=1;
      if(hidden||r.width<=0||r.height<=0) return false;
      const icon=el.querySelector('.timeline-icon').getBoundingClientRect();
      return Math.abs((icon.top+icon.height/2)-(r.top+r.height/2))<=2;
    });
  })()`), true, '时间线所有节点应有可见标题，且图标与标题首行垂直居中')
  // 展开态是行程卡内的连续内容：不另起带分隔线/底色的内层面板；末节点虚线延续到底；底部留白收敛
  const panelLayer = await evaluate(`(()=>{
    const panel=document.querySelector('#d1 .day-panel'),ps=getComputedStyle(panel);
    const last=document.querySelector('#d1 .timeline-event:last-child'),ls=getComputedStyle(last,'::before');
    const card=getComputedStyle(document.querySelector('.itinerary-card'));
    return {border:ps.borderTopWidth,bg:ps.backgroundColor,padTop:parseFloat(ps.paddingTop),
      lineDisplay:ls.display,lineBottom:ls.bottom,cardPadBottom:parseFloat(card.paddingBottom)}
  })()`)
  assert.equal(panelLayer.border, '0px', '展开态时间线不应再有顶部分隔线')
  assert.equal(panelLayer.bg, 'rgba(0, 0, 0, 0)', '展开态时间线不应有独立底色')
  assert.ok(panelLayer.padTop <= 12, `展开态时间线上边距应收敛（实际 ${panelLayer.padTop}）`)
  assert.notEqual(panelLayer.lineDisplay, 'none', '末节点虚线应延续到底，不留空档')
  assert.equal(panelLayer.lineBottom, '0px', '末节点虚线应止于内容底部（实际 bottom=${panelLayer.lineBottom}）')
  assert.ok(panelLayer.cardPadBottom <= 20, `行程卡底部留白应收敛（实际 ${panelLayer.cardPadBottom}）`)
  // B 线 D3 达瓦神山：用户提供 8 张实拍，封面（第 1 张新图）+ 图库 8 张，图片资源可访问，图库可翻页
  await send('Page.navigate', { url: `${baseUrl}/trip/cangdong-12d-b` }, sessionId)
  await waitFor('document.querySelectorAll(".day").length === 12')
  const dawa = await evaluate(`(()=>{
    const d3=document.querySelector('#d3');
    if(!d3) return null;
    const card=[...d3.querySelectorAll('.day-panel .timeline-event .itinerary-highlight')].filter(el=>el.querySelector('h5')?.textContent.trim()==='达瓦神山').find(el=>el.querySelector('img'));
    if(!card) return null;
    const img=card.querySelector('.highlight-visual img');
    return {src:img?.getAttribute('src'),alt:img?.getAttribute('alt'),clickable:card.classList.contains('is-clickable')};
  })()`)
  assert.ok(dawa, 'B 线 D3 应渲染达瓦神山景点卡')
  assert.ok(dawa.src.startsWith('https://static.aboutmeking.cn/common/linshi/dawashenshan/') && dawa.src.includes('%E8%B0%A8%E4%BB%A5%E6%AD%A4%E7%AF%87') && dawa.src.endsWith('_0.jpg'), '达瓦神山封面应直接用指定的原始图片链接（新加的第 1 张）')
  assert.ok(dawa.alt?.includes('达瓦神山'), '达瓦神山封面应有描述性 alt')
  assert.equal(dawa.clickable, true, '达瓦神山卡片应可点开图库')
  await evaluate(`(()=>{const d3=document.querySelector('#d3');[...d3.querySelectorAll('.day-panel .timeline-event .itinerary-highlight')].filter(el=>el.querySelector('h5')?.textContent.trim()==='达瓦神山').find(el=>el.querySelector('img')).click()})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 8, '达瓦神山图库应有 8 张缩略图')
  assert.equal(await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")'), dawa.src, '图库第一张应与卡片封面一致')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // B 线 D3 调整：景点只保留达瓦神山；龙灯草原 / 卡萨湖已移除
  assert.deepEqual(await evaluate(`(()=>{const names=n=>{const day=document.querySelector('#'+n);const node=[...day.querySelectorAll('.day-panel .timeline-event')].find(el=>el.querySelector('.timeline-title')?.textContent.trim()==='景点');return node?[...node.querySelectorAll('.timeline-highlights h5')].map(el=>el.textContent.trim()):null};return names('d3')})()`), ['达瓦神山'], 'B 线 D3 景点节点应只含达瓦神山')
  assert.equal(await evaluate(`[...document.querySelectorAll('#d3 .day-panel .itinerary-highlight')].filter(el=>['龙灯草原','卡萨湖'].includes(el.querySelector('h5')?.textContent.trim())).length`), 0, 'D3 不应再有龙灯草原 / 卡萨湖景点卡')
  // B 线 D3 新住宿：道孚康藏·国际酒店，8 张携程图（封面第 1 张）
  const daofuStay = await evaluate(`(()=>{const d3=document.querySelector('#d3');const h=[...d3.querySelectorAll('.day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('道孚康藏'));if(!h)return null;const img=h.querySelector('.highlight-visual img');return {name:h.querySelector('h5')?.textContent.trim(),category:h.querySelector('.highlight-category')?.textContent.trim(),src:img?.getAttribute('src')}})()`)
  assert.ok(daofuStay && daofuStay.name.includes('道孚康藏'), 'D3 应显示道孚康藏·国际酒店')
  assert.equal(daofuStay.category, '高档型', '道孚康藏·国际酒店应为高档型')
  assert.ok(daofuStay.src.startsWith('https://dimg04.c-ctrip.com/images/0204712000sj1ele22323'), 'D3 住宿封面应为指定的第 1 张携程图')
  await evaluate(`(()=>{const d3=document.querySelector('#d3');[...d3.querySelectorAll('.day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('道孚康藏')).click();return 1})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 8, '道孚康藏图库应有 8 张缩略图')
  assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).includes('0204712000sj1ele22323'), '道孚康藏图库第一张应与封面一致')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // B 线 D4 亚青寺 · 觉姆岛：4 张实拍直链，指定第 2 张做封面，图库封面优先
  await evaluate(`(()=>{const d4=document.querySelector('#d4');if(!d4.classList.contains('is-expanded'))d4.querySelector('.day-heading').click();return 1})()`)
  await waitFor('document.querySelector("#d4.is-expanded")')
  const yaqing = await evaluate(`(()=>{
    const d4=document.querySelector('#d4');
    const card=[...d4.querySelectorAll('.itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('亚青寺'));
    if(!card) return null;
    const img=card.querySelector('.highlight-visual img');
    return {src:img?.getAttribute('src'),alt:img?.getAttribute('alt'),clickable:card.classList.contains('is-clickable')};
  })()`)
  assert.ok(yaqing, 'B 线 D4 应渲染亚青寺景点卡')
  assert.ok(yaqing.src.startsWith('https://static.aboutmeking.cn/common/linshi/yaqingsi/') && yaqing.src.endsWith('..._2.jpg'), '亚青寺封面应直接用指定的原始链接（第 2 张）')
  assert.ok(yaqing.alt?.includes('亚青寺'), '亚青寺封面应有描述性 alt')
  assert.equal(yaqing.clickable, true, '亚青寺卡片应可点开图库')
  await evaluate(`(()=>{const d4=document.querySelector('#d4');[...d4.querySelectorAll('.itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('亚青寺')).click()})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 4, '亚青寺图库应有 4 张缩略图')
  assert.equal(await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")'), yaqing.src, '亚青寺图库第一张应与封面一致')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // B 线 D4 蓝松湖：新增景点，6 张实拍直链，指定第 5 张（_4.jpg）做封面
  assert.equal(await evaluate('document.querySelector("#d4 h4").textContent.replace(/\\s/g,"")'), '道孚→亚青寺→甘白路→蓝松湖→白玉', 'D4 标题应含蓝松湖')
  assert.equal(await evaluate('[...document.querySelectorAll("#d4 .day-panel .itinerary-highlight")].filter(el=>el.querySelector("h5")?.textContent.trim()==="昌台草原").length'), 0, 'D4 不应再有昌台草原景点卡')
  const lansong = await evaluate(`(()=>{
    const d4=document.querySelector('#d4');
    const card=[...d4.querySelectorAll('.itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='蓝松湖');
    if(!card) return null;
    const img=card.querySelector('.highlight-visual img');
    return {src:img?.getAttribute('src'),alt:img?.getAttribute('alt'),clickable:card.classList.contains('is-clickable')};
  })()`)
  assert.ok(lansong, 'B 线 D4 应渲染蓝松湖景点卡')
  assert.ok(lansong.src.startsWith('https://static.aboutmeking.cn/common/linshi/lansonghu/') && lansong.src.endsWith('..._4.jpg'), '蓝松湖封面应直接用指定的原始链接（第 5 张）')
  assert.ok(lansong.alt?.includes('蓝松湖'), '蓝松湖封面应有描述性 alt')
  await evaluate(`(()=>{const d4=document.querySelector('#d4');[...d4.querySelectorAll('.itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='蓝松湖').click()})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 6, '蓝松湖图库应有 6 张缩略图')
  assert.equal(await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")'), lansong.src, '蓝松湖图库第一张应与封面一致')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // B 线 D5 景点「M线」：原「金沙江」改为 M线，4 张实拍直链，第 1 张做封面
  await evaluate(`(()=>{const d5=document.querySelector('#d5');if(!d5.classList.contains('is-expanded'))d5.querySelector('.day-heading').click();return 1})()`)
  await waitFor('document.querySelector("#d5.is-expanded")')
  const mxian = await evaluate(`(()=>{
    const d5=document.querySelector('#d5');
    const card=[...d5.querySelectorAll('.itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='M线');
    if(!card) return null;
    const img=card.querySelector('.highlight-visual img');
    return {src:img?.getAttribute('src'),alt:img?.getAttribute('alt'),clickable:card.classList.contains('is-clickable')};
  })()`)
  assert.ok(mxian, 'B 线 D5 应渲染 M线景点卡')
  assert.equal(await evaluate(`document.querySelectorAll('#d5 .day-panel .timeline-event .timeline-icon.is-activity').length`), 0, 'D5 不应再有「麦当劳线穿越」体验节点')
  assert.ok(mxian.src.startsWith('https://static.aboutmeking.cn/common/linshi/Mxian/') && mxian.src.endsWith('..._0.jpg'), 'M线封面应直接用指定的原始链接（第 1 张）')
  assert.ok(mxian.alt?.includes('M线'), 'M线封面应有描述性 alt')
  assert.equal(await evaluate(`[...document.querySelectorAll('#d5 .day-panel .itinerary-highlight')].filter(el=>el.querySelector('h5')?.textContent.trim()==='金沙江').length`), 0, 'D5 不应再有「金沙江」景点卡')
  assert.equal(mxian.clickable, true, 'M线卡片应可点开图库')
  await evaluate(`(()=>{const d5=document.querySelector('#d5');[...d5.querySelectorAll('.itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='M线').click()})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 4, 'M线图库应有 4 张缩略图')
  assert.equal(await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")'), mxian.src, 'M线图库第一张应与封面一致')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // B 线 D9 果果塘大拐弯：用户补 1 张实拍直链，封面=图库唯一一张
  await evaluate(`(()=>{const d9=document.querySelector('#d9');if(!d9.classList.contains('is-expanded'))d9.querySelector('.day-heading').click();return 1})()`)
  await waitFor('document.querySelector("#d9.is-expanded")')
  const guoguotang = await evaluate(`(()=>{
    const d9=document.querySelector('#d9');
    const card=[...d9.querySelectorAll('.itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='果果塘大拐弯');
    if(!card) return null;
    const img=card.querySelector('.highlight-visual img');
    return {src:img?.getAttribute('src'),alt:img?.getAttribute('alt'),clickable:card.classList.contains('is-clickable')};
  })()`)
  assert.ok(guoguotang, 'B 线 D9 应渲染果果塘大拐弯景点卡')
  assert.ok(guoguotang.src === 'https://static.aboutmeking.cn/common/linshi/guoguotang/image_%E6%9E%9C%E6%9E%9C%E5%A1%98%E5%A4%A7%E6%8B%90%E5%BC%AF%E8%80%B6R_0.jpg', '果果塘封面应直接用指定的原始链接')
  assert.ok(guoguotang.alt?.includes('果果塘'), '果果塘封面应有描述性 alt')
  assert.equal(guoguotang.clickable, true, '果果塘卡片应可点开图库')
  await evaluate(`(()=>{const d9=document.querySelector('#d9');[...d9.querySelectorAll('.itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='果果塘大拐弯').click()})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 1, '果果塘图库应有 1 张缩略图')
  assert.equal(await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")'), guoguotang.src, '果果塘图库第一张应与封面一致')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // B 线 D10 岗云杉林（冬季雪林 3 张直链，封面 (1).jpg）—— 与 A 线共用素材
  const checkGangyun = async (dayId, label) => {
    await evaluate(`(()=>{const day=document.querySelector('#${dayId}');if(!day.classList.contains('is-expanded'))day.querySelector('.day-heading').click();return 1})()`)
    await waitFor(`document.querySelector("#${dayId}.is-expanded")`)
    const card = await evaluate(`(()=>{const day=document.querySelector('#${dayId}');const el=[...day.querySelectorAll('.itinerary-highlight')].find(x=>x.querySelector('h5')?.textContent.trim()==='岗云杉林');if(!el)return null;const img=el.querySelector('.highlight-visual img');return {src:img?.getAttribute('src'),alt:img?.getAttribute('alt')}})()`)
    assert.ok(card, `${label} 应渲染岗云杉林景点卡`)
    assert.ok(card.src?.includes('/linshi/gangyunshanlin/') && card.src.endsWith('%20%281%29.jpg'), `${label} 封面应为指定的 (1).jpg`)
    assert.ok(card.alt?.includes('岗云杉林'), `${label} 封面 alt 应有描述`)
    await evaluate(`(()=>{const day=document.querySelector('#${dayId}');[...day.querySelectorAll('.itinerary-highlight')].find(x=>x.querySelector('h5')?.textContent.trim()==='岗云杉林').click()})()`)
    await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
    assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 3, `${label} 岗云杉林图库应 3 张`)
    assert.equal(await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")'), card.src, `${label} 岗云杉林图库第一张应与封面一致`)
    await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
    await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  }
  await checkGangyun('d10', 'B 线 D10')
  await send('Page.navigate', { url: `${baseUrl}/trip/cangdong-12d` }, sessionId)
  await waitFor('document.querySelectorAll(".day").length === 12')
  await checkGangyun('d4', 'A 线 D4')
  // 左栏天数目录：不用圆点 / 通栏竖线，编号走全站唯一字体 Inter（玻璃拟态规范），当前项有淡底 + 香槟金竖条强调
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId)
  assert.equal(await evaluate(`(()=>{
    const jump=document.querySelector('.day-jump'),list=jump.querySelector('.day-jump__list')
    const num=jump.querySelector('.day-jump__link b')
    const ls=getComputedStyle(list),first=getComputedStyle(jump.querySelector('.day-jump__link'))
    return jump.querySelector('[class*=dot]')===null && ls.borderLeftWidth==='0px' &&
      getComputedStyle(num).fontFamily.includes('Inter') &&
      first.borderLeftWidth==='3px' && first.borderRadius!=='0px'
  })()`), true, '1280 左栏目录应为无圆点、无通栏竖线、Inter 编号、带竖条的目录项')
  // TripNav（DS .nav）：章节按数据存在与否生成；藏东 12 日全量 6 个章节，且每个锚点都有对应区块
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".nav__links a")).map(el=>el.textContent.trim())'), ['行程', '手帐', '费用', '用车', 'FAQ', '提示'], '导航应为 6 项且没有「总览」')
  assert.equal(await evaluate('document.querySelectorAll(".nav-cta__btn").length'), 0, '吸顶导航不应有咨询按钮')
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".nav__links a")).filter(a=>!document.querySelector(a.getAttribute("href"))).map(a=>a.getAttribute("href"))'), [], '导航锚点都应有对应区块')
  assert.equal(await evaluate('document.querySelector("#elev") === null'), true, '海拔剖面不应再渲染')
  assert.equal(await evaluate('document.querySelector("#overview .route-variant") !== null && document.querySelector("#overview h2, #overview .lede, #overview .eyebrow, #overview .overview-count") === null'), true, '总览只保留选择卡')
  assert.equal(await evaluate('(()=>{const cards=[...document.querySelectorAll("#overview .route-variant__item")];return cards.length===2&&cards.every(c=>c.firstElementChild?.tagName==="B"&&!c.querySelector("[class*=dot],input[type=radio]"))})()'), true, '路线选择卡不应有模拟单选框的圆点')
  assert.equal(await evaluate('(()=>{const icons=[...document.querySelectorAll("#cost .cost-panel__icon")];return icons.length===2&&icons.every(i=>i.tagName==="svg"&&i.getAttribute("role")==="img"&&i.getAttribute("aria-label")?.length>0&&i.querySelector("path"))})()'), true, '费用面板标题前应使用带 aria-label 的 SVG 图标')
  assert.equal(await evaluate('document.querySelectorAll("[class*=eyebrow]").length'), 0, '详情页 DOM 里不应有任何 eyebrow 节点')
  assert.equal(await evaluate('document.querySelector(".trip-page .overview-card, .trip-page .overview-figure, .trip-page .route-scroll, .trip-page .elev-scroll, .trip-page .map-hit") === null'), true, '详情页不应再渲染路线节点图 / 海拔图')
  // 费用区：包含 / 不含使用相同面板结构
  assert.equal(await evaluate('(()=>{const content=document.querySelector("#cost .cost-content"),panel=content?.querySelector(":scope > .cost-panel"),title=panel?.querySelector(":scope > .cost-panel__title"),items=title?.nextElementSibling;return !!panel&&!!title&&items?.matches(".cost-items")&&items.children.length>0&&Array.from(items.children).every(item=>item.matches(".cost-item")&&item.querySelector(":scope > h4.cost-item__label + p.cost-item__description"))})()'), true, '费用包含项应为面板标题与标签/说明配对的条目')
  // 玻璃拟态全站化后费用面板用玻璃规范：细玻璃描边、24px 圆角、玻璃填充、三层阴影
  assert.equal(await evaluate('(()=>{const panel=document.querySelector("#cost .cost-panel"),style=getComputedStyle(panel),tokenColor=name=>{const probe=document.createElement("span");probe.style.color=`var(${name})`;panel.append(probe);const color=getComputedStyle(probe).color;probe.remove();return color};return style.borderTopWidth==="1px"&&style.borderTopStyle==="solid"&&style.borderTopColor===tokenColor("--border-glass")&&style.borderRadius==="24px"&&style.backgroundColor===tokenColor("--surface-glass")&&style.boxShadow!=="none"})()'), true, '费用面板应使用玻璃描边、24px 圆角、玻璃填充与三层阴影')
  assert.equal(await evaluate('(()=>{const panels=[...document.querySelectorAll("#cost .cost-content > .cost-panel")];return panels.length===2&&panels.every(panel=>panel.querySelector(":scope > .cost-panel__title")&&Array.from(panel.querySelector(":scope > .cost-items")?.children??[]).every(item=>item.matches(".cost-item")&&item.querySelector(":scope > h4.cost-item__label + p.cost-item__description")))})()'), true, '费用不含项应复用第二个面板结构')
  assert.equal(await evaluate('document.querySelectorAll("#cost .cost-note, #cost .cost-feedback").length'), 0, '费用区不应有核算备注与复制反馈')
  assert.deepEqual(await evaluate(`(()=>{const s=document.querySelector('#refund');return s?[...s.querySelectorAll('.refund-row')].map(r=>[r.querySelector('.refund-row__when').textContent.trim(),r.querySelector('.refund-row__policy').textContent.trim()]):null})()`),
    [
      ['集合日前11天及之前退订', '收取旅游费用总额1%的违约金'],
      ['集合日前10-8天退订', '收取旅游费用总额10%的违约金'],
      ['集合日前7-5天退订', '收取旅游费用总额30%的违约金'],
      ['集合日前4-2天退订', '收取旅游费用总额50%的违约金'],
      ['集合日前1天退订', '收取旅游费用总额70%的违约金'],
      ['集合日当日退订', '只能退还还未发生的景区门票费用'],
    ], '退改规则应为 6 条通用条款且内容正确')
  assert.equal(await evaluate(`(()=>{const h=document.querySelector('#refund h2');return !!h&&h.textContent.includes('退改规则')&&!!h.querySelector('svg.section-icon[aria-hidden="true"]')})()`), true, '退改规则标题应带统一装饰图标')
  // FAQ：标题 Q&A、Q 编号前缀、chevron 箭头（非 +）、冷灰圆角卡片，答案为 flex 两列而非 textarea
  assert.equal(await evaluate(`(()=>{const h=document.querySelector('#faq h2');return !!h&&h.textContent.includes('Q&A')&&!!h.querySelector('svg.section-icon[aria-hidden="true"]')})()`), true, 'FAQ 标题 Q&A 应带统一装饰图标')
  // 六个内容章节大标题统一图标：行程/费用/退改/用车/Q&A/提示，均为装饰性（aria-hidden）且同色同尺寸
  assert.equal(await evaluate(`(()=>{const ids=['days','cost','refund','cars','faq','tips'];const arr=ids.map(id=>{const el=document.querySelector('#'+id+' h2 .section-icon');if(!el)return null;const r=el.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height),hidden:el.getAttribute('aria-hidden')}});return arr.every(x=>x&&x.w>0&&Math.abs(x.w-x.h)<=1&&x.hidden==='true')})()`), true, '六个章节标题应统一带等宽高的装饰性图标')
  assert.equal(await evaluate(`(()=>{const idx=[...document.querySelectorAll('#faq .faq-q__index')].map(e=>e.textContent.trim());return JSON.stringify(idx)===JSON.stringify(idx.map((_,i)=>'Q'+(i+1)))&&idx.length>0})()`), true, 'FAQ 问题应带 Q1/Q2… 编号前缀')
  assert.equal(await evaluate(`(()=>{const btn=document.querySelector('#faq .faq-q button'),cs=getComputedStyle(btn,'::after');return cs.content==='""'&&cs.borderRightWidth!=='0px'&&!btn.textContent.includes('+')})()`), true, 'FAQ 箭头应为 chevron（非 + 字符）')
  assert.equal(await evaluate(`(()=>{const f=document.querySelector('#faq .trip-faq'),cs=getComputedStyle(f);return parseFloat(cs.borderRadius)>=12&&cs.backgroundColor!=='rgba(0, 0, 0, 0)'&&!!document.querySelector('#faq .faq-q__text')})()`), true, 'FAQ 应为圆角淡底卡片且问题文本独立成列')
  // Q&A 是一个整体卡片：每条问题透明无边框（仅最后一条无分隔线），不得再各自套独立药丸卡片
  assert.equal(await evaluate(`(()=>{const items=[...document.querySelectorAll('#faq .faq-item')];if(!items.length)return false;return items.every((el,i)=>{const cs=getComputedStyle(el);const transparent=cs.backgroundColor==='rgba(0, 0, 0, 0)'||cs.backgroundColor==='transparent';const noPillBorder=parseFloat(cs.borderTopWidth)===0&&parseFloat(cs.borderLeftWidth)===0&&parseFloat(cs.borderRightWidth)===0;const divider=parseFloat(cs.borderBottomWidth);return transparent&&noPillBorder&&(i===items.length-1?divider===0:divider>0)})})()`), true, 'FAQ 各问题应为同一卡片内的分隔线行，不得各自成独立药丸卡片')
assert.equal(await evaluate('document.querySelector(".hero-meta").innerText.includes("12 天") && document.querySelector(".hero-meta").innerText.includes("拉萨")'), true, 'Hero meta 仍保留起止城市与天数')
assert.equal(await evaluate('document.querySelector(".hero-meta").innerText.includes("海拔 1100–4728 m")'), true, 'Hero meta 海拔范围使用无空格短连接号')
// 首屏白色返回圆按钮：箭头必须是墨色、与浅色圆底有足够对比，不能白底白箭头泛白
assert.equal(await evaluate(`(()=>{
  const btn=document.querySelector('.trip-hero__back .back-btn');if(!btn)return false
  const lum=c=>{const m=c.match(/[\\d.]+/g).map(Number);return .2126*m[0]+.7152*m[1]+.0722*m[2]}
  const arrow=lum(getComputedStyle(btn).color)
  const ring=lum(getComputedStyle(btn.querySelector('.ring')).backgroundColor)
  return ring>180 && arrow<80
})()`), true, '首屏返回圆按钮应为浅底 + 深色箭头（白底白箭头会泛白看不清）')
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId)
assert.equal(await evaluate('(()=>{const items=[...document.querySelectorAll(".hero-meta .hm")],tops=items.map(item=>item.getBoundingClientRect().top),value=getComputedStyle(items[0].querySelector(".v"));return items.length===4&&tops.every(top=>Math.abs(top-tops[0])<1)&&value.fontSize==="16px"&&value.fontWeight==="600"})()'), true, '1280px Hero meta 四项单行且字号/字重正确')
// 用车：标题不带「路虎车队」副标题；4 台车（含坦克500）桌面 2×2、有图、图源为项目素材
assert.deepEqual(await evaluate(`(()=>{const h=document.querySelector('#cars h2'),cars=document.querySelector('#cars .cars'),names=[...cars.querySelectorAll('.car .cn')].map(el=>el.textContent.trim());return {title:h.textContent.trim(),count:cars.children.length,names,cols:getComputedStyle(cars).gridTemplateColumns.split(' ').length,imgs:[...cars.querySelectorAll('.car-media img')].map(i=>i.getAttribute('src'))}})()`), {
  title: '用车', count: 4, names: ['路虎揽胜运动版', '路虎揽胜行政版', '路虎发现 4', '坦克500'], cols: 2,
  imgs: ['/assets/img/vehicles/rangerover-sport.webp', '/assets/img/vehicles/rangerover-vogue.webp', '/assets/img/vehicles/discovery-4.webp', '/assets/img/vehicles/tank-500.webp'],
}, '用车标题无副标题、4 台车含坦克500且桌面 2 列、图源正确')
// 坦克500 图片资源应真实可访问（fetch 不影响滚动 / 吸顶栏状态）
assert.equal(await evaluate(`(async()=>{const r=await fetch('/assets/img/vehicles/tank-500.webp');return r.ok && (r.headers.get('content-type')||'').includes('image')})()`), true, '坦克500 图片资源应可加载')
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, sessionId)
assert.equal(await evaluate('(()=>{const items=[...document.querySelectorAll(".hero-meta .hm")],tops=items.map(item=>item.getBoundingClientRect().top),bottoms=items.map(item=>item.getBoundingClientRect().bottom);return items.length===4&&Math.abs(tops[0]-tops[1])<1&&Math.abs(tops[2]-tops[3])<1&&tops[2]>tops[0]&&Math.abs(tops[2]-bottoms[0]-12)<1})()'), true, '390px Hero meta 两列两行且行距为 12px（首屏信息卡规格）')
assert.equal(await evaluate('(()=>{const a=document.querySelector(".day-jump__link");const r=a.getBoundingClientRect();const before=getComputedStyle(a,"::before");return Math.round(r.height)===30&&getComputedStyle(a).minHeight==="30px"&&before.content!=="none"&&before.top==="-7px"})()'), true, '390px 日期胶囊应紧凑（30px 高），触控区用伪元素补足到 44px')
assert.equal(await evaluate('(()=>{const h=document.querySelector(".days-heading");const j=document.querySelector(".day-jump");return getComputedStyle(h).marginBottom==="16px"&&getComputedStyle(j).marginTop==="12px"})()'), true, '390px 标题到日期条留白应收紧（heading mb 16 + jump mt 12）')
assert.equal(await evaluate('(()=>{const j=document.querySelector(".day-jump");return getComputedStyle(j).borderBottomWidth==="0px"})()'), true, '390px 未吸顶时日期条不应有断层横线')
assert.equal(await evaluate('(()=>{const secs=[...document.querySelectorAll(".trip-page main > section")].filter(s=>s.id);const pt=[...new Set(secs.map(s=>getComputedStyle(s).paddingTop))];const last=secs.at(-1);return pt.length===1&&pt[0]==="32px"&&secs.slice(0,-1).every(s=>getComputedStyle(s).paddingBottom==="0px")&&getComputedStyle(last).paddingBottom===pt[0]})()'), true, '390px 章节顶部间距统一 32px；仅页脚前最后章节保留同等底间距，其余不叠加')
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId)
assert.equal(await evaluate('/12 天\\s*11 晚/.test(document.querySelector("#cost").innerText) || /12 天\\s*11 晚/.test(document.querySelector("footer").innerText)'), false, '费用区与页脚不应再重复天数')
  // 页脚：只留收尾文案与提示，无咨询按钮 / 返回列表链接 / 图片来源
  assert.equal(await evaluate('({btn:document.querySelectorAll("footer .btn, footer button").length,link:document.querySelectorAll("footer a").length,credits:document.querySelectorAll("footer .footer-credits").length})').then(r=>r.btn===0&&r.link===0&&r.credits===0), true, '页脚只有文案与提示，无按钮 / 链接 / 图片来源')
  // 包团入口：底栏「二维码」旁的旗帜按钮（与海报/二维码并列），点击弹出说明弹层
  assert.equal(await evaluate(`(()=>{const acts=document.querySelector('.bottom-bar .bb-actions'),bts=[...acts.querySelectorAll('.bb-poster')],b=bts[bts.length-1];return bts.length===3&&b.classList.contains('bb-group')&&b.getAttribute('aria-haspopup')==='dialog'&&b.getAttribute('aria-controls')==='group-dialog'&&b.querySelector('svg')&&b.querySelector('.bb-poster-label').textContent.trim()==='包团'})()`), true, '包团入口应在底栏二维码旁、为旗帜按钮')
  assert.equal(await evaluate(`document.querySelector('#group-dialog')?.getAttribute('aria-labelledby')==='group-dialog-title'`), true, '包团说明弹层应可访问标注')
  assert.equal(await evaluate(`(()=>{const d=document.querySelector('#group-dialog');return d.querySelector('#group-dialog-title').textContent.trim()==='关于包团'&&[...d.querySelectorAll('.group-rule dt')].map(e=>e.textContent.trim()).join('|')==='年龄限制：|人数&价格：|行程&时间：'&&d.textContent.includes('17人及以上：与网页价格一致')&&d.textContent.includes('16周岁（含）至 55周岁（含）之间')})()`), true, '包团弹层应含关于包团与年龄/人数价格/行程时间三段说明')
  // 日程：无图景点统一用用户指定的占位图原始链接（山形插画 .is-placeholder 不再存在）
  assert.equal(await evaluate('document.querySelector(".is-placeholder") === null'), true, '不应再有山形占位插画')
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
  // 所有「展开」按钮尺寸统一，不出现一大一小；焦点圈用 inset 不外扩
  assert.equal(await evaluate(`(()=>{const rs=[...document.querySelectorAll('.day-toggle')].map(t=>t.getBoundingClientRect());return rs.every(r=>Math.abs(r.width-rs[0].width)<=1&&Math.abs(r.height-rs[0].height)<=1)})()`), true, '所有展开按钮尺寸应一致')
  assert.equal(await evaluate(`(()=>{const st=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return[]}}).find(r=>r.selectorText==='.trip-page .day-toggle:focus-visible');return !!st&&st.style.outline==='none'&&st.style.boxShadow.includes('inset')})()`), true, '展开按钮焦点圈应为 inset 内阴影，不外扩放大')
  // 根因回归：hover 只改 background-color，不用 background 简写重置 background-clip（否则胶囊外扩变大）
  assert.equal(await evaluate(`(()=>{const rules=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return[]}});const hov=rules.filter(r=>/\\.day-toggle:hover|\\.day-heading:hover \\.day-toggle/.test(r.selectorText||''));return hov.length===2&&hov.every(r=>r.style.getPropertyValue('background-color')&&!r.style.getPropertyValue('background'))})()`), true, 'hover 应只改 background-color，不重置 background-clip')
  assert.equal(await evaluate('document.querySelector("#d1 .day-previews") === null'), true)
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll("#d12 .day-previews .highlight-caption")).map(el=>el.textContent)'), ['结斯沟', '理小路'], 'D12 预览应与倒序后的 cangdong-12d.json 一致')
  // 无图景点也渲染预览：对齐后 A 线仅 D8 两处景点无图 → 用占位图照样有预览容器（不再隐藏）
  const PLACEHOLDER = 'https://static.aboutmeking.cn/common/trip_scenic_placehoder.png'
  for (const id of ['d8', 'd9', 'd10']) assert.equal(await evaluate(`document.querySelector("#${id} .day-previews") !== null`), true, `${id} 无图景点用占位图仍有预览容器`)
  assert.ok(await evaluate('Array.from(document.querySelectorAll("#d11 .day-previews img")).every(el=>{const s=el.getAttribute("src");return s.includes("/assets/img/")||s.includes("static.aboutmeking.cn")})'), 'D11 预览图均为真实图或占位图')
  assert.equal(await evaluate('document.querySelectorAll(".day-previews .is-textonly").length'), 0, '收起态预览里没有纯文字景点卡')
  // 展开态：无图景点用占位图出图，名称 / 说明一个不少，图片为用户指定原始链接、可点开相册
  await evaluate('document.querySelector("#d8 .day-toggle").click()')
  await waitFor('document.querySelector("#d8 .day-toggle").getAttribute("aria-expanded") === "true"')
  const d8Items = await evaluate(`Array.from(document.querySelectorAll('#d8 .day-panel .itinerary-highlight')).filter(el=>{const h=el.querySelector('h5');return h&&['察芒公路','香堆公路'].includes(h.textContent.trim())}).map(el=>{const cs=getComputedStyle(el);const v=el.querySelector('.highlight-visual').getBoundingClientRect();const cat=el.querySelector('.highlight-category');const ccs=cat?getComputedStyle(cat):null;const rowEl=el.querySelector('.highlight-title-row');const catBelow=cat&&rowEl?cat.getBoundingClientRect().top>=rowEl.getBoundingClientRect().bottom-2:false;return {text:el.textContent.replace(/\s+/g,' ').trim(),img:el.querySelector('.highlight-visual img')?.getAttribute('src'),alt:el.querySelector('.highlight-visual img')?.getAttribute('alt'),h5:getComputedStyle(el.querySelector('h5')).fontSize+'/'+getComputedStyle(el.querySelector('h5')).fontWeight,clickable:el.hasAttribute('role'),bg:cs.backgroundColor,border:cs.borderTopWidth,thumb:{w:Math.round(v.width),h:Math.round(v.height)},catBg:ccs?ccs.backgroundColor:null,catRadius:ccs?ccs.borderRadius:null,catBelowTitle:catBelow}})`)
  assert.equal(d8Items.length, 2, 'D8 展开后有两个无图景点项')
  assert.ok(d8Items[0].text.includes('察芒公路') && d8Items[0].text.includes('景观公路') && d8Items[0].text.includes('沿澜沧江支流一路向西，进入藏东峡谷地带。'), `察芒公路信息完整：${d8Items[0].text}`)
  assert.ok(d8Items[1].text.includes('香堆公路') && d8Items[1].text.includes('河谷风光') && d8Items[1].text.includes('沿途村庄、青稞地与寺院散落在河谷台地上。'), `香堆公路信息完整：${d8Items[1].text}`)
  for (const item of d8Items) {
    assert.equal(item.img, PLACEHOLDER, '无图景点应使用用户指定的占位图原始链接')
    assert.ok(item.alt?.includes('公路'), '占位图 alt 含景点名')
    assert.equal(item.h5, '16px/600', '景点名 16 / 600（与有图景点同级）')
    assert.equal(item.clickable, true, '占位图景点同样可点开相册')
    // 景点卡重做：暖白底 + 1px 细边、方形缩略图放大、分类胶囊、层级清晰
    assert.equal(item.border, '1px', '景点卡应有 1px 细边')
    assert.notEqual(item.bg, 'rgba(0, 0, 0, 0)', '景点卡应为不透明的暖白底')
    assert.ok(Math.abs(item.thumb.w - item.thumb.h) <= 1, '景点卡缩略图保持正方形')
    assert.ok(item.thumb.w >= 100, `桌面景点卡缩略图应放大（实际 ${item.thumb.w}px）`)
    assert.ok(item.catRadius === '0px', '分类应为朴素文字，不加药丸圆角底色')
    assert.ok(item.catBelowTitle, '分类应换行到标题下方（不与标题同一行）')
  }
  await evaluate('document.querySelector("#d8 .day-toggle").click()')
  await waitFor('document.querySelector("#d8 .day-toggle").getAttribute("aria-expanded") === "false"')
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
  assert.equal(await evaluate('document.querySelectorAll(".bb-actions .bb-cta").length'), 0, '底栏不应有咨询按钮')
  // 包团：底栏入口打开弹层，焦点落到关闭按钮，关闭后归还入口
  await evaluate(`document.querySelector('.bb-group').click()`)
  await waitFor(`document.querySelector('#group-dialog').open`)
  assert.equal(await evaluate(`document.activeElement===document.querySelector('#group-dialog .group-dialog__close')`), true, '包团弹层打开后焦点应落在关闭按钮')
  await evaluate(`document.querySelector('#group-dialog .group-dialog__close').click()`)
  await waitFor(`!document.querySelector('#group-dialog').open && document.activeElement===document.querySelector('.bb-group')`)
  assert.equal(await evaluate(`document.activeElement===document.querySelector('.bb-group')`), true, '包团弹层关闭后焦点应归还底栏入口')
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
  // 复制分享链接：A 线必须定位到 A 线详情页，且不能依赖地址栏（slug 显式构造）。
  // headless 下剪贴板不可用 → 走 manual 分支露出只读输入框，直接读出二维码所指向的地址。
  assert.equal(await evaluate('!!document.querySelector(".qr-dialog .share-link__btn")'), true, '二维码弹层应有复制分享链接按钮')
  await evaluate('document.querySelector(".qr-dialog .share-link__btn").click()')
  await waitFor('document.querySelector(".qr-dialog .share-link__fallback")')
  const aShareUrl = await evaluate('document.querySelector(".qr-dialog .share-link__fallback").value')
  assert.ok(aShareUrl.includes('/cd1'), `A 线分享地址应为 A 线短码 /cd1，实际 ${aShareUrl}`)
  assert.ok(!aShareUrl.includes('/cd2'), 'A 线分享地址不得混入 B 线短码')
  assert.ok(!aShareUrl.includes('cangdong-12d'), '分享地址不得暴露路线 slug')
  assert.equal(await evaluate('document.querySelector(".qr-dialog .share-link__status").textContent.trim()'), '无法自动复制，请手动复制下方链接', '剪贴板失败时应提示手动复制')
  await evaluate('document.querySelector(".qr-dialog .poster-close").click()')
  await waitFor('!document.querySelector(".qr-dialog").open')
  await scrollThroughHeroEnd('0')
  const navigate = async target => evaluate(`(async()=>{
    window.__tripNavigate(${JSON.stringify(target)});
    await new Promise(resolve=>{
      const deadline=Date.now()+8000;
      const check=()=>{
        const page=document.querySelector('.trip-page');
        const loading=page?.hasAttribute('data-loading');
        const readyPath=page?.getAttribute('data-route-ready');
        if(page&&!loading&&readyPath===location.pathname)requestAnimationFrame(()=>resolve());
        else if(Date.now()>deadline)resolve();
        else requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });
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
  assert.equal((await navigate('/trip/藏东川藏中线穿越12日.html')).path, '/cd1', '历史 HTML 链接应兼容重定向到短码')
  // 分享短链：直接打开 /<code> 渲染对应详情，地址栏保持短码（不跳长路径、不暴露 slug），canonical / og:url 也指向短码。
  for (const [code, title] of [['/cd1', '藏东秘境'], ['/cd2', 'B 线'], ['/cm2', '措美'], ['/zn6', '藏南'], ['/zf9', '珠峰环线'], ['/hb8', '喜马拉雅边境线'], ['/hb10', '珠峰南麓 B 线']]) {
    const short = await navigate(code)
    assert.equal(short.path, code, `${code} 打开后地址栏应保持短码，不跳 /trip/<slug>`)
    assert.ok(short.days > 0 && short.title.includes(title), `${code} 应渲染 ${title} 详情，实际标题 ${short.title}`)
    const canonical = await evaluate(`({
      link: document.querySelector('link[rel=canonical]').getAttribute('href'),
      og: document.querySelector('meta[property="og:url"]').getAttribute('content'),
      origin: location.origin
    })`)
    assert.equal(canonical.link, `${canonical.origin}${code}`, `${code} canonical 应指向短码规范地址`)
    assert.equal(canonical.og, canonical.link, `${code} og:url 应与 canonical 一致`)
  }
  // 喜马拉雅边境线 D5：吉楚椎柯冰川 / 干城章嘉峰 新素材，封面按用户指定，图库 7 / 6 张，原始 CDN 链接直用。
  await navigate('/hb8')
  await waitFor('document.querySelectorAll(".day").length === 8')
  await evaluate(`(()=>{const d=document.querySelector('#d5');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  await waitFor('document.querySelector("#d5 .day-panel .itinerary-highlight img")')
  for (const [title, file, count] of [
    ['吉楚椎柯冰川', '1040g3k031hiv7uraja405o27e0k0br4ikvp1f7o.jpeg', 7],
    ['干城章嘉峰', '1040g3k8327dqtjc3mq805p7f71914mec8mnlqdo.jpeg', 6],
  ]) {
    const card = `([...document.querySelectorAll('#d5 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes(${JSON.stringify(title)})))`
    const src = await evaluate(`(()=>{const c=${card};return c?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
    assert.ok(src?.includes('/qiancheng/') && src.includes(file), `${title} 封面应为指定图片且直接用原始 CDN 链接`)
    await evaluate(`(()=>{const c=${card};c.click();return 1})()`)
    await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
    assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), count, `${title} 图库应 ${count} 张`)
    assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).includes(file), `${title} 图库第一张应与封面一致`)
    await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
    await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  }
  // 边境线 B 线：10 天 9 晚、D1—D6 与 A 线完全一致、D7 起经萨嘎 / 吉隆分叉，独立报价 ¥10,880，早鸟各减 ¥880
  // 早鸟价提前 10 天截止：1/1 团期在 12/22 00:00 失效；在此之前至少一张卡仍享早鸟价，Hero / 首页 / 走法卡显示优惠价
  const borderEarlyBirdActive = Date.now() < Date.parse('2026-12-22T00:00:00+08:00')
  const hb8Titles = await evaluate(`[...document.querySelectorAll('.day h4')].map(el=>el.textContent.trim())`)
  assert.equal(await evaluate('document.querySelector(".trip-hero__price .hero-price__num")?.textContent.trim() ?? ""'), borderEarlyBirdActive ? '7,000' : '7,880', 'A 线详情显示早鸟价或恢复原价')
  assert.equal(await evaluate('document.querySelector(".promo-card") === null'), true, 'A 线早鸟团期不渲染顶部活动卡')
  assert.equal(hb8Titles.length, 8, 'A 线仍为 8 天')
  await navigate('/hb10')
  await waitFor('document.querySelectorAll(".day").length === 10')
  assert.ok((await evaluate('document.title')).includes('珠峰南麓 B 线'), '应进入边境线 B 线详情页')
  const hb10Titles = await evaluate(`[...document.querySelectorAll('.day h4')].map(el=>el.textContent.trim())`)
  assert.equal(hb10Titles.length, 10, 'B 线应为 10 天')
  assert.deepEqual(hb10Titles.slice(0, 6), hb8Titles.slice(0, 6), 'B 线 D1—D6 与 A 线完全一致')
  assert.ok(hb10Titles[6].includes('萨嘎县') && hb10Titles[6].includes('佩枯措'), 'D7 应改走萨嘎县')
  assert.ok(hb10Titles[7].includes('国王峰') && hb10Titles[7].includes('吉隆镇'), 'D8 应翻孔塘拉姆到吉隆镇')
  assert.ok(hb10Titles[8].includes('加乌拉山口') && hb10Titles[8].includes('定日'), 'D9 应经加乌拉山口回定日')
  assert.ok(hb10Titles[9].includes('拉萨'), 'D10 应回拉萨散团')
  assert.equal(await evaluate('document.querySelector(".trip-hero__price .hero-price__num")?.textContent.trim() ?? ""'), borderEarlyBirdActive ? '10,000' : '10,880', 'B 线详情显示早鸟价或恢复原价')
  assert.equal(await evaluate('document.querySelector(".promo-card") === null'), true, 'B 线早鸟团期不渲染顶部活动卡')
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('#d7 .day-previews .highlight-caption')].map(e=>e.textContent.trim())`), ['希夏邦马峰', '佩枯措'], 'D7 收起态预览只保留希夏邦马峰 / 佩枯措两处景点（拉普村不单列）')
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('#d9 .day-previews .highlight-caption')].map(e=>e.textContent.trim())`), ['蓝塘里壤峰', '加乌拉山口', '珠峰'], 'D9 收起态预览不含「吉隆雪山群」')
  assert.ok(!(await evaluate('document.body.textContent')).includes('吉隆雪山群'), 'B 线页面任何可见文案都不应再出现「吉隆雪山群」')
  // B 线 D7「希夏邦马峰」复用项目已有 xixabangmafeng 素材 7 张，收起态不再显示占位图
  await evaluate(`(()=>{const d=document.querySelector('#d7');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  await waitFor('document.querySelector("#d7 .day-panel .itinerary-highlight img")')
  {
    const card = `([...document.querySelectorAll('#d7 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('希夏邦马峰')))`
    const src = await evaluate(`(()=>{const c=${card};return c?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
    assert.ok(src?.includes('/xixabangmafeng/') && src.includes('%E4%BD%A9%E6%9E%AF%E6%8E%AA%E4%B8%8E%E5%B8%8C%E5%A4%8F%E9%82%A6%E9%A9%AC%E5%B3%B0'), 'D7 希夏邦马峰应复用 A 线实拍素材，直接用原始 CDN 链接')
    assert.ok(!src.includes('trip_scenic_placehoder'), 'D7 希夏邦马峰不应再显示占位图')
    await evaluate(`(()=>{const c=${card};c.click();return 1})()`)
    await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
    assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 7, 'D7 希夏邦马峰图库应 7 张')
    assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).includes('%E4%BD%A9%E6%9E%AF%E6%8E%AA%E4%B8%8E%E5%B8%8C%E5%A4%8F%E9%82%A6%E9%A9%AC%E5%B3%B0'), 'D7 图库首图应与封面一致')
    await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
    await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  }
  // B 线后段住宿：萨嘎汉庭 9 张 / 吉隆乔穆朗宗 9 张 / 定日沿用 A 线山之极 11 张，封面即图库首张
  for (const [dayId, name, category, file, count] of [
    ['d7', '汉庭酒店(日喀则萨嘎店)', '舒适型', '0202w12000rzittbp4D5C_W_1280_853_R5_Q70.jpg', 9],
    ['d8', '吉隆乔穆朗宗酒店(吉隆镇帕巴寺店)', '高档型', '1mc4h12000siy0bdf9AC3_W_1280_853_R5_Q70.jpg', 9],
    ['d9', '山之极酒店(定日县政府店)', '高档型', '1mc5412000mdjooi7C9A6_R_600_400_R5.jpg', 11],
  ]) {
    await evaluate(`(()=>{const d=document.querySelector('#${dayId}');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
    await waitFor(`document.querySelector('#${dayId} .day-panel .itinerary-highlight img')`)
    const card = `([...document.querySelectorAll('#${dayId} .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes(${JSON.stringify(name)})))`
    const src = await evaluate(`(()=>{const c=${card};return c?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
    assert.ok(src?.includes('dimg04.c-ctrip.com') && src.includes(file), `${dayId} 住宿封面应直接用指定携程原始链接`)
    assert.ok(await evaluate(`(()=>{const c=${card};return !!c && c.textContent.includes(${JSON.stringify(category)})})()`), `${dayId} 住宿应标注「${category}」`)
    await evaluate(`(()=>{const c=${card};c.click();return 1})()`)
    await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
    assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), count, `${dayId} 住宿图库应 ${count} 张`)
    assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).includes(file), `${dayId} 图库首图应与封面一致`)
    await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
    await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  }
  const variantCards = await evaluate(`[...document.querySelectorAll('#overview .route-variant__item')].map(el=>({tag:el.tagName,href:el.getAttribute('href')??'',current:el.classList.contains('is-current'),text:el.textContent.trim(),price:el.querySelector('.route-variant__price strong')?.textContent.trim()??'',was:el.querySelector('.route-variant__price s')?.textContent.trim()??''}))`)
  assert.equal(variantCards.length, 2, '总览应有 A/B 两张走法选择卡')
  assert.equal(variantCards.filter(item => item.current).length, 1, '当前走法应只有一张卡且不可点')
  assert.ok(variantCards.find(item => item.current)?.text.includes('B 线'), 'B 线详情页当前卡应为 B 线')
  assert.ok(variantCards.find(item => !item.current)?.href.includes('/hb8'), '换回 A 线的链接应指向 A 线短码 /hb8')
  assert.equal(variantCards.find(item => item.current)?.price, borderEarlyBirdActive ? '¥10,000' : '¥10,880', 'B 线走法卡显示早鸟价或恢复原价')
  assert.equal(variantCards.find(item => item.current)?.was, borderEarlyBirdActive ? '¥10,880' : '', 'B 线走法卡早鸟期划线原价')
  assert.equal(variantCards.find(item => !item.current)?.price, borderEarlyBirdActive ? '¥7,000' : '¥7,880', 'A 线走法卡显示早鸟价或恢复原价')
  assert.equal(variantCards.find(item => !item.current)?.was, borderEarlyBirdActive ? '¥7,880' : '', 'A 线走法卡早鸟期划线原价')
  const departureCards = await evaluate(`(()=>{const slots=[...document.querySelectorAll('#departure .departure-slot')],days=document.querySelector('#days');return {title:document.querySelector('#departure .departure-card__title')?.textContent.trim()??'',slots:slots.map(el=>({tag:el.querySelector('.departure-slot__tag')?.textContent.trim()??'',weekday:el.querySelector('.departure-slot__weekday')?.textContent.trim()??'',date:el.querySelector('.departure-slot__date')?.textContent.trim()??'',price:el.querySelector('.departure-slot__price strong')?.textContent.trim()??'',was:el.querySelector('.departure-slot__price s')?.textContent.trim()??'',status:el.querySelector('.departure-slot__status')?.textContent.trim()??'',earlyTag:el.querySelector('.departure-slot__early-tag')?.textContent.trim()??''})),all:document.querySelector('#departure .departure-all')?.textContent.trim()??'',beforeDays:slots.length>0&&!!days&&(slots[0].compareDocumentPosition(days)&Node.DOCUMENT_POSITION_FOLLOWING)>0}})()`)
  assert.equal(departureCards.title, '团期选择', '团期块标题按参考图为「团期选择」')
  assert.deepEqual(departureCards.slots.map(slot => slot.date), ['12/19', '01/01'], '团期卡片应显示 12/19 与 01/01 两个出发日期')
  assert.deepEqual(departureCards.slots.map(slot => slot.weekday), ['周六', '周五'], '团期卡片按出发地时区显示星期')
  assert.deepEqual(departureCards.slots.map(slot => slot.tag), ['圣诞', '元旦'], `角标按参考图显示主题名「圣诞 / 元旦」：${JSON.stringify(departureCards.slots)}`)
  assert.ok(departureCards.slots.every(slot => slot.price === '¥10,000' && slot.was === '¥10,880' && slot.status === '报名中'), `每张卡显示优惠价、划线原价与报名中：${JSON.stringify(departureCards.slots)}`)
  assert.ok(departureCards.slots.every(slot => slot.earlyTag === '早鸟价'), `价格区挂「早鸟价」小吊牌：${JSON.stringify(departureCards.slots)}`)
  assert.ok(departureCards.all.includes('全部团期'), '右侧保留「全部团期」入口')
  assert.equal(departureCards.beforeDays, true, '团期块应位于每日行程之前')
  await evaluate('document.querySelector("#departure .departure-all").click()')
  await waitFor('document.querySelector("#departure .departure-all").getAttribute("aria-expanded") === "true"')
  assert.equal(await evaluate('document.querySelectorAll("#departure .departure-detail__item").length'), 2, '「全部团期」展开后显示两条团期详情')
  assert.ok((await evaluate('document.querySelector("#departure .departure-detail").textContent')).includes('12月19日'), '团期详情写明 12月19日')
  await evaluate('document.querySelector("#departure .departure-all").click()')
  await waitFor('document.querySelector("#departure .departure-all").getAttribute("aria-expanded") === "false"')
  assert.equal((await navigate('/not-registered')).path, '/', '未登记短码应回首页，不得进入任意详情')
  // 一个产品多条路线（藏东 A/B 线）：B 线二维码 / 海报 / 复制地址必须定位到 B 线，不能落到 A 线。
  await navigate('/trip/cangdong-12d-b')
  await waitFor('document.querySelectorAll(".day").length === 12 && document.querySelector(".bb-qr")')
  assert.ok((await evaluate('document.title')).includes('B 线'), '应进入藏东 B 线详情页')
  // B 线每日路线标题（用户确认版；页面显示时箭头两侧空格会被去掉）
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('.day h4')].map(el=>el.textContent.trim())`), [
    '成都集合',
    '成都→理小路→结斯沟/四姑娘山→抚边乡',
    '抚边乡→达瓦神山→八美→道孚县',
    '道孚→亚青寺→甘白路→蓝松湖→白玉',
    '白玉→麦当劳线穿越→贡觉',
    '贡觉→香堆公路→察芒公路→洛隆',
    '洛隆→祥格拉冰川→三色湖→边坝',
    '边坝→八盖→日卡村→易贡藏布大峡谷→波密',
    '波密→嘎隆拉→果果塘→墨脱',
    '墨脱云海→岗云杉林→波密',
    '波密→通麦→鲁朗→色季拉山→南迦巴瓦→索松村/林芝',
    '索松村→佛掌沙丘→雅鲁藏布→巴松措→白朗沟→拉萨',
  ], 'B 线 12 天路线标题应与确认版一致')
  // 所有路线都不应再出现「出行提示」时间线节点（数据 note 字段已全部移除）
  assert.equal(await evaluate(`[...document.querySelectorAll('.day-panel .timeline-title')].filter(el=>el.textContent.trim()==='出行提示').length`), 0, '任何路线都不应显示出行提示节点')
  // 时间线节点固定顺序：餐饮 → 交通（不是用车）→ 体验 → 景点 → 住宿；「当日安排 / info」已移除，D3 五类齐全，用图标 class 校验不受文案影响
  assert.deepEqual(await evaluate(`(()=>{const day=document.querySelector('#d3');return [...day.querySelectorAll('.day-panel .timeline-event')].map(el=>[...el.querySelector('.timeline-icon').classList].find(c=>c.startsWith('is-')))})()`),
    ['is-food', 'is-car', 'is-activity', 'is-sight', 'is-stay'], 'B 线 D3 时间线顺序应为 餐饮→交通→体验→景点→住宿（无当日安排）')
  assert.equal(await evaluate(`(()=>{const day=document.querySelector('#d3');return [...day.querySelectorAll('.day-panel .timeline-event')].find(el=>el.querySelector('.timeline-icon.is-car'))?.querySelector('.timeline-title')?.textContent.trim()})()`), '交通', '交通节点标题应为「交通」而非「用车」')
  // D3 爬雪山主题活动：节点标题「雪山攀登 · 达瓦神山」，复用达瓦神山实拍图库 + 三项海拔/徒步数据
  assert.deepEqual(await evaluate(`(()=>{const day=document.querySelector('#d3');const ev=[...day.querySelectorAll('.day-panel .timeline-event')].find(el=>el.querySelector('.timeline-icon.is-activity'));const c=ev?.querySelector('.itinerary-highlight');const img=c?.querySelector('.highlight-visual img');return ev?{nodeTitle:ev.querySelector('.timeline-title')?.textContent.trim(),title:c?.querySelector('h5')?.textContent.trim(),img:img?.getAttribute('src'),stats:[...c.querySelectorAll('.highlight-stats > div')].map(d=>d.textContent.trim().replace(/\\s+/g,''))}:null})()`),
    {
      nodeTitle: '雪山攀登 · 达瓦神山', title: '达瓦神山',
      img: dawa.src,
      stats: ['最高海拔5020米', '往返徒步约6公里', '累计爬升约800米'],
    }, 'B 线 D3 节点标题应为雪山攀登 · 达瓦神山，活动卡复用达瓦神山实拍并有海拔/徒步数据')
  // 主题卡不应出现占满卡片的巨大箭头：箭头只在景点/住宿大卡片显示，活动卡无
  assert.equal(await evaluate(`(()=>{const day=document.querySelector('#d3');const ev=[...day.querySelectorAll('.day-panel .timeline-event')].find(el=>el.querySelector('.timeline-icon.is-activity'));const c=ev?.querySelector('.itinerary-highlight');return !c.querySelector('.highlight-chevron')&&!c.querySelector('.highlight-copy svg')})()`), true, '主题活动卡不应显示箭头（避免巨大 chevron）')
  // 活动卡说明与数据面板应跨满整行：非景点展开卡用 display:contents + details 跨列（源码级断言，不依赖展开态 rect）
  assert.equal(await evaluate(`(()=>{const rules=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return[]}});const sel='.trip-page .itinerary-highlight:not(.is-compact):not(.is-sight-card) .highlight-copy';const r=rules.find(x=>x.selectorText===sel);return !!r&&r.style.display==='contents'})()`), true, '活动卡详情应跨满整行，消除左侧留白')
  // D4 皮划艇主题活动：节点标题「蓝松湖皮划艇」，复用蓝松湖实拍图库
  assert.deepEqual(await evaluate(`(()=>{const day=document.querySelector('#d4');const ev=[...day.querySelectorAll('.day-panel .timeline-event')].find(el=>el.querySelector('.timeline-icon.is-activity'));const c=ev?.querySelector('.itinerary-highlight');return ev?{nodeTitle:ev.querySelector('.timeline-title')?.textContent.trim(),title:c?.querySelector('h5')?.textContent.trim(),category:c?.querySelector('.highlight-category')?.textContent.trim(),img:c?.querySelector('.highlight-visual img')?.getAttribute('src')}:null})()`),
    { nodeTitle: '蓝松湖皮划艇', title: '蓝松湖皮划艇', category: '湖泊体验', img: lansong.src }, 'B 线 D4 节点标题应为蓝松湖皮划艇，活动卡复用蓝松湖实拍')
  // B 线 D11 已去掉白普隆沟、南迦巴瓦峰归入 D11：景点节点含 鲁朗林海/色季拉山/南迦巴瓦峰
  assert.deepEqual(await evaluate(`(()=>{const d11=document.querySelector('#d11');const node=[...d11.querySelectorAll('.day-panel .timeline-event')].find(el=>el.querySelector('.timeline-title')?.textContent.trim()==='景点');return [...node.querySelectorAll('.timeline-highlights h5')].map(el=>el.textContent.trim())})()`),
    ['鲁朗林海', '色季拉山', '南迦巴瓦峰'], 'B 线 D11 景点节点应为 鲁朗林海/色季拉山/南迦巴瓦峰，不含白普隆沟')
  assert.deepEqual(await evaluate(`(()=>{const d12=document.querySelector('#d12');const node=[...d12.querySelectorAll('.day-panel .timeline-event')].find(el=>el.querySelector('.timeline-title')?.textContent.trim()==='景点');return [...node.querySelectorAll('.timeline-highlights h5')].map(el=>el.textContent.trim())})()`),
    ['佛掌沙丘', '巴松措', '白朗沟'], 'B 线 D12 景点应为 佛掌沙丘/巴松措/白朗沟，雅鲁藏布大峡谷已移除')
  // 巴松措 / 白朗沟冬季实拍直链：巴松措 2 张（封面 (1)）、白朗沟 5 张（封面无编号那张）
  const d12Imgs = await evaluate(`(()=>{const d12=document.querySelector('#d12');return ['巴松措','白朗沟'].map(n=>{const c=[...d12.querySelectorAll('.day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()===n);return {name:n,src:c?.querySelector('.highlight-visual img')?.getAttribute('src'),alt:c?.querySelector('.highlight-visual img')?.getAttribute('alt'),clickable:c?.classList.contains('is-clickable')}})})()`)
  assert.equal(d12Imgs.length, 2, 'B 线 D12 应有巴松措 / 白朗沟两张卡')
  assert.ok(d12Imgs[0].src?.includes('/linshi/basongcuo/') && d12Imgs[0].src.endsWith('%20%281%29.jpg'), '巴松措封面应为指定的 (1).jpg')
  assert.ok(d12Imgs[0].alt?.includes('巴松措'), '巴松措封面 alt 应有描述')
  assert.ok(d12Imgs[1].src?.includes('/linshi/bailanggou/') && d12Imgs[1].src.endsWith('%E4%B8%8B%E9%9B%AA%E4%BA%86.jpg'), '白朗沟封面应为指定的无编号那张')
  assert.ok(d12Imgs[1].alt?.includes('白朗沟'), '白朗沟封面 alt 应有描述')
  assert.ok(d12Imgs.every(x => x.clickable), '巴松措 / 白朗沟都应可点开图库')
  // 巴松措图库 2 张、白朗沟图库 5 张，第一张均与封面一致
  for (const [name, count] of [['巴松措', 2], ['白朗沟', 5]]) {
    await evaluate(`(()=>{const d12=document.querySelector('#d12');[...d12.querySelectorAll('.itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='${name}').click();return 1})()`)
    await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
    assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), count, `${name}图库应 ${count} 张`)
    assert.equal(await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")'), d12Imgs.find(x => x.name === name).src, `${name}图库第一张应与封面一致`)
    await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
    await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  }
  assert.equal(await evaluate(`(()=>{const d11=document.querySelector('#d11');return {text:d11.textContent,html:d11.innerHTML};})().text.includes('白普隆沟')`), false, 'B 线 D11 任何可见文字都不应再出现白普隆沟')
  // B 线费用包含「装备体验」应含新增的头灯 / 雪套 / 登山杖 / 冰爪
  const bGear = await evaluate(`(()=>{const items=[...document.querySelectorAll('#cost .cost-panel .cost-item')];const gear=items.find(el=>el.querySelector('.cost-item__label')?.textContent.trim()==='装备体验');return gear?.querySelector('.cost-item__description')?.textContent.trim()??null})()`)
  assert.ok(bGear && ['头灯', '雪套', '登山杖', '冰爪'].every(item => bGear.includes(item)), `B 线装备体验应含 头灯/雪套/登山杖/冰爪，实际：${bGear}`)
  assert.equal(await evaluate('document.querySelectorAll("#refund .refund-row").length'), 6, 'B 线同样展示 6 条通用退订条款')
  await scrollThroughHeroEnd('top()+200')
  await evaluate('document.querySelector(".bb-qr").click()')
  await waitFor('document.querySelector(".qr-dialog").open && document.querySelector(".qr-dialog .qr-image")')
  await evaluate('document.querySelector(".qr-dialog .share-link__btn").click()')
  await waitFor('document.querySelector(".qr-dialog .share-link__fallback")')
  const bShareUrl = await evaluate('document.querySelector(".qr-dialog .share-link__fallback").value')
  assert.ok(bShareUrl.includes('/cd2'), `B 线分享地址应为 B 线短码 /cd2，实际 ${bShareUrl}`)
  assert.ok(!bShareUrl.includes('cangdong-12d'), '分享地址不得暴露路线 slug')
  assert.notEqual(bShareUrl, aShareUrl, 'A/B 线的分享地址必须不同')
  assert.equal(await evaluate('document.querySelector(".qr-dialog .poster-save").getAttribute("download")'), 'cangdong-12d-b-qrcode.png', 'B 线二维码文件名应带 B 线 slug')
  await evaluate('document.querySelector(".qr-dialog .poster-close").click()')
  await waitFor('!document.querySelector(".qr-dialog").open')
  await evaluate('document.querySelector(".bb-poster").click()')
  await waitFor('document.querySelector(".poster-dialog:not(.qr-dialog)").open && document.querySelector(".poster-dialog:not(.qr-dialog) .poster-image")')
  await evaluate('document.querySelector(".poster-dialog:not(.qr-dialog) .share-link__btn").click()')
  await waitFor('document.querySelector(".poster-dialog:not(.qr-dialog) .share-link__fallback")')
  const bPosterUrl = await evaluate('document.querySelector(".poster-dialog:not(.qr-dialog) .share-link__fallback").value')
  assert.equal(bPosterUrl, bShareUrl, 'B 线海报与二维码应指向同一地址')
  await evaluate('document.querySelector(".poster-dialog:not(.qr-dialog) .poster-close").click()')
  await waitFor('!document.querySelector(".poster-dialog:not(.qr-dialog)").open')
  // B 线景点节点：甲居藏寨已从 D3 移除，D2/D3 都不含
  assert.deepEqual(await evaluate(`(()=>{const names=n=>{const day=document.querySelector('#'+n),node=[...day.querySelectorAll('.day-panel .timeline-event')].find(el=>el.querySelector('.timeline-title')?.textContent.trim()==='景点');return node?[...node.querySelectorAll('.timeline-highlights h5')].map(el=>el.textContent.trim()):null};return {d2:names('d2'),d3:names('d3')}})()`),
    { d2: ['理小路', '结斯沟'], d3: ['达瓦神山'] }, 'D2/D3 景点均不含甲居藏寨')
  assert.equal(await evaluate(`document.querySelectorAll('#d2 .day-panel .itinerary-highlight img[src*=danba-jiaju],#d3 .day-panel .itinerary-highlight img[src*=danba-jiaju]').length`), 0, 'D2/D3 不应再有甲居藏寨图片')
  // 每天早上酒店含早：D2–D12 有独立「餐饮」时间线节点（含早），D1 集合日没有
assert.deepEqual(await evaluate(`(()=>{const has=n=>[...document.querySelectorAll('#'+n+' .day-panel .timeline-event')].some(el=>el.querySelector('.timeline-icon.is-food')&&el.textContent.includes('酒店含早'));return {d1:has('d1'),d2:has('d2'),d11:has('d11'),d12:has('d12'),icon:document.querySelector('#d2 .timeline-icon.is-food img')?.getAttribute('src')}})()`),
  { d1: false, d2: true, d11: true, d12: true, icon: 'https://static.aboutmeking.cn/common/route/food-tray.png' }, '餐饮节点应在 D2–D12 独立出现并含早，D1 不出现')
  // B 线 D1 集合日主题节点「行前会议」：旗标(activity)图标，位于集合与住宿之间
  assert.deepEqual(await evaluate(`(()=>{const d1=document.querySelector('#d1');const ev=[...d1.querySelectorAll('.day-panel .timeline-event')];return ev.map(e=>({title:e.querySelector('.timeline-title')?.textContent.trim(),icon:[...e.querySelector('.timeline-icon').classList].find(c=>c.startsWith('is-'))}))})()`),
    [
      { title: '集合', icon: 'is-gather' },
      { title: '行前会议', icon: 'is-activity' },
      { title: '住宿', icon: 'is-stay' },
    ], 'B 线 D1 时间线应为 集合→行前会议(主题)→住宿，主题用旗标图标')
  // 行前会议只是一段文字，不套亮点卡
  assert.deepEqual(await evaluate(`(()=>{const d1=document.querySelector('#d1');const ev=[...d1.querySelectorAll('.day-panel .timeline-event')].find(e=>e.querySelector('.timeline-title')?.textContent.trim()==='行前会议');return {cards:ev.querySelectorAll('.itinerary-highlight').length,bullets:ev.querySelectorAll('.timeline-lines li').length,text:ev.querySelector('.timeline-description')?.textContent.trim()}})()`),
    { cards: 0, bullets: 0, text: '傍晚行前会：领队讲清 12 天路书、车辆与座位安排、证件与装备清单。' }, '行前会议应仅以无列表圆点的普通段落呈现，不生成卡片')
  // B 线 D1 成都集合酒店：名称 / 豪华型 / 6 张携程图库（外链直用，含水印参数）
  const bHotel = await evaluate(`(()=>{const d1=document.querySelector('#d1');const h=[...d1.querySelectorAll('.day-panel .itinerary-highlight')].find(el=>el.textContent.includes('成都金融城双子塔城际酒店'));if(!h)return null;return {name:h.querySelector('h5')?.textContent.trim(),category:h.querySelector('.highlight-category')?.textContent.trim(),desc:h.querySelector('.highlight-copy p')?.textContent.trim(),clickable:h.classList.contains('is-clickable'),img:h.querySelector('.highlight-visual img')?.getAttribute('src')}})()`)
  assert.ok(bHotel && bHotel.name === '成都金融城双子塔城际酒店', 'B 线 D1 应显示指定成都集合酒店')
  // 酒店名过长应单行省略号，不折行
  assert.equal(await evaluate(`(()=>{const d1=document.querySelector('#d1');const h=[...d1.querySelectorAll('.day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('金融城'));const t=h.querySelector('h5');const cs=getComputedStyle(t);const r=t.getBoundingClientRect();return cs.whiteSpace==='nowrap'&&cs.textOverflow==='ellipsis'&&r.height< parseFloat(cs.lineHeight)*2})()`), true, '酒店名应单行省略号，不折行')
  assert.equal(bHotel.category, '豪华型', '集合酒店应为豪华型')
  assert.equal(bHotel.clickable, true, '酒店图应可点开图库')
  assert.ok(bHotel.img?.startsWith('https://dimg04.c-ctrip.com/images/'), '封面图应使用用户给的携程链接')
  const bHotelThumbs = await evaluate(`document.querySelectorAll('.highlight-gallery[open] .gallery-thumbs button').length`)
  assert.equal(bHotelThumbs, 0, '图库未打开时不应有缩略图')
  await evaluate(`[...document.querySelectorAll('#d1 .day-panel .itinerary-highlight')].find(el=>el.textContent.includes('成都金融城双子塔城际酒店')).click()`)
  await waitFor(`[...document.querySelectorAll('.highlight-gallery')].some(d=>d.open)`)
  assert.equal(await evaluate(`[...document.querySelectorAll('.highlight-gallery')].find(d=>d.open).querySelectorAll('.gallery-thumbs button').length`), 6, '酒店图库应有 6 张图')
  await evaluate(`[...document.querySelectorAll('.highlight-gallery')].find(d=>d.open).querySelector('.gallery-close').click()`)
  await waitFor(`![...document.querySelectorAll('.highlight-gallery')].some(d=>d.open)`)
  // B 线 D2 住宿：月栖山居 + 3 张用户提供的本地实拍（封面=第1张）
  const d2Stay = await evaluate(`(async()=>{const d2=document.querySelector('#d2');const h=[...d2.querySelectorAll('.day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='月栖山居');if(!h)return null;const img=h.querySelector('.highlight-visual img');if(img){img.loading='eager';await img.decode().catch(()=>{})}return {name:h.querySelector('h5')?.textContent.trim(),category:h.querySelector('.highlight-category')?.textContent.trim(),img:img?.getAttribute('src'),loaded:img?.naturalWidth>0}})()`)
  assert.deepEqual(d2Stay, { name: '月栖山居', category: '舒适型', img: '/assets/img/stay/yueqi-shanju-1.webp', loaded: true }, 'B 线 D2 应显示月栖山居及本地封面图')
  // 住宿卡与景点卡同版式：大卡片、1px 细边、方形缩略图、朴素分类（无药丸）、标题箭头
  assert.equal(await evaluate(`(()=>{const h=[...document.querySelectorAll('#d2 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='月栖山居');const cat=h.querySelector('.highlight-category');const cs=getComputedStyle(cat);const v=h.querySelector('.highlight-visual').getBoundingClientRect();return h.classList.contains('is-sight-card')&&getComputedStyle(h).borderTopWidth==='1px'&&Math.abs(v.width-v.height)<=1&&cs.borderRadius==='0px'&&cs.backgroundColor==='rgba(0, 0, 0, 0)'&&!!h.querySelector('.highlight-chevron')})()`), true, '住宿卡应与景点卡同版式（暖白细边、方形缩略图、朴素分类、箭头）')
  await evaluate(`[...document.querySelectorAll('#d2 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='月栖山居').click()`)
  await waitFor(`[...document.querySelectorAll('.highlight-gallery')].some(d=>d.open)`)
  assert.equal(await evaluate(`[...document.querySelectorAll('.highlight-gallery')].find(d=>d.open).querySelectorAll('.gallery-thumbs button').length`), 3, '月栖山居图库应有 3 张图')
  await evaluate(`[...document.querySelectorAll('.highlight-gallery')].find(d=>d.open).querySelector('.gallery-close').click()`)
  await waitFor(`![...document.querySelectorAll('.highlight-gallery')].some(d=>d.open)`)
  await scrollThroughHeroEnd('0')
  await navigate('/trip/cangdong-12d')
  await waitFor('document.querySelectorAll(".day").length === 12')
  // 手帐：长图完整内联在页面里（无全屏弹层 / 展开按钮 / 打开链接），白卡片不裁剪
  assert.equal(await evaluate('document.querySelectorAll(".longform-viewer, .longform-close, .story-link, .story-cover, .story-expand").length'), 0, '手帐不应有全屏查看层 / 展开按钮 / 打开链接 / 文本入口')
  assert.equal(await evaluate('document.querySelector("#route-story h2")?.textContent.trim()'), '图文详情', '长图区应有「图文详情」标题')
  assert.equal(await evaluate('document.querySelectorAll("#route-story h2 .section-icon").length'), 1, '「图文详情」标题前应有一个图标')
  const story = await evaluate(`(()=>{const fig=document.querySelector('.story-figure'),img=fig.querySelector('img'),cs=getComputedStyle(fig);return {
    box:Math.round(fig.getBoundingClientRect().height),natural:Math.round(img.getBoundingClientRect().height),
    maxHeight:cs.maxHeight,overflow:cs.overflow,overflowX:document.documentElement.scrollWidth<=innerWidth+1,
    radius:cs.borderTopLeftRadius,padding:cs.paddingTop,src:img.getAttribute('src'),
  }})()`)
  assert.equal(story.maxHeight, 'none', '长图容器不应设高度上限')
  assert.ok(Math.abs(story.box - story.natural) <= 2, `应完整展示长图且满铺无白边（fig=${story.box}, img=${story.natural}）`)
  assert.equal(story.overflowX, true, '不应产生横向滚动')
  assert.equal(story.radius, '16px', '长图卡片仍应有圆角')
  assert.equal(story.padding, '0px', '长图应满铺卡片、无内边距白边')
  assert.ok(story.src?.startsWith('/assets/img/marketing/cangdong-12d-longform'), '应加载本路线手帐长图')
  // 单线路线（措美）：没有总览区块，导航也没有「总览」
  assert.equal((await navigate('/trip/cuomei-2d')).path, '/trip/cuomei-2d')
  await waitFor('document.querySelectorAll(".day").length === 2')
  assert.equal(await evaluate('document.querySelector("#overview") === null && document.querySelector(".route-variant-wrap, .day-variant, .day-jump__variant") === null'), true, '单线路线不应有总览 / 选择卡')
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".nav__links a")).map(el=>el.textContent.trim())'), ['行程', '费用', '用车', 'FAQ', '提示'], '措美导航没有「总览」')
  assert.equal((await navigate('/trip/cangdong-12d')).path, '/trip/cangdong-12d')
  await waitFor('document.querySelectorAll(".day").length === 12')
  for (const width of [390, 1280]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 600 }, sessionId)
    await evaluate('new Promise(requestAnimationFrame)')
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), true)
    assert.ok(await evaluate('document.querySelector(".bb-actions").getBoundingClientRect().right <= innerWidth + 1'), `${width} 宽下底栏按钮不应溢出`)
    // 收起态预览是横向滚动轨道，不换行：D12 现在有 3 个景点，必须单行排列
    assert.equal(await evaluate(`(()=>{const p=document.querySelector('#d12 .day-previews'),track=p.querySelector('.day-previews-track');const cards=[...p.querySelectorAll('.itinerary-highlight')];return getComputedStyle(track).display==='flex'&&new Set(cards.map(c=>Math.round(c.getBoundingClientRect().top))).size===1})()`), true, `${width} 宽下 D12 三个景点预览应单行横向排列，不换行`)
    // 收起态预览图（横向滚动条）：移动端贴到卡片右缘（负 margin 抵消卡片 padding），滑到末尾最后一张也不留白边；PC 保留卡片 padding，不在此断言
    if (width === 390) {
      // 玻璃卡有 1px 描边，预览贴边允许 ±1px 误差（逻辑仍是贴右缘、无白边）
      const previewEdge = await evaluate(`(()=>{const p=document.querySelector('#d12 .day-previews'),card=p.closest('.itinerary-card'),pr=p.getBoundingClientRect(),cr=card.getBoundingClientRect();p.scrollLeft=p.scrollWidth;const imgs=[...p.querySelectorAll('.itinerary-highlight')],last=imgs.at(-1)?.getBoundingClientRect();const gap=last?Math.round(pr.right-last.right):null;p.scrollLeft=0;return {edge:Math.round(pr.right-cr.right),gap}})()`)
      assert.ok(Math.abs(previewEdge.edge) <= 1 && previewEdge.gap === 0, '移动端预览图应贴卡片右缘，无白边')
    }
    assert.equal(await evaluate(`(()=>{const fig=document.querySelector('.story-figure'),img=fig.querySelector('img'),diff=fig.getBoundingClientRect().height-img.getBoundingClientRect().height;return Math.abs(diff)<=2&&getComputedStyle(fig).maxHeight==='none'})()`), true, `${width} 宽下手帐长图应完整内联不裁剪且满铺`)
    assert.deepEqual(await evaluate(`(()=>{const panels=[...document.querySelectorAll('#cost .cost-panel')],panel=panels[0],grid=panel.querySelector('.cost-items'),items=[...grid.children],excluded=panels[1],rect=panel.getBoundingClientRect(),excludedRect=excluded.getBoundingClientRect(),style=getComputedStyle(panel),excludedStyle=getComputedStyle(excluded);return {padding:[style.paddingTop,style.paddingRight,style.paddingBottom,style.paddingLeft],sameStyle:style.backgroundColor===excludedStyle.backgroundColor&&style.border===excludedStyle.border&&style.borderRadius===excludedStyle.borderRadius&&style.padding===excludedStyle.padding,columns:new Set(items.map(item=>Math.round(item.getBoundingClientRect().left))).size,lastSpans:items.at(-1).getBoundingClientRect().width>=rect.width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-2,gridColumn:[getComputedStyle(items.at(-1)).gridColumnStart,getComputedStyle(items.at(-1)).gridColumnEnd],excludedAligned:Math.abs(excludedRect.left-rect.left)<1,excludedGap:Math.round(excludedRect.top-rect.bottom),betweenPanels:Math.round(excludedRect.top-rect.bottom)}})()`), {
      padding: width === 390 ? ['24px', '20px', '24px', '20px'] : ['32px', '32px', '32px', '32px'],
      columns: width === 390 ? 1 : 2,
      lastSpans: true, // 390 单列时末项天然撑满，真正的「不跨列」由 gridColumn auto/auto 断言
      gridColumn: width === 390 ? ['auto', 'auto'] : ['1', '-1'],
 excludedAligned: true,
      sameStyle: true,
      excludedGap: width === 390 ? 16 : 24,
      betweenPanels: width === 390 ? 16 : 24,
    }, `${width} 宽费用面板 padding、同样式、间距与跨列`)
    if (width === 1280) assert.equal(await evaluate(`(()=>{const wrap=document.querySelector('#cost .wrap'),left=wrap.querySelector('h2').getBoundingClientRect().left,width=wrap.getBoundingClientRect().width;return [...wrap.querySelectorAll('.cost-panel')].every(element=>{const rect=element.getBoundingClientRect();return Math.abs(rect.left-left)<1&&Math.abs(rect.width-width)<1})})()`), true, '费用面板应与 h2 同左轴且铺满 .wrap')
  }
  await navigate('/trip/zangnan-6d')
  await waitFor('document.querySelectorAll(".day").length === 6')
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 844, deviceScaleFactor: 1, mobile: false }, sessionId)
  // 藏南 D2 已删「哲古草原」、D4 已删「措玉村」景点：展开卡片与预览都不得再出现
  await evaluate(`(()=>{for(const id of ['d2','d4']){const d=document.querySelector('#'+id);if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click()}return 1})()`)
  await evaluate('new Promise(r=>setTimeout(r,200))')
  assert.equal(await evaluate(`(()=>{const t=[...document.querySelectorAll('#d2 .day-panel .itinerary-highlight h5, #d4 .day-panel .itinerary-highlight h5')].map(e=>e.textContent);return !t.some(x=>/哲古草原|措玉村/.test(x))})()`), true, '藏南 D2/D4 不应再有哲古草原 / 措玉村景点卡')
  // 藏南 D4 赛卡古托寺：用户提供的实拍素材应作为封面，单图无图库弹层
  const sekhar = await evaluate(`(async()=>{
    const card=[...document.querySelectorAll('#d4 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('赛卡古托'));
    const img=card?.querySelector('.highlight-visual img');
    if(img){img.loading='eager';await img.decode().catch(()=>{})}
    return {src:img?.getAttribute('src'),ok:img?.naturalWidth>0}
  })()`)
  assert.equal(sekhar.src, '/assets/img/itinerary/sekhar-temple-1.webp', '藏南 D4 赛卡古托寺封面应为用户提供的本地素材')
  assert.equal(sekhar.ok, true, '赛卡古托寺封面图片应真实加载成功')
  await evaluate(`(()=>{for(const id of ['d2','d4']){const d=document.querySelector('#'+id);if(d.classList.contains('is-expanded'))d.querySelector('.day-heading').click()}return 1})()`)
  // 藏南 D5 库拉岗日：新 CDN 图做封面（gallery 第一），旧 kulagangri-2/-3 保留在后续 → 图库 3 张
  await evaluate(`(()=>{const d=document.querySelector('#d5');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  const znKlg = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d5 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('库拉岗日'));const img=card?.querySelector('.highlight-visual img');return {src:img?.getAttribute('src'),title:card?.querySelector('h5')?.textContent.trim()}})()`)
  assert.ok(znKlg.src?.includes('/KuLaGangRi/ogfVtW7HBfDep0xEVlFpaIALJ0A3QgF0kxAQ5A~tplv-dy-aweme-images_q75.webp'), '藏南库拉岗日封面应为新的库拉岗日 CDN 图')
  await evaluate(`(()=>{const card=[...document.querySelectorAll('#d5 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('库拉岗日'));card.click();return 1})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 3, '藏南库拉岗日图库应 3 张（新封面 + 2 张旧图）')
  assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).includes('/KuLaGangRi/ogfVtW7HBfDep0xEVlFpaIALJ0A3QgF0kxAQ5A~tplv-dy-aweme-images_q75.webp'), '图库第一张应为新封面')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // 藏南 D6 桑耶寺（5 图）/ 雍布拉康（4 图）：用户提供素材，封面=第一张，图库张数正确
  await evaluate(`(()=>{const d=document.querySelector('#d6');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  await evaluate('new Promise(r=>setTimeout(r,200))')
  const d6imgs = await evaluate(`(()=>{const pick=k=>{const c=[...document.querySelectorAll('#d6 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes(k));const img=c?.querySelector('.highlight-visual img');return {src:img?.getAttribute('src'),ok:img?.naturalWidth>0}};return {samye:pick('桑耶寺'),yumbu:pick('雍布拉康')}})()`)
  assert.equal(d6imgs.samye.src, '/assets/img/itinerary/samye-temple-1.webp', '桑耶寺封面应为第一张素材')
  assert.equal(d6imgs.yumbu.src, '/assets/img/itinerary/yumbulagang-1.webp', '雍布拉康封面应为第一张素材')
  assert.equal(d6imgs.samye.ok && d6imgs.yumbu.ok, true, 'D6 两景点封面图应真实加载')
  for (const [name, n] of [['桑耶寺', 5], ['雍布拉康', 4]]) {
    await evaluate(`(()=>{const c=[...document.querySelectorAll('#d6 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('${name}'));c.click();return 1})()`)
    await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
    assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), n, `${name}图库应为 ${n} 张`)
    await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
    await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  }
  await evaluate(`(()=>{const d=document.querySelector('#d6');if(d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  assert.equal(await evaluate(`(()=>{const panel=document.querySelectorAll('#cost .cost-panel')[1],items=[...panel.querySelectorAll('.cost-item')],last=items.at(-1),rect=panel.getBoundingClientRect(),style=getComputedStyle(panel);return items.length===3&&getComputedStyle(last).gridColumnStart==='1'&&getComputedStyle(last).gridColumnEnd==='-1'&&last.getBoundingClientRect().width>=rect.width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-2})()`), true, '藏南三项不含的末项在桌面跨两列')
  // 吸顶导航 / 底栏卡住回归：按 scrollY > 首屏底部 - 导航高 现算，不能依赖 IntersectionObserver 的跨越事件。
  // 1280×800 下首屏底部标记在视口外（Hero 高 803），瞬时回顶时 IO 不触发 → 两条栏曾卡在已显示。
  const barsState = () => evaluate('({nav:document.querySelector(".nav").classList.contains("is-on"),bar:document.querySelector(".bottom-bar").classList.contains("on"),y:Math.round(scrollY)})')
  const settle = ms => evaluate(`new Promise(r=>setTimeout(r,${ms}))`)
  const waitScrollIdle = () => evaluate(`new Promise(resolve=>{let last=-1,still=0;const tick=()=>{if(Math.abs(scrollY-last)<1)still++;else{still=0;last=scrollY}still>=6?resolve(Math.round(scrollY)):setTimeout(tick,50)};tick()})`)
  for (const [width, height] of [[1280, 800], [1280, 720], [390, 844]]) {
    const label = `${width}×${height}`
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 }, sessionId)
    await send('Page.navigate', { url: 'about:blank' }, sessionId)
    await send('Page.navigate', { url: `${baseUrl}/trip/cangdong-12d` }, sessionId)
    await waitFor('document.querySelectorAll(".day").length === 12')
    await settle(500)
    assert.deepEqual(await barsState(), { nav: false, bar: false, y: 0 }, `${label} 刚进入详情页两条栏应收起`)
    // (a) 滚到底再回顶：先点回顶按钮（平滑），再瞬时回顶（IO 会漏掉的情形），两条栏都必须回到收起态
    await evaluate('scrollTo({top:document.documentElement.scrollHeight,behavior:"instant"})')
    await settle(500)
    assert.deepEqual(await evaluate('({nav:document.querySelector(".nav").classList.contains("is-on"),bar:document.querySelector(".bottom-bar").classList.contains("on")})'), { nav: true, bar: true }, `${label} 滚到页底两条栏应显示`)
    await evaluate('document.querySelector(".backtop").click()')
    // 页面变长后平滑回顶可能超过 waitScrollIdle 的静止窗口，等真正到 0 再判定
    await evaluate('new Promise(resolve=>{let wait=0;const tick=()=>{if(Math.round(scrollY)===0||wait++>100)resolve();else setTimeout(tick,50)};tick()})')
    assert.equal(await waitScrollIdle(), 0, `${label} 点回顶按钮应回到顶部`)
    await settle(300)
    assert.deepEqual(await barsState(), { nav: false, bar: false, y: 0 }, `${label} (a) 点回顶后两条栏应回到收起态`)
    await evaluate('scrollTo({top:document.documentElement.scrollHeight,behavior:"instant"})')
    await settle(400)
    await evaluate('scrollTo({top:0,behavior:"instant"})')
    await settle(400)
    assert.deepEqual(await barsState(), { nav: false, bar: false, y: 0 }, `${label} (a) 瞬时回顶后两条栏应收起`)
    // (b) 点导航「提示」：先滚进行程区让导航出现，再点；落点后两条栏都应显示且「提示」为当前项
    await evaluate('scrollTo({top:document.querySelector("#days").getBoundingClientRect().top+scrollY+400,behavior:"instant"})')
    await settle(500)
    await evaluate('document.querySelector(".nav__links a[href=\'#tips\']").click()')
    await waitScrollIdle()
    await settle(300)
    const afterNav = await barsState()
    assert.equal(afterNav.nav && afterNav.bar, true, `${label} (b) 点导航「提示」后两条栏应显示`)
    assert.equal(await evaluate('document.querySelector(".nav__links a.active")?.getAttribute("href")'), '#tips', `${label} (b) 当前项应为「提示」`)
    // (c) 刷新带 hash 的地址（当前 URL 已是 #tips，位置在首屏之下）：无论浏览器是否恢复滚动位置，
    // 两条栏的状态都必须与位置一致（首屏之下 → 显示；停在首屏 → 收起），不能卡在旧状态
    const expectedOn = 'scrollY > document.querySelector("#hero-end").getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(document.querySelector(".trip-page")).getPropertyValue("--nav-h"))'
    await send('Page.reload', {}, sessionId)
    await waitFor('document.querySelectorAll(".day").length === 12')
    await settle(1800)
    const hashState = await barsState()
    assert.equal(hashState.nav, await evaluate(expectedOn), `${label} (c) 刷新后吸顶导航状态应与位置一致（y=${hashState.y}）`)
    assert.equal(hashState.bar, hashState.nav, `${label} (c) 刷新后底栏应与导航成对`)
    // 带 hash 直接打开：应用不在首次进入时滚动，停在首屏 → 两条栏收起且不残留
    await send('Page.navigate', { url: 'about:blank' }, sessionId)
    await send('Page.navigate', { url: `${baseUrl}/trip/cangdong-12d#tips` }, sessionId)
    await waitFor('document.querySelectorAll(".day").length === 12')
    await settle(1200)
    const openState = await barsState()
    assert.equal(openState.nav, await evaluate(expectedOn), `${label} (c) 带 hash 打开后导航状态应与位置一致（y=${openState.y}）`)
    assert.equal(openState.bar, openState.nav, `${label} (c) 带 hash 打开后底栏应与导航成对`)
  }
  // 换线不占用浏览历史：A/B 是同一张路线卡的两种走法，换线用 replace（RouteSwitch / VariantMenu），
  // 详情页在历史栈里只留一条，点返回应回到进入前的上一个页面（首页），而不是在 A/B 之间后退。
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId)
  await send('Page.navigate', { url: 'about:blank' }, sessionId)
  await send('Page.navigate', { url: `${baseUrl}/` }, sessionId)
  await waitFor('document.querySelector("#route-list .trip-card-link")')
  await evaluate('document.querySelector("#route-list .trip-card-link").click()')
  await waitFor('document.querySelector("#overview a.route-variant__item")')
  const lenBeforeSwitch = await evaluate('history.length')
  await evaluate('document.querySelector("#overview a.route-variant__item").click()')
  await waitFor('location.pathname === "/cd2"', 'A/B 换线后地址栏应为 B 线短码，不暴露 slug')
  assert.equal(await evaluate('history.length'), lenBeforeSwitch, 'A/B 换线不应新增浏览历史（replace）')
  assert.ok((await evaluate('location.hash')).includes('route-variant'), '换线后仍停在总览选择卡锚点')
  // Hero 返回按钮：视觉圆环 30px 与 14px 品牌字协调，触控区仍 40px
  assert.equal(await evaluate(`(()=>{const b=document.querySelector('.trip-hero .back-btn');const ring=b.querySelector('.ring');const svg=ring.querySelector('svg');const br=b.getBoundingClientRect(),rr=ring.getBoundingClientRect(),sr=svg.getBoundingClientRect();return Math.round(br.width)===40&&Math.round(rr.width)===30&&Math.round(sr.width)===12})()`), true, 'Hero 返回按钮应 40px 触控区 / 30px 圆环 / 12px 箭头')
  await evaluate('document.querySelector(".trip-hero .back-btn").click()')
  await waitFor('location.pathname === "/"')
  assert.equal(await evaluate('location.pathname'), '/', '详情页点返回应回到上一个页面（首页），而非退回 A 线')
  // 每日行程里的换线菜单（VariantMenu）同样不应压历史
  await send('Page.navigate', { url: `${baseUrl}/trip/cangdong-12d` }, sessionId)
  await waitFor('document.querySelectorAll(".day").length === 12')
  const pathBeforeMenu = await evaluate('location.pathname')
  assert.equal(pathBeforeMenu, '/trip/cangdong-12d')

  // 换线菜单必须用不透明实底挡住底层（天数导航/行程卡正文），否则 8% 玻璃填充会让文字透出、与选项叠成一团
  await evaluate(`document.querySelector('[data-variant-trigger]').click()`)
  await waitFor('document.querySelector(".variant-menu")')
  const menuStyle = await evaluate(`(()=>{const m=document.querySelector('.variant-menu'),cs=getComputedStyle(m);return {bg:cs.backgroundColor,blur:cs.webkitBackdropFilter||cs.backdropFilter,shadow:cs.boxShadow}})()`)
  assert.ok(menuStyle.bg === 'rgb(11, 19, 34)', `换线菜单应为不透明深墨底、不透出底层文字（实际 ${menuStyle.bg}）`)
  assert.ok(menuStyle.blur.includes('blur(') && menuStyle.shadow !== 'none', '换线菜单应有玻璃模糊与阴影')
  await evaluate(`document.querySelector('[data-variant-trigger]').click()`)
  await waitFor('!document.querySelector(".variant-menu")')

  // 第四条路线 zhufeng-9d：9 天 8 晚珠峰环线，住宿图用携程原始链接、封面与轮播均用景点图、报价 ¥11800
  await send('Page.navigate', { url: `${baseUrl}/trip/zhufeng-9d` }, sessionId)
  await waitFor('document.querySelectorAll(".day").length === 9')
  assert.equal(await evaluate('document.title.includes("珠峰环线")'), true, '新路线详情页标题应正确')
  assert.equal(await evaluate('document.querySelectorAll(".hero-carousel__dot").length'), 4, '新路线首屏轮播应 4 张景点图')
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".hero-carousel__img")].map(img => img.getAttribute("src"))').then(srcs => srcs.filter(src => src.includes("dimg04.c-ctrip.com"))), [], '珠峰首屏轮播不应出现酒店图')
  const zfPrice = await evaluate('document.body.innerText')
  assert.ok(zfPrice.includes('11,800'), '新路线应显示报价 ¥11,800')
  assert.ok(!zfPrice.includes('价格待定'), '新路线已报价，不应再显示价格待定')
  assert.deepEqual(await evaluate(`(()=>{const text=document.querySelector('#cost')?.innerText||'';return {gear:text.includes('装备体验'),oxygen:text.includes('随车医用氧气'),poles:text.includes('登山杖（按需借用）')}})()`), { gear: true, oxygen: true, poles: true }, '珠峰费用包含应有装备体验：医用氧气与登山杖')
  assert.deepEqual(await evaluate(`(()=>{const map={d1:'拉萨城际酒店',d2:'措玉酒店',d3:'维也纳酒店',d4:'君悦豪廷',d7:'定日县政府店',d8:'日喀则扎什伦布寺步行街亚朵酒店'},out={};for(const [day,name] of Object.entries(map)){const card=[...document.querySelectorAll('#'+day+' .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes(name));out[day]=card?.querySelector('.highlight-category')?.textContent.trim()}return out})()`), { d1: '高档型', d2: '高档型', d3: '高档型', d4: '经济型', d7: '高档型', d8: '高档型' }, '珠峰住宿档次应为 D1/D2/D3/D7/D8 高档型、D4 经济型')
  // 出行提示末尾：最后一张卡片即使处于 v-reveal 入场位移中，也不能越过黑色页脚被裁切
  assert.equal(await evaluate(`(()=>{const tips=document.querySelector('#tips'),last=tips.querySelector('.tip:last-child'),footer=document.querySelector('footer');const padding=parseFloat(getComputedStyle(tips).paddingBottom),gap=Math.round(footer.getBoundingClientRect().top-last.getBoundingClientRect().bottom);return padding>=20&&gap>=0})()`), true, '出行提示最后一张卡片不应被页脚裁切')
  // D1 应含「集合 / 行程会议 / 住宿」三类节点
  assert.deepEqual(await evaluate(`(()=>[...document.querySelectorAll('#d1 .day-panel .timeline-event .timeline-title')].map(el=>el.textContent.trim()))()`), ['集合', '行程会议', '住宿'], 'D1 时间线应含行程会议节点')
  // 行程会议与 B 线行前会议一致：只是一段普通文字，不套亮点卡（图标/副标题/分隔线/描述全在卡里的那种）
  assert.deepEqual(await evaluate(`(()=>{const d1=document.querySelector('#d1');const ev=[...d1.querySelectorAll('.day-panel .timeline-event')].find(e=>e.querySelector('.timeline-title')?.textContent.trim()==='行程会议');return {cards:ev.querySelectorAll('.itinerary-highlight').length,bullets:ev.querySelectorAll('.timeline-lines li').length,text:ev.querySelector('.timeline-description')?.textContent.trim()}})()`),
    { cards: 0, bullets: 0, text: '傍晚行程会议：领队讲清 9 天路书、车辆与座位安排、证件与装备清单，以及边防证办理事项。' }, '行程会议应仅以无列表圆点的普通段落呈现，不生成卡片')
  // D1 默认展开；住宿卡封面指向携程原始链接、图库 7 张、图库第一张与封面一致
  await evaluate(`(()=>{const d1=document.querySelector('#d1');if(!d1.classList.contains('is-expanded'))d1.querySelector('.day-heading').click();return 1})()`)
  await waitFor('document.querySelector("#d1 .day-panel .itinerary-highlight img")')
  const zf = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d1 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('拉萨城际酒店'));const img=card?.querySelector('.highlight-visual img');return {clickable:!!card,src:img?.getAttribute('src'),nw:img?.naturalWidth}})()`)
  assert.equal(zf.clickable, true, 'D1 拉萨城际酒店住宿卡应存在')
  assert.ok(zf.src?.includes('dimg04.c-ctrip.com') && zf.src.includes('1mc6a12000mdj2bl14B7A'), '住宿封面应直接用携程原始链接')
  await evaluate(`(()=>{const card=[...document.querySelectorAll('#d1 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('拉萨城际酒店'));card.click();return 1})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 7, '拉萨城际酒店图库应 7 张')
  assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).includes('1mc6a12000mdj2bl14B7A'), '图库第一张应与封面一致')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // D2 普莫雍错：6 张用户素材、指定第 4 张 (shaog195s704) 做封面、图库第一张与封面一致；原始 CDN 链接直用不落地
  await evaluate(`(()=>{const d=document.querySelector('#d2');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  await waitFor('document.querySelector("#d2 .day-panel .itinerary-highlight img")')
  const pm = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d2 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('普莫雍错'));const img=card?.querySelector('.highlight-visual img');return {exists:!!card,src:img?.getAttribute('src'),nw:img?.naturalWidth}})()`)
  assert.equal(pm.exists, true, 'D2 普莫雍错景点卡应存在')
  assert.ok(pm.src?.includes('static.aboutmeking.cn/common/linshi/pumorongcuo/') && pm.src.includes('1040g3k831shaog195s704bupnqelgub1p66e2mg.jpeg'), '普莫雍错封面应为指定第 4 张 (shaog195s704)，且直接用原始 CDN 链接')
  // 外链图片加载较慢：等解码完成再确认可用，避免即时读 naturalWidth 为 0
  assert.equal(await evaluate(`(async()=>{const img=[...document.querySelectorAll('#d2 .day-panel .itinerary-highlight img')].find(i=>i.getAttribute('src')?.includes('pumorongcuo/1040g3k831shaog195s704'));if(!img)return false;if(img.complete&&img.naturalWidth)return true;return await new Promise(r=>{img.addEventListener('load',()=>r(img.naturalWidth>0),{once:true});img.addEventListener('error',()=>r(false),{once:true});setTimeout(()=>r(img.naturalWidth>0),8000)})})()`), true, '普莫雍错封面应能加载（外链直用）')
  await evaluate(`(()=>{const card=[...document.querySelectorAll('#d2 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('普莫雍错'));card.click();return 1})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 6, '普莫雍错图库应 6 张')
  assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).includes('1040g3k831shaog195s704bupnqelgub1p66e2mg.jpeg'), '图库第一张应与封面同为第 4 张')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // D3 库拉岗日：与藏南同步，新 CDN 图做封面，旧 kulagangri-3 保留 → 图库 2 张
  await evaluate(`(()=>{const d=document.querySelector('#d3');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  const zfKlg = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d3 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('库拉岗日'));return card?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
  assert.ok(zfKlg?.includes('/KuLaGangRi/ogfVtW7HBfDep0xEVlFpaIALJ0A3QgF0kxAQ5A~tplv-dy-aweme-images_q75.webp'), '珠峰库拉岗日封面应为新 CDN 图')
  await evaluate(`(()=>{const card=[...document.querySelectorAll('#d3 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('库拉岗日'));card.click();return 1})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 2, '珠峰库拉岗日图库应 2 张（新封面 + 1 张旧图）')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // D4 冲巴雍错：3 张用户素材、第 1 张 -1 做封面、图库第一张与封面一致
  await evaluate(`(()=>{const d=document.querySelector('#d4');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  const cby = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d4 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('冲巴雍错'));return card?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
  assert.ok(cby?.includes('/ChongBaYongCuo/') && cby.includes('%E5%B4%87%E5%B7%B4%E9%9B%8D%E9%94%99-1.jpeg'), '冲巴雍错封面应为指定第 1 张 -1')
  await evaluate(`(()=>{const card=[...document.querySelectorAll('#d4 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('冲巴雍错'));card.click();return 1})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 3, '冲巴雍错图库应 3 张')
  assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).includes('%E5%B4%87%E5%B7%B4%E9%9B%8D%E9%94%99-1.jpeg'), '图库第一张应与封面同为 -1')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // D4 卓木拉日雪山：5 张用户素材、第 1 张 -1 做封面、图库 5 张
  const zml = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d4 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('卓木拉日'));return card?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
  assert.ok(zml?.includes('/ZhuoMuLaRi/') && zml.includes('%E5%8D%93%E6%9C%A8%E6%8B%89%E6%97%A5-1.jpeg'), '卓木拉日封面应为指定第 1 张 -1')
  await evaluate(`(()=>{const card=[...document.querySelectorAll('#d4 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('卓木拉日'));card.click();return 1})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 5, '卓木拉日图库应 5 张')
  assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).includes('%E5%8D%93%E6%9C%A8%E6%8B%89%E6%97%A5-1.jpeg'), '图库第一张应与封面同为 -1')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // D4 多情措：5 张用户素材、第 1 张 -1 做封面、图库 5 张
  const dqc = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d4 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('多情措'));return card?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
  assert.ok(dqc?.includes('/DuoQingCuo/') && dqc.includes('%E6%83%85%E6%8E%AA%EF%BD%9C%E5%83%8F%E6%B2%B3%E6%B5%81') && dqc.endsWith('-1.jpeg'), '多情措封面应为指定第 1 张 -1')
  await evaluate(`(()=>{const card=[...document.querySelectorAll('#d4 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('多情措'));card.click();return 1})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open]")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 5, '多情措图库应 5 张')
  assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).endsWith('-1.jpeg'), '图库第一张应与封面同为 -1')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // D5 阿玛直米 / 宗措：各自用户素材，封面第 1 张 -1，图库分别 5 / 4 张
  await evaluate(`(()=>{const d=document.querySelector('#d5');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  const checkSightGallery = async (title, wantThumbs) => {
    const src = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d5 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes(${JSON.stringify(title)}));return card?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
    assert.ok(src?.includes('/AMaZhiMi/') && src.endsWith('-1.jpeg'), `${title} 封面应为 /AMaZhiMi/ 下第 1 张 -1`)
    await evaluate(`(()=>{const card=[...document.querySelectorAll('#d5 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes(${JSON.stringify(title)}));card.click();return 1})()`)
    await waitFor('document.querySelector("dialog.highlight-gallery[open] .gallery-image")')
    assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), wantThumbs, `${title} 图库应 ${wantThumbs} 张`)
    assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).endsWith('-1.jpeg'), `${title} 图库第一张应与封面同为 -1`)
    await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
    await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  }
  await checkSightGallery('阿玛直米', 5)
  await checkSightGallery('宗措', 4)
  // D5 十万个沙丘：单张用户素材，封面直接用原始链接（单图无图库弹层）；珠峰：4 张、指定 -3 封面
  const sandSrc = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d5 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes('十万个沙丘'));return card?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
  assert.ok(sandSrc?.includes('%E5%8D%81%E4%B8%87%E4%B8%AA%E6%B2%99%E4%B8%98-1.jpeg'), '十万个沙丘封面应为指定沙丘素材')
  const zfSrc = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d5 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='珠峰');return card?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
  assert.ok(zfSrc?.includes('/ZhuFeng/') && zfSrc.endsWith('%F0%9F%8F%94%EF%B8%8F-3.jpeg'), '珠峰封面应为指定第 3 张（含 🏔️ emoji 后缀）')
  await evaluate(`(()=>{const card=[...document.querySelectorAll('#d5 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='珠峰');card.click();return 1})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open] .gallery-image")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 4, '珠峰图库应 4 张')
  assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).endsWith('%F0%9F%8F%94%EF%B8%8F-3.jpeg'), '珠峰图库第一张应为封面 -3')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // D6 卓奥友峰 / 娘觉宗玛冰川 / 乔拉藏雪山：用户素材，卓奥友封面 -1（6张）、娘觉宗玛封面 -10（5张）、乔拉藏封面 -1（5张）
  await evaluate(`(()=>{const d=document.querySelector('#d6');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  const checkD6 = async (title, dir, coverSuffix, wantThumbs) => {
    const src = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d6 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()===${JSON.stringify(title)});return card?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
    assert.ok(src?.includes(dir) && src.endsWith(coverSuffix), `${title} 封面应为 ${dir} 下 ${coverSuffix}`)
    await evaluate(`(()=>{const card=[...document.querySelectorAll('#d6 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()===${JSON.stringify(title)});card.click();return 1})()`)
    await waitFor('document.querySelector("dialog.highlight-gallery[open] .gallery-image")')
    assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), wantThumbs, `${title} 图库应 ${wantThumbs} 张`)
    assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).endsWith(coverSuffix), `${title} 图库第一张应与封面同为 ${coverSuffix}`)
    await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
    await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  }
  await checkD6('卓奥友峰', '/ZhuoAoYouFeng/', '%E5%B3%B0-1.jpeg', 6)
  await checkD6('娘觉宗玛冰川', '/NiangZongMaJue/', '%B1%B1-10.jpeg', 5)
  await checkD6('乔拉藏雪山', '/NiangZongMaJue/', '%B1%B1-1.jpeg', 5)
  // D6「娘觉宗玛冰川皮划艇」activity 节点：stats/notes 完整 + 2 张用户素材，封面第 1 张
  assert.deepEqual(await evaluate(`(()=>{
    const n=[...document.querySelectorAll('#d6 .day-panel .timeline-event')].find(el=>el.querySelector('.timeline-title')?.textContent.trim()==='娘觉宗玛冰川皮划艇');
    if(!n) return null;
    const card=n.querySelector('.itinerary-highlight');
    return {
      kind:[...n.querySelector('.timeline-icon').classList].find(c=>c.startsWith('is-')),
      title:card?.querySelector('h5')?.textContent.trim(),
      cover:card?.querySelector('.highlight-visual img')?.getAttribute('src'),
      stats:[...card.querySelectorAll('.highlight-stats div')].map(d=>d.textContent.trim()),
      notes:[...card.querySelectorAll('.highlight-notes li')].map(li=>li.textContent.trim()),
    };
  })()`), {
    kind:'is-activity',
    title:'娘觉宗玛冰川皮划艇',
    cover:'https://static.aboutmeking.cn/common/linshi/%E5%BE%AE%E4%BF%A1%E5%9B%BE%E7%89%87_20261122113005_222_458.jpg',
    stats:['体验形式轻量皮划艇','前提天气与水位允许'],
    notes:['穿着防风外套，注意高原防晒与保暖。','不会游泳也可参加基础体验，听从现场指导。','条件不宜时改为冰川前观景，不勉强下水。'],
  }, 'D6 皮划艇 activity 节点应有封面图、stats/notes 完整')
  await evaluate(`(()=>{const card=[...document.querySelectorAll('#d6 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.trim()==='娘觉宗玛冰川皮划艇');card.click();return 1})()`)
  await waitFor('document.querySelector("dialog.highlight-gallery[open] .gallery-image")')
  assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 2, '皮划艇图库应 2 张')
  assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).endsWith('20261122113005_222_458.jpg'), '皮划艇图库第一张应为封面 113005')
  await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
  await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  // D7 希夏邦马峰 / 佩枯措：用户素材，希夏邦马封面为「别错过-1」(7张)、佩枯措封面「小众点位-1」(4张)
  await evaluate(`(()=>{const d=document.querySelector('#d7');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
  const checkD7 = async (title, coverSuffix, wantThumbs) => {
    const src = await evaluate(`(()=>{const card=[...document.querySelectorAll('#d7 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes(${JSON.stringify(title)}));return card?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
    assert.ok(src?.includes('/xixabangmafeng/') && src.endsWith(coverSuffix), `${title} 封面应为 /xixabangmafeng/ 下 ${coverSuffix}`)
    await evaluate(`(()=>{const card=[...document.querySelectorAll('#d7 .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes(${JSON.stringify(title)}));card.click();return 1})()`)
    await waitFor('document.querySelector("dialog.highlight-gallery[open] .gallery-image")')
    assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), wantThumbs, `${title} 图库应 ${wantThumbs} 张`)
    assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).endsWith(coverSuffix), `${title} 图库第一张应与封面同为 ${coverSuffix}`)
    await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
    await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  }
  await checkD7('希夏邦马', '%E8%BF%87-1.jpeg', 7)
  await checkD7('佩枯措', '%E4%BD%8D-1.jpeg', 4)
  // D8 扎什伦布寺 / D9 卡若拉冰川：用户素材，各 4 张、封面均为 -1
  const checkD89 = async (day, title, keyword) => {
    await evaluate(`(()=>{const d=document.querySelector('#${day}');if(!d.classList.contains('is-expanded'))d.querySelector('.day-heading').click();return 1})()`)
    const src = await evaluate(`(()=>{const card=[...document.querySelectorAll('#${day} .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes(${JSON.stringify(title)}));return card?.querySelector('.highlight-visual img')?.getAttribute('src')})()`)
    assert.ok(src && decodeURIComponent(src).includes(keyword) && src.endsWith('-1.jpeg'), `${title} 封面应为含「${keyword}」的第 1 张 -1`)
    await evaluate(`(()=>{const card=[...document.querySelectorAll('#${day} .day-panel .itinerary-highlight')].find(el=>el.querySelector('h5')?.textContent.includes(${JSON.stringify(title)}));card.click();return 1})()`)
    await waitFor('document.querySelector("dialog.highlight-gallery[open] .gallery-image")')
    assert.equal(await evaluate('document.querySelectorAll("dialog.highlight-gallery[open] .gallery-thumbs button").length'), 4, `${title} 图库应 4 张`)
    assert.ok((await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-image").getAttribute("src")')).endsWith('-1.jpeg'), `${title} 图库第一张应与封面同为 -1`)
    await evaluate('document.querySelector("dialog.highlight-gallery[open] .gallery-close").click()')
    await waitFor('!document.querySelector("dialog.highlight-gallery[open]")')
  }
  await checkD89('d8', '扎什伦布寺', '扎什伦布寺')
  await checkD89('d9', '卡若拉冰川', '卡若拉冰川')
  // 用车：4 款车型（路虎揽运/发现4/坦克500/坦克400），4 张车型图（坦克400 为生成的项目素材图）
  assert.deepEqual(await evaluate(`(()=>{const cars=document.querySelector('#cars .cars');return {count:cars.children.length,names:[...cars.querySelectorAll('.car .cn')].map(el=>el.textContent.trim()),imgs:[...cars.querySelectorAll('.car-media img')].map(i=>i.getAttribute('src'))}})()`), {
    count: 4,
    names: ['路虎揽运', '路虎发现 4', '坦克500', '坦克400'],
    imgs: ['/assets/img/vehicles/rangerover-sport.webp', '/assets/img/vehicles/discovery-4.webp', '/assets/img/vehicles/tank-500.webp', '/assets/img/vehicles/tank-400.webp'],
  }, '珠峰线路用车应为 4 款且各有车型图')
  assert.equal(await evaluate(`(async()=>{const r=await fetch('/assets/img/vehicles/tank-400.webp');return r.ok && (r.headers.get('content-type')||'').includes('image')})()`), true, '坦克400 车型图资源应可加载')

  // 首屏全宽轮播 + 信息卡（尺寸、圆点、自动播放 / reduced-motion、锚点、促销价、吸顶导航触发点）
  await checkHeroCarousel({ send, evaluate, waitFor, sessionId, baseUrl })

  // 详情页多语言切换：滚到费用区后切语言，阅读位置保持且标题 / 导航同步更新
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId)
  await send('Page.navigate', { url: `${baseUrl}/trip/cangdong-12d` }, sessionId)
  await waitFor('document.querySelectorAll(".day").length === 12')
  await evaluate('(()=>{const el=document.querySelector("#cost");scrollTo({top:el.getBoundingClientRect().top+scrollY-80,behavior:"instant"})})()')
  await waitFor('document.querySelector(".nav.is-on")')
  const costTopBeforeLocale = await evaluate('Math.round(document.querySelector("#cost").getBoundingClientRect().top)')
  const switchDetailLocale = async code => {
    await evaluate(`(()=>{const s=document.querySelector('.nav .locale-switcher__select');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(s,${JSON.stringify(code)});s.dispatchEvent(new Event('change',{bubbles:true}))})()`)
    await waitFor(`document.documentElement.lang === ${JSON.stringify(code)}`)
  }
  await switchDetailLocale('en')
  await waitFor('document.querySelector("#cost h2")?.textContent.includes("Price") && document.title.includes("Hidden Eastern Tibet")')
  const costTopAfterLocale = await evaluate('Math.round(document.querySelector("#cost").getBoundingClientRect().top)')
  assert.ok(await evaluate('scrollY > 500') && Math.abs(costTopAfterLocale - costTopBeforeLocale) <= 80, `详情页切英文后应保持当前阅读位置（top ${costTopBeforeLocale} → ${costTopAfterLocale}）`)
  await switchDetailLocale('zh-CN')
  await waitFor('document.querySelector("#cost h2")?.textContent.includes("费用说明")')
  await evaluate('localStorage.removeItem("trip.locale")')

  assert.deepEqual(errors, [])
  console.log('详情回归通过：首页入口、12天内容、景点预览、独立展开、底栏二维码、A/B 线分享地址按 slug 定位、复制分享链接、未知路线、折叠复位、历史链接、390/1280布局、珠峰9日新路线（住宿图库/报价/4款用车/景点图轮播）和首屏轮播。')
} finally {
  ws?.close()
  if (chrome.exitCode === null) {
    const exited = new Promise(resolve => chrome.once('exit', resolve))
    chrome.kill('SIGTERM')
    await exited
  }
}
