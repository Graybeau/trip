/**
 * 详情页首屏轮播的浏览器断言（verify-route-browser.mjs 末尾调用）：
 *   import { checkHeroCarousel } from './lib/hero-carousel-checks.mjs'
 *   await checkHeroCarousel({ send, evaluate, waitFor, sessionId, baseUrl })
 * 依赖阶段 2 的 DOM：header.trip-hero > .hero-carousel（HeroCarousel.vue）+ .trip-hero__card；#hero-end 落在内容区底边。
 * 期望张数来自各路线 data：A / 措美 / 藏南为自动选横图；B 线手动接入全部景点封面（封面 + 20 张 = 21）。
 */
import assert from 'node:assert/strict'

export const EXPECTED_SLIDES = { 'cangdong-12d': 5, 'cangdong-12d-b': 21, 'cuomei-2d': 2, 'zangnan-6d': 5, 'himalaya-border-8d': 5, 'himalaya-border-10d-b': 5 }

const frames = 'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

export async function checkHeroCarousel({ send, evaluate, waitFor, sessionId, baseUrl }) {
  const open = async (slug, hash = '') => {
    await send('Page.navigate', { url: `${baseUrl}/trip/${slug}${hash}` }, sessionId)
    await waitFor('document.querySelector(".trip-hero .hero-carousel") && document.querySelectorAll(".day").length > 0')
    await evaluate(frames)
  }
  const state = () => evaluate(`(()=>{const c=document.querySelector('.trip-hero .hero-carousel'),card=document.querySelector('.trip-hero__card'),r=c.getBoundingClientRect(),k=card.getBoundingClientRect(),first=c.querySelector('.hero-carousel__slide img');return {
    count:+c.dataset.count,index:+c.dataset.index,autoplay:c.dataset.autoplay,
    dots:c.querySelectorAll('.hero-carousel__dot').length,slides:c.querySelectorAll('.hero-carousel__slide').length,
    role:c.getAttribute('aria-roledescription'),alts:Array.from(c.querySelectorAll('img')).every(i=>i.alt.trim()),
    width:r.width,height:Math.round(r.height),vw:document.documentElement.clientWidth,overlap:Math.round(r.bottom-k.top),
    orientation:c.dataset.orientation,ratio:+(r.width/r.height).toFixed(2),
    imgBoxW:first?Math.round(first.getBoundingClientRect().width):0,
    imgBoxH:first?Math.round(first.getBoundingClientRect().height):0,
    firstLoading:first.getAttribute('loading'),firstPriority:first.getAttribute('fetchpriority'),
    lazyRest:Array.from(c.querySelectorAll('.hero-carousel__slide img')).slice(1).every(i=>i.getAttribute('loading')==='lazy'),
    arrows:c.querySelectorAll('.hero-carousel__arrow').length,
    navShown:!!document.querySelector('.nav.is-on'),
    imageFit:getComputedStyle(first).objectFit,
    imageWidth:first.getBoundingClientRect().width,
    counterText:/\\b\\d+\\s*\\/\\s*\\d+\\b/.test(c.innerText),
    cardL:Math.round(k.left),cardR:Math.round(innerWidth-k.right),
    cardBorder:getComputedStyle(card).borderTopWidth,cardShadow:getComputedStyle(card).boxShadow,
    cardRadius:[getComputedStyle(card).borderTopLeftRadius,getComputedStyle(card).borderTopRightRadius,getComputedStyle(card).borderBottomLeftRadius].join(' '),
    cardBg:getComputedStyle(card).backgroundColor,pageBg:getComputedStyle(document.querySelector('.trip-page')).backgroundColor,
    titleL:Math.round(document.querySelector('.trip-hero__title').getBoundingClientRect().left),
    // 红券的 .wrap 现在是全宽定位壳，不能拿它当正文主栏基准
    wrapL:(()=>{const w=document.querySelector('#overview .wrap')||[...document.querySelectorAll('.trip-page main .wrap')].find(el=>!el.closest('.flash-demo'))||document.querySelector('.trip-page .wrap'),r=w.getBoundingClientRect();return Math.round(r.left+parseFloat(getComputedStyle(w).paddingLeft))})(),
    wrapR:(()=>{const w=document.querySelector('#overview .wrap')||[...document.querySelectorAll('.trip-page main .wrap')].find(el=>!el.closest('.flash-demo'))||document.querySelector('.trip-page .wrap'),r=w.getBoundingClientRect();return Math.round(innerWidth-r.right+parseFloat(getComputedStyle(w).paddingRight))})(),
    dotsGap:(()=>{const d=c.querySelector('.hero-carousel__dot span');return d?Math.round(k.top-d.getBoundingClientRect().bottom):null})(),
    // 有活动券时信息卡下移，圆点仍按轮播自身底边定位；单列断言改看这个值
    dotsVsCarousel:(()=>{const d=c.querySelector('.hero-carousel__dot span');return d?Math.round(r.bottom-d.getBoundingClientRect().bottom):null})(),
  }})()`)

  // 1) 桌面 1280×800：轮播全宽、高度按视口定、图片 contain 居中留白，信息卡全宽、圆角轻压 24
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId)
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }, sessionId)
  // 画布高 = min(88vh, 900)，视口 800 → 704
  const expectedH = Math.round(Math.min(0.88 * 800, 900))
  for (const [slug, expected] of Object.entries(EXPECTED_SLIDES)) {
    await open(slug)
    const s = await state()
    assert.equal(s.role, 'carousel', `${slug} 首屏应有 aria-roledescription=carousel 的轮播`)
    assert.equal(s.count, expected, `${slug} 轮播张数`)
    assert.equal(s.slides, expected)
    assert.equal(s.dots, expected > 1 ? expected : 0, `${slug} 圆点数应等于图片数（单图无圆点）`)
    assert.equal(s.alts, true, `${slug} 每张图都应有 alt`)
    // 轮播与信息卡都全宽：整页宽度统一，不出现窄卡片导致上下割裂
    assert.equal(s.width, s.vw, `${slug} 轮播应贴满视口宽`)
    assert.equal(s.height, expectedH, `${slug} 画布高应为 min(88vh,900)=${expectedH}（实际 ${s.height}）`)
    assert.deepEqual([s.cardL, s.cardR], [0, 0], `${slug} 信息卡应全宽（与下方内容宽度统一）`)
    const fold = await evaluate(`(()=>{const m=document.querySelector('.trip-hero .hero-meta').getBoundingClientRect(),p=document.querySelector('.trip-hero__price').getBoundingClientRect();return Math.round(Math.max(m.bottom,p.bottom)+scrollY)})()`)
    assert.ok(fold > s.height, `${slug} 事实行应在轮播下方（底边 ${fold}，画布高 ${s.height}）`)
    console.log(`[hero] ${slug} 1280 画布 ${s.width}×${s.height} 全宽，事实行底边 ${fold}`)
    // 活动板块（DEMO）贴住轮播底边，信息卡反压券底：overlap<0 只表示卡片排在券之后
    const hasFlash = await evaluate(`!!document.querySelector('.flash-demo')`)
    if (hasFlash) assert.ok(s.overlap < 0, `${slug} 有活动券时信息卡应排在券之后（实际 ${s.overlap}）`)
    else assert.equal(s.overlap, 24, `${slug} 无活动板块时信息区顶部应轻压图片底边 24`)
    // 信息区始终与下方页面同色、连成一体；有活动券时只是多压住红券下缘
    assert.equal(s.cardBorder, '0px', `${slug} 内容区不应有独立描边`)
    assert.equal(s.cardShadow, 'none', `${slug} 内容区不应有独立阴影`)
    if (hasFlash) assert.equal(s.cardRadius, '28px 28px 0px', `${slug} 有活动券时信息区顶部圆角应为 28px，露出红券两角`)
    else assert.equal(s.cardRadius, '20px 20px 0px', `${slug} 内容区应只有上方 20px 圆角`)
    assert.equal(s.cardBg, s.pageBg, `${slug} 信息区应与下方页面同色、连成一体`)
    // 底座无描边，内容左缘应与 .wrap 严格对齐
    assert.ok(Math.abs(s.titleL - s.wrapL) <= 1, `${slug} 标题应与主栏 .wrap 左对齐（实际 ${s.titleL} vs ${s.wrapL}）`)
    assert.equal(await evaluate(`(()=>{const card=document.querySelector('.trip-hero__card');return card.querySelectorAll('hr').length===0&&![...card.children].some(el=>getComputedStyle(el,'::before').borderTopWidth!=='0px'||getComputedStyle(el,'::after').borderTopWidth!=='0px')})()`), true, `${slug} 首屏信息区不应有分隔线`)
    if (expected > 1) {
      if (hasFlash) assert.equal(s.dotsVsCarousel, 40, `${slug} 有活动券时圆点仍应距轮播底边 40（实际 ${s.dotsVsCarousel}）`)
      else assert.equal(s.dotsGap, 16, `${slug} 圆点应在信息卡上沿上方 16（实际 ${s.dotsGap}）`)
    }
    assert.equal([s.firstLoading, s.firstPriority].join(), 'eager,high', `${slug} 首图 eager + fetchpriority=high`)
    assert.equal(s.lazyRest, true, `${slug} 其余图片 lazy`)
    assert.equal(s.imageFit, 'contain', `${slug} 图片应 contain 居中留白，不裁切不拉伸`)
    assert.equal(s.counterText, false, `${slug} 不应出现 1/5 这类图片计数`)
    assert.equal(s.navShown, false, `${slug} 首屏不应出现吸顶导航`)
    if (expected > 1) assert.equal(s.autoplay, 'running', `${slug} 多图应自动播放`)
  }

  // 1a) 竖图首图路线（珠峰）：与横图路线用同一个固定 3:4 画布 + contain，容器不因竖图变高（不出现近两屏）
  await open('zhufeng-9d')
  const zs = await state()
  assert.equal(zs.orientation, 'portrait', '珠峰首图数据标注为竖图')
  assert.equal(zs.width, zs.vw, '珠峰容器同样全宽，不因竖图收窄')
  assert.equal(zs.height, expectedH, `珠峰容器高与其它路线一致=${expectedH}，不因竖图变高（实际 ${zs.height}）`)
  assert.equal(zs.imageFit, 'contain', '珠峰竖图 contain 居中、左右留白，不裁切')
  // 横图路线（藏东）：同样全宽容器 + contain，不因横图改变容器
  await open('cangdong-12d')
  const ls = await state()
  assert.equal(ls.width, ls.vw, '横图路线容器同样全宽')
  assert.equal(ls.imageFit, 'contain', '横图在全宽画布里 contain 居中、上下留白，不裁切')
  assert.equal(ls.height, zs.height, '横图与竖图路线画布尺寸一致，切换不跳动')

  // 1b) 促销团期内：无角标；划线原价在现价左边、基线对齐、间距 8、14/400 ink-3（无活动路线时跳过）
  for (const slug of Object.keys(EXPECTED_SLIDES)) {
    await open(slug)
    const promo = await evaluate(`(()=>{const was=document.querySelector('.trip-hero__price-was'),num=document.querySelector('.trip-hero__price-num');if(!was)return null;const a=was.getBoundingClientRect(),b=num.getBoundingClientRect(),cs=getComputedStyle(was);return {tag:!!document.querySelector('.trip-hero .hero-price__tag, .trip-hero [class*=price__tag]'),left:a.right<=b.left,gap:Math.round(b.left-a.right),size:cs.fontSize,weight:cs.fontWeight,strike:cs.textDecorationLine}})()`)
    if (!promo) continue
    assert.equal(promo.tag, false, `${slug} 首屏不应有促销角标`)
    assert.equal(promo.left, true, `${slug} 划线原价应在现价左边`)
    assert.equal(promo.gap, 8, `${slug} 划线原价与现价间距 8`)
    assert.deepEqual([promo.size, promo.weight, promo.strike], ['14px', '400', 'line-through'])
  }

  // 1c) 亮图可读性（对所有图生效）：顶部保护渐变 160 / .45，返回条白字带阴影，圆点带描边投影且无底板
  await open('cangdong-12d')
  const legibility = await evaluate(`(()=>{const shade=getComputedStyle(document.querySelector('.hero-carousel__shade')),brand=getComputedStyle(document.querySelector('.trip-hero__brand')),dot=getComputedStyle(document.querySelector('.hero-carousel__dot span')),dots=getComputedStyle(document.querySelector('.hero-carousel__dots'));return {h:shade.height,bg:shade.backgroundImage,ts:brand.textShadow,dot:dot.boxShadow,plate:dots.backgroundColor}})()`)
  assert.equal(legibility.h, '160px', '顶部保护渐变高 160')
  assert.ok(legibility.bg.includes('rgba(0, 0, 0, 0.45)'), `顶部保护渐变起始 .45（${legibility.bg}）`)
  assert.ok(legibility.ts.includes('rgba(0, 0, 0, 0.35)') && legibility.ts.includes('2px'), `返回条白字应有 text-shadow（${legibility.ts}）`)
  assert.ok(legibility.dot.includes('rgba(0, 0, 0, 0.12)') && legibility.dot.includes('rgba(0, 0, 0, 0.25)'), `圆点应有描边 + 投影（${legibility.dot}）`)
  assert.ok(['rgba(0, 0, 0, 0)', 'transparent'].includes(legibility.plate), '圆点不加底板')

  // 2) 单图：无圆点、不自动播放、不能滑动。现有数据没有单图路线 → 由 test:routes 用 pickHeroImages({ info: { cover }, images: [] }) 覆盖，
  //    这里只在出现单图路线时断言 DOM
  for (const [slug, expected] of Object.entries(EXPECTED_SLIDES)) {
    if (expected !== 1) continue
    await open(slug)
    const s = await state()
    assert.equal(s.dots + s.arrows, 0, `${slug} 单图不应有圆点与箭头`)
    assert.equal(s.autoplay, 'off')
  }

  // 3) 点圆点切到第 2 张：index=1、aria-current 跟随；手动操作后本次访问不再自动播放
  await open('cangdong-12d')
  await evaluate('document.querySelectorAll(".hero-carousel__dot")[1].click()')
  await sleep(700)
  let s = await state()
  assert.equal(s.index, 1, '点第 2 个圆点应切到第 2 张')
  assert.equal(await evaluate('document.querySelectorAll(".hero-carousel__dot")[1].getAttribute("aria-current")'), 'true')
  assert.equal(await evaluate('document.querySelectorAll(".hero-carousel__dot")[1].getAttribute("aria-label")'), '第 2 张，共 5 张')
  assert.equal(s.autoplay, 'off', '手动操作后不再自动播放')
  // 键盘：焦点在轮播上时 → 切下一张
  await evaluate('document.querySelector(".hero-carousel").focus()')
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }, sessionId)
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }, sessionId)
  await sleep(700)
  assert.equal((await state()).index, 2, '→ 键应切到第 3 张')

  // 3b) 拖拽结束后浏览器不派发 click（触摸轻扫 / pointercancel 常见）：抑制标志必须靠定时器自动复位，
  //     否则会吞掉用户下一次对圆点的真实点击。这里用合成 pointer 事件精确复现，不派发 click。
  await open('cangdong-12d')
  await evaluate(`(()=>{
    const root=document.querySelector('.trip-hero .hero-carousel');
    root.setPointerCapture=()=>{};root.releasePointerCapture=()=>{};
    const mk=(type,x)=>new PointerEvent(type,{bubbles:true,cancelable:true,composed:true,
      pointerId:1,isPrimary:true,pointerType:'touch',button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:200});
    root.dispatchEvent(mk('pointerdown',500));
    root.dispatchEvent(mk('pointermove',410));
    root.dispatchEvent(mk('pointerup',360));
    return true;
  })()`)
  await sleep(700) // 让 0ms 兜底定时器执行（修复前 suppressClick 会一直残留）
  const swiped = (await state()).index
  assert.equal(swiped, 1, '左滑应前进到第 2 张')
  await evaluate('document.querySelectorAll(".hero-carousel__dot")[3].click()')
  await sleep(700)
  assert.equal((await state()).index, 3, '拖拽后未派发 click 时，下一次点圆点仍应生效（suppressClick 不得残留）')

  // 4) 自动播放 5s 一张（新开页面，交互标记随页面生命周期重置）
  await open('zangnan-6d')
  await sleep(5600)
  assert.equal((await state()).index, 1, '5 秒后应自动切到第 2 张')

  // 5) reduced-motion：不自动播放
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId)
  await open('zangnan-6d')
  s = await state()
  assert.equal(s.autoplay, 'off', 'reduced-motion 下不应自动播放')
  await sleep(5600)
  assert.equal((await state()).index, 0, 'reduced-motion 下 5 秒后仍停在第 1 张')
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }, sessionId)

  // 6) 锚点定位不受轮播影响：轮播高度由 CSS 预留，图片加载前后 #days 位置不变；站内跳 #days 落在锚点留白处。
  //    （带 hash 直接打开 / 刷新时应用不主动滚动，状态一致性由主脚本的 (c) 段覆盖）
  for (const [width, height, mobile] of [[1280, 800, false], [390, 844, true]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }, sessionId)
    await send('Page.navigate', { url: 'about:blank' }, sessionId)
    await send('Network.setCacheDisabled', { cacheDisabled: true }, sessionId).catch(() => {})
    await send('Page.navigate', { url: `${baseUrl}/trip/cangdong-12d` }, sessionId)
    await waitFor('document.querySelector(".trip-hero .hero-carousel") && document.querySelector("#days")')
    const daysTop = () => evaluate('Math.round(document.querySelector("#days").getBoundingClientRect().top+scrollY)')
    const before = await daysTop()
    await evaluate('new Promise(r=>{const img=document.querySelector(".hero-carousel img");if(img.complete)r();else{img.addEventListener("load",r,{once:true});img.addEventListener("error",r,{once:true})}})')
    await sleep(300)
    assert.equal(await daysTop(), before, `${width} 首图加载前后 #days 位置不应变化（无布局跳动）`)
    await send('Network.setCacheDisabled', { cacheDisabled: false }, sessionId).catch(() => {})
    await evaluate(`(async()=>{const router=document.querySelector('#app').__vue_app__.config.globalProperties.$router;await router.push({hash:'#days'});await new Promise(r=>setTimeout(r,900))})()`)
    const pos = await evaluate(`(()=>{const el=document.querySelector('#days');return {top:Math.round(el.getBoundingClientRect().top),margin:Math.round(parseFloat(getComputedStyle(el).scrollMarginTop)||0)}})()`)
    assert.ok(Math.abs(pos.top - pos.margin) <= 2, `${width} 跳 #days 应落在锚点留白处（top=${pos.top} margin=${pos.margin}）`)
    const st = await state()
    // 全宽画布，高度由 CSS 定（桌面按视口高、手机按宽度 3:4），加载前后都稳定
    assert.equal(st.width, width, `${width} 容器应全宽`)
    const wantH = mobile ? Math.round(width * 4 / 3) : Math.round(Math.min(0.88 * height, 900))
    assert.equal(st.height, wantH, `${width} 画布高度应由 CSS 预留=${wantH}（实际 ${st.height}）`)
  }

  // 7) ≤640：画布全宽 3:4、圆角 16 轻压 16、信息卡全宽、文字与 gutter 对齐、无箭头
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, sessionId)
  await open('cangdong-12d')
  s = await state()
  assert.equal(s.height, Math.round(390 * 4 / 3), '390 下全宽 3:4 画布高应≈520')
  // 活动券贴住轮播底边、信息卡压住券底；overlap<0 只表示卡片排在券之后
  const flash390 = await evaluate(`!!document.querySelector('.flash-demo')`)
  if (flash390) assert.ok(s.overlap < 0, `390 下有活动券时信息卡应排在券之后（实际 ${s.overlap}）`)
  else assert.equal(s.overlap, 16, '390 下内容区轻压图片 16')
  if (flash390) assert.equal(s.cardRadius, '20px 20px 0px', '390 下有活动券时信息区顶部圆角应为 20px')
  else assert.equal(s.cardRadius, '16px 16px 0px', '390 下内容区只保留上方 16px 底座圆角')
  assert.equal(s.cardBg, s.pageBg, '390 下信息区应与下方页面同色、连成一体')
  if (flash390) assert.equal(s.dotsVsCarousel, 32, `390 下有活动券时圆点应距轮播底边 32（实际 ${s.dotsVsCarousel}）`)
  else assert.equal(s.dotsGap, 16, `390 下圆点在信息卡上沿上方 16（实际 ${s.dotsGap}）`)
  // 内容区全宽；里面的文字左右与容器 .wrap 内容区对齐（≤640 读 --wrap-gutter：18；≤380 为 15）
  for (const width of [390, 360]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true }, sessionId)
    await evaluate(frames)
    const e = await state()
    const gutter = width <= 380 ? 15 : 18
    assert.deepEqual([e.cardL, e.cardR], [0, 0], `${width} 内容区应全宽`)
    // 玻璃卡 1px 描边使文字左边距 +1px，允许 ±1px
    assert.ok(Math.abs(e.titleL - gutter) <= 1, `${width} 内容区文字左边距应≈${gutter}（实际 ${e.titleL}）`)
    assert.ok(Math.abs(e.titleL - e.wrapL) <= 1, `${width} 内容区文字应与 .wrap 内容区左对齐（实际 ${e.titleL} vs ${e.wrapL}）`)
    assert.equal(e.wrapR, gutter, `${width} 主栏 .wrap 右边距应为 ${gutter}`)
    assert.equal(await evaluate(`(()=>{const card=document.querySelector('.trip-hero__card');return card.querySelectorAll('hr').length===0&&![...card.children].some(el=>getComputedStyle(el,'::before').borderTopWidth!=='0px'||getComputedStyle(el,'::after').borderTopWidth!=='0px')})()`), true, `${width} 内容区不应有分隔线`)
    const h1 = await evaluate(`(()=>{const t=document.querySelector('.trip-hero__title');return {fs:getComputedStyle(t).fontSize,fits:t.scrollWidth<=t.clientWidth+1}})()`)
    assert.ok(Math.abs(parseFloat(h1.fs) - (width <= 380 ? 28 : 32)) <= 1, `${width} 手机 h1 应恢复锁定字号 token（实际 ${h1.fs}）`)
    assert.equal(h1.fits, true, `${width} 手机 h1 不溢出`)
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, sessionId)
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".hero-carousel__arrow")).every(a=>getComputedStyle(a).display==="none")'), true, '≤640 不显示箭头')

  // 8) 吸顶导航：滚过信息卡底边后才出现（heroBottom = 信息卡底边）
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId)
  await open('cangdong-12d')
  const cardBottom = await evaluate('Math.round(document.querySelector(".trip-hero__card").getBoundingClientRect().bottom+scrollY)')
  const heroEnd = await evaluate('Math.round(document.querySelector("#hero-end").getBoundingClientRect().top+scrollY)')
  assert.ok(Math.abs(cardBottom - heroEnd) <= 1, `#hero-end 应在信息卡底边（card=${cardBottom} heroEnd=${heroEnd}）`)

  // 9) 实际命中测试：不仅测半径，还确认拐角处渲染的是正确的那层。
  // ?forceSquircle=1 强制走旧版浏览器的全站圆角兜底，曾把信息层的 z-index 改成 0。
  // 边缘取样要排除浏览器滚动条，否则刚滚动完会命中右侧滚动条。
  await send('Emulation.setScrollbarsHidden', { hidden: true }, sessionId)
  for (const [width, height, mobile] of [[1280, 800, false], [390, 844, true]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }, sessionId)
    for (const query of ['', '?forceSquircle=1']) {
      // 查询参数由模块初始化读取，必须用新的文档进入测试页。
      await send('Page.navigate', { url: 'about:blank' }, sessionId)
      await open('zangnan-6d', query)
      if (query) await waitFor('document.querySelector(".itinerary-card.sq-fallback")')
      // 活动层由 flashDemo.enabled 决定，这里按 DOM 实际层数验证两种结构。
      const seams = await evaluate(`(async()=>{
        const names = ['image', 'coupon', 'card']
        const els = names.map(name => document.querySelector('.trip-hero__layer--'+name)).filter(Boolean)
        const [image, card] = [document.querySelector('.trip-hero__layer--image'), document.querySelector('.trip-hero__layer--card')]
        const coupon = document.querySelector('.trip-hero__layer--coupon')
        const styles = els.map(el => getComputedStyle(el))
        const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius)
        const couponBottom = coupon ? [parseFloat(getComputedStyle(coupon).borderBottomLeftRadius), parseFloat(getComputedStyle(coupon).borderBottomRightRadius)] : null
        const anchor = coupon || card
        window.scrollTo({top: scrollY + anchor.getBoundingClientRect().top - 88, behavior: 'instant'})
        await ${frames}
        const c = coupon?.getBoundingClientRect(), i = card.getBoundingClientRect()
        const hit = (x, y) => { const el = document.elementFromPoint(x,y)?.closest('.trip-hero__layer'); return el === image ? 1 : el === coupon ? 2 : el === card ? 3 : 0 }
        const sample = (r, y) => [r.left + 2, (r.left + r.right) / 2, r.right - 2].map(x => hit(x, y))
        return {
          layers: styles.map(s => s.zIndex),
          hasCoupon: !!coupon,
          infoRadius: radius,
          couponBottom,
          carouselBottom: sample({left:i.left,right:i.right}, i.top - radius - 2),
          imageBottom: c ? sample(c, c.top - 2) : null,
          couponTop: c ? sample(c, c.top + 2) : null,
          cardTop: sample(i, i.top + 2),
          belowCorners: sample(i, i.top + radius + 2),
          fallbackActive: document.querySelector('.itinerary-card').classList.contains('sq-fallback'),
          cardDecorated: card.classList.contains('sq-fallback')
        }
      })()`)
      const label = `${width}px ${query || '默认圆角路径'}`
      assert.deepEqual(seams.layers, seams.hasCoupon ? ['1', '2', '3'] : ['1', '3'], `${label} 图层 z-index 应按是否启用活动层正确分层`)
      if (seams.hasCoupon) {
        // 活动卡片底部两角收圆，与信息层上圆角同心嵌套（下缘露出的红弧线）
        assert.deepEqual(seams.couponBottom, [seams.infoRadius, seams.infoRadius], `${label} 活动层底部两角应与信息层上圆角一致`)
        assert.deepEqual(seams.imageBottom, [1, 1, 1], `${label} 轮播底边需完整铺满`)
        assert.deepEqual(seams.couponTop, [2, 2, 2], `${label} 活动上缘两侧不能露出底色`)
        assert.deepEqual(seams.cardTop, [2, 3, 2], `${label} 信息顶部中间盖住活动层、两角露出渐变`)
      } else {
        assert.deepEqual(seams.carouselBottom, [1, 1, 1], `${label} 无活动层时轮播底边需完整铺满`)
        assert.deepEqual(seams.cardTop, [1, 3, 1], `${label} 无活动层时信息层两角应露出轮播、中间盖住`)
      }
      assert.deepEqual(seams.belowCorners, [3, 3, 3], `${label} 圆角以下必须完整接成内容底座`)
      if (query) assert.equal(seams.fallbackActive, true, `${label} 必须确认 CSS 圆角兜底已在独立卡片上启动`)
      assert.equal(seams.cardDecorated, false, `${label} 全站圆角兜底不得接管信息层`)
    }
  }
  await send('Emulation.setScrollbarsHidden', { hidden: false }, sessionId)
}
