import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

const tripCss = readFileSync(new URL('../src/styles/trip.css', import.meta.url), 'utf8')
const designTokenSources = [
  'public/assets/design-system/tokens.css',
  'src/styles/trip.css',
  'src/styles/home.css',
].map(file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')).join('\n')
const designTokenDefinitions = new Set([...designTokenSources.matchAll(/--([\w-]+)\s*:/g)].map(([, name]) => `--${name}`))
const checkedDesignToken = /^--(?:ink(?:-[\w-]+)?|fs-[\w-]+|lh-[\w-]+|surface(?:-[\w-]+)?|line(?:-[\w-]+)?)$/
for (const [, token] of tripCss.matchAll(/var\((--[\w-]+)/g)) {
  if (checkedDesignToken.test(token)) assert.ok(designTokenDefinitions.has(token), `trip.css 引用了未定义的设计令牌 ${token}`)
}

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
const { loadTrip, validateTrip } = await server.ssrLoadModule('/src/data/trips.ts')
// 分享地址由 slug 显式构造：A/B 线各指向自己的详情页，不受当前地址影响，也不带 hash / query。
// 一个产品多条路线时二维码 / 海报 / 复制链接必须定位到指定路线，这里从源头锁定。
// 对外地址一律走短码（/<code>），不暴露路线名与天数；长链接只做兼容。
const { tripPath, tripShareUrl } = await server.ssrLoadModule('/src/composables/shareUrl.ts')
const { SHORT_CODE_BY_SLUG, slugForShortCode, validateShortCodes } = await server.ssrLoadModule('/src/data/shortLinks.ts')
validateShortCodes(['cangdong-12d', 'cangdong-12d-b', 'cuomei-2d', 'zangnan-6d', 'zhufeng-9d', 'himalaya-border-8d', 'himalaya-border-10d-b'])
assert.equal(tripPath('cangdong-12d'), '/cd1')
assert.equal(tripPath('cangdong-12d-b'), '/cd2')
assert.equal(tripPath('zhufeng-9d'), '/zf9')
assert.notEqual(tripPath('cangdong-12d'), tripPath('cangdong-12d-b'), 'A/B 线的分享路径必须不同')
assert.ok(tripShareUrl('cangdong-12d-b').endsWith('/cd2'), 'B 线分享地址应指向自己的短码')
assert.ok(!tripShareUrl('cangdong-12d-b').includes('#') && !tripShareUrl('cangdong-12d-b').includes('?'), '分享地址不带 hash / query')
assert.ok(!tripShareUrl('cangdong-12d-b').includes('cangdong-12d-b'), '分享地址不得暴露路线 slug')
assert.equal(slugForShortCode('cd2'), 'cangdong-12d-b', '短码必须反查回本路线')
assert.equal(slugForShortCode('notregistered'), '', '未登记短码不得回退到任意路线')
assert.equal(slugForShortCode('cangdong-12d'), '', '长 slug 不是合法短码')
assert.equal(Object.values(SHORT_CODE_BY_SLUG).length, 7, '每条真实路线都要有短码')
assert.equal(tripPath('himalaya-border-8d'), '/hb8', '边境线 A 线短码')
assert.equal(tripPath('himalaya-border-10d-b'), '/hb10', '边境线 B 线短码')
assert.notEqual(tripPath('himalaya-border-8d'), tripPath('himalaya-border-10d-b'), '边境线 A/B 分享地址必须不同')
  const { setLocale } = await server.ssrLoadModule('/src/i18n/index.ts')
  const { routeCards, assertRouteStatus, routeStatusFor, ROUTE_STATUS, assertShortLabel, showRouteChips, routeVariantGroup } = await server.ssrLoadModule('/src/data/home.ts')
  // P1-1 价格 × 状态矩阵：price>0 →「可直接出发」；price===0 →「接受意向咨询」，禁止「可直接出发 / 即刻成行」
  for (const card of routeCards) {
    assertRouteStatus(card)
    if (card.price > 0) assert.equal(card.status, ROUTE_STATUS.ready, `${card.slug} 有价应为可直接出发`)
    else {
      assert.equal(card.status, ROUTE_STATUS.inquiry, `${card.slug} 无报价应为接受意向咨询`)
      for (const word of ['可直接出发', '即刻成行']) assert.ok(!card.status.includes(word), `${card.slug} 无报价不得显示 ${word}`)
    }
  }
  assert.equal(routeStatusFor(0), '接受意向咨询')
  assert.equal(routeStatusFor(13880), '可直接出发')
  assert.throws(() => assertRouteStatus({ slug: 'bad', price: 0, status: '可直接出发' }), /接受意向咨询/)
  assert.throws(() => assertRouteStatus({ slug: 'bad', price: 0, status: '即刻成行' }), /接受意向咨询/)
  assert.throws(() => assertRouteStatus({ slug: 'bad', price: 100, status: '接受意向咨询' }), /可直接出发/)
  // 措美 cuomei-2d 已报价 1680（home.ts 与 routes JSON 对齐），状态由价格派生为「可直接出发」
  assert.equal(routeCards.find(card => card.slug === 'cuomei-2d')?.price, 1680)
  assert.equal(routeCards.find(card => card.slug === 'cuomei-2d')?.status, '可直接出发')
  assert.equal(routeCards.find(card => card.slug === 'cangdong-12d')?.status, '可直接出发')
  // P2-3：shortLabel 必填、≤4 字、互不重复；藏东 / 措美；多路线才显示归属芯片
  for (const card of routeCards) { assertShortLabel(card); assert.ok([...card.shortLabel].length <= 4 && card.title.length > card.shortLabel.length) }
  assert.equal(new Set(routeCards.map(card => card.shortLabel)).size, routeCards.length, 'shortLabel 不得重复')
  assert.equal(routeCards.find(card => card.slug === 'cangdong-12d')?.shortLabel, '藏东')
  assert.equal(routeCards.find(card => card.slug === 'cuomei-2d')?.shortLabel, '措美')
  assert.equal(routeCards.find(card => card.slug === 'zangnan-6d')?.shortLabel, '藏南')
  assert.equal(routeCards.find(card => card.slug === 'zangnan-6d')?.price, 6880)
  assert.equal(routeCards.find(card => card.slug === 'zangnan-6d')?.status, '可直接出发')
  assert.equal(showRouteChips, routeCards.length > 1)
  // 边境线 A/B：同一产品卡的两个走法，同类不同价（A ¥7,880 / B ¥10,880）；D1—D6 逐字一致，D7 起分叉
  {
    const group = routeVariantGroup('himalaya-border-8d')
    assert.deepEqual(group.map(card => card.slug), ['himalaya-border-8d', 'himalaya-border-10d-b'])
    assert.deepEqual(group.map(card => card.variant?.label), ['A 线', 'B 线'])
    assert.deepEqual(group.map(card => card.price), [7880, 10880], 'A 线 ¥7,880 / B 线 ¥10,880')
    assert.equal(new Set(group.map(card => card.category)).size, 1, '同一产品卡的走法必须同类')
    assert.deepEqual(group.map(card => card.days), [8, 10], 'A 线 8 天 / B 线 10 天')
    assert.equal(routeVariantGroup('zhufeng-9d').length, 0, '单线路线不应有走法切换')
    const sourceA = JSON.parse(readFileSync(new URL('../src/data/routes/himalaya-border-8d.json', import.meta.url), 'utf8'))
    const sourceB = JSON.parse(readFileSync(new URL('../src/data/routes/himalaya-border-10d-b.json', import.meta.url), 'utf8'))
    assert.deepEqual(sourceB.days.slice(1, 6), sourceA.days.slice(1, 6), 'B 线 D2—D6 与 A 线完全一致')
    const d1A = structuredClone(sourceA.days[0]), d1B = structuredClone(sourceB.days[0])
    assert.equal(d1B.highlights[1].description, d1A.highlights[1].description.replace('8 天路书', '10 天路书'), '集合日行前会议只改路书天数口径')
    d1B.highlights[1].description = d1A.highlights[1].description
    assert.deepEqual(d1B, d1A, 'B 线 D1 除行前会议天数口径外与 A 线一致')
    assert.notDeepEqual(sourceB.days.slice(6), sourceA.days.slice(6), 'B 线 D7 起应独立成线')
    assert.ok(sourceB.days.slice(6).every(day => day.highlights.length && day.ending), 'B 线后四天各有独立时间线')
    assert.equal(sourceA.info.price, 7880, 'A 线详情报价 ¥7,880')
    assert.equal(sourceB.info.price, 10880, 'B 线详情报价 ¥10,880')
    assert.equal(group[0].price, sourceA.info.price, 'A 线首页摘要与详情同源')
    assert.equal(group[1].price, sourceB.info.price, 'B 线首页摘要与详情同源')
  }
  assert.throws(() => assertShortLabel({ slug: 'bad', shortLabel: '' }), /缺少 shortLabel/)
  assert.throws(() => assertShortLabel({ slug: 'bad', shortLabel: '藏东秘境线' }), /超过 4 字/)
  console.log('P2-3 shortLabel 通过（藏东 / 措美 / 藏南，≤4 字，缺省或超长会抛错）')
  console.log('P1-1 价格 × 状态矩阵通过（措美 ¥1680 / 藏东 ¥13880 / 藏南 ¥6880 均可直接出发；矛盾数据会抛错）')
  const { buildTimeline } = await server.ssrLoadModule('/src/data/itinerary.ts')
  const { scenerySlides } = await server.ssrLoadModule('/src/data/scenery.ts')
  assert.equal(new Set(scenerySlides.map(item => item.id)).size, scenerySlides.length)
  for (const slide of scenerySlides) {
    const detail = await loadTrip(slide.route.slug)
    assert.ok(detail, `${slide.id} 必须关联真实路线`)
    if (slide.dayId) assert.ok(detail.days.some(day => day.id === slide.dayId), `${slide.id} 必须关联该路线的有效日期`)
  }
const { default: DayTimeline } = await server.ssrLoadModule('/src/components/trip/DayTimeline.vue')
// 节点类型标题全部可见（集合 / 交通 / 景点 / 体验 / 住宿 / 餐饮 / 散团 / 解散）。
// 白名单按当前语言的实际渲染文案（含 i18n 译法与数据 overlay 的译法，如 en 的 Transport / Vehicle）维护。
// 「当日安排 / info」节点已按用户要求移除，不再列入。
const visibleTimelineTitles = {
  'zh-CN': new Set(['集合', '散团', '解散', '出行提示', '餐饮', '住宿', '景点', '用车', '交通', '体验', '雪山攀登 · 达瓦神山', '蓝松湖皮划艇', '娘觉宗玛冰川皮划艇', '行前会议', '行程会议']),
  'zh-TW': new Set(['集合', '散團', '解散', '出行提示', '餐飲', '住宿', '景點', '用車', '交通', '體驗', '雪山攀登 · 達瓦神山', '藍松湖皮划艇', '娘覺宗瑪冰川皮划艇', '行前會議', '行程會議']),
  en: new Set(['Meet-up', 'Trip ends', 'Tour ends', 'Farewell', 'Travel tip', 'Meals', 'Stay', 'Sights', 'Vehicle', 'Transport', 'Experience', 'Snow-peak climb · Dawu Sacred Mountain', 'Lansong Lake kayaking', 'Kayaking at Niangjue Zongma Glacier', 'Pre-trip briefing', 'Accommodation', 'Dismissal', 'Trip meeting']),
}
for (const locale of ['zh-CN', 'zh-TW', 'en']) {
  setLocale(locale)
  for (const summary of routeCards) {
    const detail = await loadTrip(summary.slug, locale)
    assert.ok(detail, `${summary.slug} ${locale} 路线必须可加载`)
    for (const day of detail.days) {
      const html = await renderToString(createSSRApp(DayTimeline, { day, expanded: true }))
      const titles = [...html.matchAll(/<h5 class="timeline-title">([^<]*)<\/h5>/g)].map(([, title]) => title)
      assert.ok(titles.every(title => visibleTimelineTitles[locale].has(title)), `${summary.slug} ${locale} ${day.label} 时间线可见标题非法：${titles.join('、')}`)
    }
  }
}
setLocale('zh-CN')
const { default: TripView } = await server.ssrLoadModule('/src/views/TripView.vue')
const renderPage = async detail => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: { template: '<div />' } }, // 详情页 A/B 换线用短码字符串路径跳转，SSR 渲染需要这些路由才能解析
       { path: '/trip/:slug', name: 'trip-detail', component: { template: '<div />' } },
       { path: '/:shortCode', name: 'trip-short', component: { template: '<div />' } }] })
    await router.push('/')
    const app = createSSRApp(TripView, { detail })
    app.use(router)
    app.directive('reveal', {})
    return renderToString(app)
  }


  assert.equal(new Set(routeCards.map(item => item.slug)).size, routeCards.length)
  for (const summary of routeCards) {
    const detail = await loadTrip(summary.slug)
    assert.ok(detail)
    assert.equal(detail.info.slug, summary.slug)
    assert.equal(detail.days.length, summary.days)
    validateTrip(detail)
    for (const [index, day] of detail.days.entries()) {
      const expected = day.highlights.filter(item => item.kind === 'sight')
      const nodes = buildTimeline(day).filter(event => event.kind === 'sight')
      assert.equal(nodes.length, expected.length ? 1 : 0, `${day.label} 单景点节点`)
      assert.deepEqual(nodes.flatMap(node => node.highlights ?? []), expected)
      const html = await renderToString(createSSRApp(DayTimeline, { day, expanded: index === 0 }))
      const preview = html.match(/<div[^>]*class="day-previews"[^>]*>([\s\S]*?)<div[^>]*class="day-panel"/)?.[1] ?? ''
      // 收起态预览放全部景点：无图景点由 scenicPlaceholder 用统一占位图兜底，不再隐藏
      const noPhoto = expected.filter(item => !item.image)
      const actualTitles = [...preview.matchAll(/class="highlight-caption">([^<]*)<\/span>/g)].map(match => match[1])
      assert.deepEqual(actualTitles, expected.map(item => item.title), `${day.label} 预览含全部景点（无图用占位图）`)
      assert.equal(html.includes('class="day-previews"'), expected.length > 0, `${day.label} 有景点时渲染预览容器`)
      // 展开态「景点」节点逐个渲染全部景点；无图景点同样出图（占位图），说明 / 数据面板 / 备注一个不少
      const panel = html.slice(html.indexOf('class="day-panel"'))
      for (const item of expected) {
        assert.ok(panel.includes(`<h5>${item.title}</h5>`), `${day.label} 展开态含景点「${item.title}」`)
        if (item.description) assert.ok(panel.includes(item.description), `${day.label}「${item.title}」说明保留`)
        for (const stat of item.stats ?? []) assert.ok(panel.includes(stat.v), `${day.label}「${item.title}」数据面板保留`)
        for (const note of item.notes ?? []) assert.ok(panel.includes(note), `${day.label}「${item.title}」备注保留`)
      }
      // 无图景点必须有图片格，且 src 为用户指定的占位图原始 URL（不本地化）
      const PLACEHOLDER = 'https://static.aboutmeking.cn/common/trip_scenic_placehoder.png'
      const placeholderHits = (panel.match(new RegExp(PLACEHOLDER.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) ?? []).length
      assert.ok(placeholderHits >= noPhoto.length, `${day.label} 无图景点均用占位图（卡片+相册共 ${placeholderHits} 处）`)
      assert.equal((panel.match(/class="[^"]*is-textonly[^"]*"/g) ?? []).length, 0, `${day.label} 不再有纯文字景点卡`)
      const panelTag = html.match(/<div[^>]*class="day-panel"[^>]*>/)?.[0] ?? ''
      if (index === 0) assert.ok(!panelTag.includes('display:none;'), `${day.label} 默认展开`)
      else assert.match(panelTag, /display:none;/, `${day.label} 默认收起`)
      // 用户要求移除「当日安排」节点：当日描述文字不再渲染进时间线
      assert.ok(!panel.includes(day.desc), `${day.label} 不再渲染「当日安排」节点`)
    }
    const html = await renderPage(detail)
    const costHtml = html.match(/<section id="cost">([\s\S]*?)<\/section>/)?.[1] ?? ''
    assert.ok(costHtml.includes('class="cost-panel"'), `${summary.slug} 费用包含面板存在`)
    assert.equal((costHtml.match(/class="cost-item"/g) ?? []).length, detail.included.length + detail.excluded.length, `${summary.slug} 包含与不含项目完整`)
    assert.equal((costHtml.match(/class="cost-panel"/g) ?? []).length, detail.excluded.length ? 2 : 1, `${summary.slug} 不含面板按数据渲染`)
    for (const group of [...detail.included, ...detail.excluded]) {
      assert.ok(costHtml.includes(group.lines.join('、')), `${summary.slug} ${group.label} 合并为一段`)
    }
    // 退改规则：有 refund 数据的路线渲染完整条目，无数据路线不渲染区块
    const refundMatch = html.match(/<section id="refund"[^>]*>([\s\S]*?)<\/section>/)
    if (detail.refund?.length) {
      assert.ok(refundMatch, `${summary.slug} 退改规则区块存在`)
      assert.equal((refundMatch[1].match(/class="refund-row"/g) ?? []).length, detail.refund.length, `${summary.slug} 退改规则条目完整`)
      for (const rule of detail.refund) {
        assert.ok(refundMatch[1].includes(`<dt class="refund-row__when">${rule.condition}</dt>`), `${summary.slug} 退改条件「${rule.condition}」存在`)
        assert.ok(refundMatch[1].includes(`<dd class="refund-row__policy">${rule.policy}</dd>`), `${summary.slug} 退改结果「${rule.policy}」存在`)
      }
    } else {
      assert.equal(refundMatch, null, `${summary.slug} 无退改数据时不渲染区块`)
    }
    assert.equal((html.match(/class="day(?:\s[^"]*)?"/g) ?? []).length, detail.days.length)
    if (detail.info.price > 0) assert.ok(html.includes(detail.info.price.toLocaleString('zh-CN')) || html.includes(String(detail.info.price)))
    else {
      // P1-1：无报价详情页 Hero / 费用区 / 底栏统一「价格待定」，且不出现可成行字样。
      // 「咨询获取报价」出现在 Hero 价格副标与底栏（费用 fine 只写「价格待定」），故 ≥2。
      assert.ok((html.match(/价格待定/g) ?? []).length >= 3, `${summary.slug} Hero / 费用 / 底栏都应显示价格待定`)
      assert.ok((html.match(/咨询获取报价/g) ?? []).length >= 2, `${summary.slug} Hero 与底栏应显示咨询获取报价`)
      for (const word of ['可直接出发', '即刻成行']) assert.ok(!html.includes(word), `${summary.slug} 无报价不得出现 ${word}`)
    }
    console.log(`${summary.slug}：${detail.days.length} 天，独立数据、单景点节点、纯景点预览、首日展开其余折叠通过`)
  }
  {
    const costFixture = await loadTrip('cuomei-2d')
    const html = await renderPage({ ...costFixture, excluded: [] })
    const costHtml = html.match(/<section id="cost">([\s\S]*?)<\/section>/)?.[1] ?? ''
    assert.ok(costHtml.includes('class="cost-panel"'), '措美无不含项时保留包含面板')
    assert.equal((costHtml.match(/class="cost-item"/g) ?? []).length, 7, '措美保留七个包含项目')
    assert.equal((costHtml.match(/class="cost-panel"/g) ?? []).length, 1, '措美空不含时仅渲染包含面板')
    assert.ok(!costHtml.includes('class="cost-note"') && !costHtml.includes('class="cost-feedback"'), '费用区不渲染核算备注与复制反馈')
  }
  for (const slug of ['not-entered', 'constructor', '__proto__', 'toString', '']) {
    assert.equal(await loadTrip(slug), null, `${slug} 不可加载默认路线`)
  }

  // ---------- 首屏轮播：选图规则 + heroSlides 校验 + 单图 ----------
  {
    const { pickHeroImages, buildHeroSlides, validateHeroSlides, HERO_SLIDE_LIMIT, HERO_CONFIGURED_LIMIT } = await server.ssrLoadModule('/src/data/heroSlides.ts')
    // B 线手动按行程接入全部景点封面：封面 + 20 张 = 21；珠峰手动配 4 张景点图；其它路线仍是自动横图。
    const expected = { 'cangdong-12d': 5, 'cangdong-12d-b': 21, 'cuomei-2d': 2, 'zangnan-6d': 5, 'zhufeng-9d': 4, 'himalaya-border-8d': 5, 'himalaya-border-10d-b': 5 }
    for (const [slug, count] of Object.entries(expected)) {
      const detail = await loadTrip(slug)
      assert.deepEqual(validateHeroSlides(detail), [], `${slug} heroSlides 数据合法`)
      const picked = pickHeroImages(detail)
      assert.equal(picked.length, count, `${slug} 首屏轮播 ${count} 张`)
      assert.equal(picked[0].src, detail.info.cover.src, `${slug} 第一张固定为封面`)
      const configured = (detail.info.heroSlides?.length ?? 0) > 0
      assert.ok(picked.length <= (configured ? HERO_CONFIGURED_LIMIT : HERO_SLIDE_LIMIT))
      assert.equal(new Set(picked.map(image => image.src)).size, picked.length, `${slug} 轮播不重复`)
      if (configured) {
        // 手动配置的 B 线按景点顺序，含竖图与外链图；只校验顺序与来源，不套横图门槛
        assert.deepEqual(picked.slice(1).map(image => image.src), detail.info.heroSlides.map(ref => typeof ref === 'string' ? ref : ref.src), `${slug} 手动轮播应按景点顺序`)
      } else {
        assert.ok(picked.slice(1).every(image => image.width >= 1200 && image.width / image.height >= 1.3), `${slug} 非封面图均为 ≥1200 横图`)
      }
      const html = await renderPage(detail)
      assert.match(html, new RegExp(`aria-roledescription="carousel"[^>]*data-count="${count}"`), `${slug} SSR 首屏有 ${count} 张轮播`)
      assert.equal((html.match(/class="hero-carousel__dot/g) ?? []).length, count > 1 ? count : 0, `${slug} 圆点数 = 图片数`)
      assert.ok(!html.includes('<figcaption') || !html.includes('hero-visual'), `${slug} 首屏不再有图注`)
    }
    const zhufeng = await loadTrip('zhufeng-9d')
    assert.ok(pickHeroImages(zhufeng).every(image => !image.src.includes('dimg04.c-ctrip.com')), '珠峰首屏轮播不应出现酒店图')
    // 单图：只有封面时不渲染圆点 / 箭头，不可聚焦
    const cuomei = await loadTrip('cuomei-2d')
    assert.equal(buildHeroSlides({ info: { cover: cuomei.info.cover }, images: [] }).length, 1, '只有封面时轮播 1 张')
    const singleHtml = await renderPage({ ...cuomei, images: [] })
    assert.match(singleHtml, /data-count="1"/)
    assert.ok(!singleHtml.includes('hero-carousel__dot') && !singleHtml.includes('hero-carousel__arrow'), '单图不渲染圆点和箭头')
    // 手动配置：顺序即播放顺序，封面固定第一，objectPosition 透传；引用不存在的图会报错
    const cangdong = await loadTrip('cangdong-12d')
    const manual = { ...cangdong, info: { ...cangdong.info, heroSlides: [{ src: '/assets/img/itinerary/sanse-red.webp', objectPosition: 'center 30%' }, '/assets/img/itinerary/baipulong-peak.webp'] } }
    assert.deepEqual(buildHeroSlides(manual).map(slide => [slide.src, slide.objectPosition]), [[cangdong.info.cover.src, 'center'], ['/assets/img/itinerary/sanse-red.webp', 'center 30%'], ['/assets/img/itinerary/baipulong-peak.webp', 'center']])
    assert.equal(validateHeroSlides({ ...manual, info: { ...manual.info, heroSlides: ['/assets/img/nope.webp'] } }).length, 1, 'heroSlides 引用不存在的图片应报错')
    console.log('首屏轮播：藏东 A 5 张、B 21 张（每个景点封面）、措美 2 张、藏南 5 张、珠峰 4 张、边境线 A/B 各 5 张；封面第一、去重、单图无圆点、heroSlides 手动顺序与校验通过')
  }

  // ---------- 特价团期：藏东 12 天出发日期 2026-11-04～11-06（北京时间，团期而非下单时间）特价 6880，原价 13880 划线；即日起展示至团期结束 ----------
  {
    const { promotionPhase, effectivePrice, displayedPromotion, validatePromotions, nextPromotionBoundary, isEarlyBirdWindow } = await server.ssrLoadModule('/src/data/promotion.ts')
    const { setPromotionNow } = await server.ssrLoadModule('/src/composables/usePromotion.ts')
    const cangdong = await loadTrip('cangdong-12d')
    assert.equal(cangdong.info.price, 13880, 'info.price 保持原价，不随活动改动')
    assert.equal(cangdong.promotions?.length, 1)
    const [promo] = cangdong.promotions
    assert.equal(promo.price, 6880)
    assert.equal(promo.departureStart, '2026-11-04T00:00:00+08:00')
    assert.equal(promo.departureEnd, '2026-11-07T00:00:00+08:00')
    assert.equal(promo.publishAt, undefined, '未设公开时间：即日起展示')
    assert.ok(!('startsAt' in promo) && !('endsAt' in promo), '旧字段 startsAt / endsAt 已改为 departureStart / departureEnd')
    for (const text of [promo.title, promo.desc, ...(promo.terms ?? [])]) assert.ok(!/下单|下單/.test(text), `团期文案不得出现下单：${text}`)
    const at = iso => Date.parse(iso)
    // 团期开始前（现在起）即展示特价
    assert.equal(promotionPhase(promo, at('2026-11-02T22:00:00+08:00')), 'active')
    assert.equal(promotionPhase(promo, at('2026-11-03T23:59:59+08:00')), 'active')
    assert.equal(promotionPhase(promo, at('2026-11-04T00:00:00+08:00')), 'active')
    assert.equal(promotionPhase(promo, at('2026-11-06T23:59:59+08:00')), 'active', '最后出发日当天仍为特价')
    assert.equal(promotionPhase(promo, at('2026-11-07T00:00:00+08:00')), 'ended', '团期结束次日 00:00 恢复原价')
    // 时区无关：UTC 2026-11-06T15:59:59Z 即北京时间 11-06 23:59:59；16:00Z 即 11-07 00:00
    assert.equal(promotionPhase(promo, at('2026-11-06T15:59:59Z')), 'active')
    assert.equal(promotionPhase(promo, at('2026-11-06T16:00:00Z')), 'ended')
    assert.equal(effectivePrice(13880, cangdong.promotions, at('2026-11-02T22:00:00+08:00')), 6880)
    assert.equal(effectivePrice(13880, cangdong.promotions, at('2026-11-05T12:00:00+08:00')), 6880)
    assert.equal(effectivePrice(13880, cangdong.promotions, at('2026-11-07T00:00:00+08:00')), 13880)
    assert.equal(displayedPromotion(cangdong.promotions, at('2026-11-07T00:00:00+08:00')), undefined, '团期结束后不再展示')
    assert.equal(nextPromotionBoundary(cangdong.promotions, at('2026-11-02T22:00:00+08:00')), at('2026-11-07T00:00:00+08:00'), '下一个刷新边界是团期结束')
    // 可选 publishAt：公开前不展示、原价；公开后展示至团期结束
    const scheduled = { ...promo, publishAt: '2026-11-03T10:00:00+08:00' }
    assert.equal(promotionPhase(scheduled, at('2026-11-03T09:59:59+08:00')), 'scheduled')
    assert.equal(displayedPromotion([scheduled], at('2026-11-03T09:59:59+08:00')), undefined)
    assert.equal(effectivePrice(13880, [scheduled], at('2026-11-03T09:59:59+08:00')), 13880)
    assert.equal(promotionPhase(scheduled, at('2026-11-03T10:00:00+08:00')), 'active')
    assert.equal(nextPromotionBoundary([scheduled], at('2026-11-02T22:00:00+08:00')), at('2026-11-03T10:00:00+08:00'))
    const fail = message => { throw new Error(message) }
    const bad = patch => () => validatePromotions([{ ...promo, ...patch }], 13880, fail)
    assert.throws(bad({ price: 13880 }), /低于原价/)
    assert.throws(bad({ price: 0 }), /特价无效/)
    assert.throws(bad({ departureStart: '2026-11-04T00:00:00' }), /团期.*时区偏移/)
    assert.throws(bad({ departureEnd: '2026-11-04T00:00:00+08:00' }), /早于团期结束/)
    assert.throws(bad({ publishAt: '2026-11-07T00:00:00+08:00' }), /公开展示时间必须早于团期结束/)
    assert.throws(bad({ publishAt: '2026-11-03' }), /公开展示时间须为/)
    assert.throws(bad({ timeZone: 'Mars/Base' }), /时区/)
    assert.throws(bad({ title: '' }), /缺失/)
    assert.throws(() => validatePromotions([promo, promo], 13880, fail), /重复/)
    assert.throws(bad({ seatsPerCar: 0 }), /每车人数/)
    assert.throws(bad({ seatsPerCar: 3.5 }), /每车人数/)
    // 只有特价 6880 是 4 人 1 车；原价 13880 仍按 3 人 1 车
    assert.equal(promo.seatsPerCar, 4, '特价团期按 4 人 1 车核算')
    assert.equal(cangdong.presentation.costBasis, '3 人 1 车', '原价口径保持 3 人 1 车')
    assert.ok(promo.terms.some(term => term.includes('4 人 1 车')) && !promo.terms.some(term => /特价按 3 人/.test(term)), '团期规则写明特价 4 人 1 车')
    assert.throws(() => validatePromotions([promo], 0, fail), /未定价/)

    // 边境线 A/B：12月19日、1月1日两个早鸟团期，各减 ¥880；info.price 仍是原价
    const hb8 = await loadTrip('himalaya-border-8d')
    const hb10 = await loadTrip('himalaya-border-10d-b')
    for (const [detail, original, discounted] of [[hb8, 7880, 7000], [hb10, 10880, 10000]]) {
      assert.equal(detail.info.price, original, 'info.price 保持原价')
      assert.equal(detail.promotions?.length, 2, '应有两条早鸟团期')
      assert.deepEqual(detail.promotions.map(p => [p.id, p.price, p.departureStart, p.departureEnd, p.earlyBirdCutoffDays]), [
        ['hb-earlybird-20261219', discounted, '2026-12-19T00:00:00+08:00', '2026-12-20T00:00:00+08:00', 10],
        ['hb-earlybird-20270101', discounted, '2027-01-01T00:00:00+08:00', '2027-01-02T00:00:00+08:00', 10],
      ], '两个出发日期与优惠价按 A/B 各自原价核算，均须提前 10 天报名')
      assert.equal(effectivePrice(original, detail.promotions, at('2026-11-24T12:00:00+08:00')), discounted)
      // 早鸟价规则：距集合日不足 10 天即失效（价格恢复原价、隐藏早鸟标识），但团期本身仍 active
      const [first, second] = detail.promotions
      assert.equal(promotionPhase(first, at('2026-12-10T12:00:00+08:00')), 'active', '临界期团期本身仍有效，卡片照常显示')
      assert.equal(isEarlyBirdWindow(first, at('2026-12-08T23:59:59+08:00')), true, '提前满 10 天仍是早鸟价')
      assert.equal(isEarlyBirdWindow(first, at('2026-12-09T00:00:00+08:00')), false, '距 12/19 集合日不足 10 天起早鸟价失效')
      assert.equal(effectivePrice(original, [first], at('2026-12-10T12:00:00+08:00')), original, '早鸟价失效后恢复原价')
      assert.equal(displayedPromotion([first], at('2026-12-10T12:00:00+08:00')), undefined, '早鸟价失效后不再展示优惠')
      assert.equal(nextPromotionBoundary([first], at('2026-11-24T12:00:00+08:00')), at('2026-12-09T00:00:00+08:00'), '刷新边界含早鸟价截止时刻')
      assert.equal(isEarlyBirdWindow(second, at('2026-12-20T00:00:00+08:00')), true, '1月1日团期此时仍在提前报名窗口内')
      assert.equal(effectivePrice(original, detail.promotions, at('2026-12-20T00:00:00+08:00')), discounted, '首个团期早鸟价失效后第二个仍有效')
      assert.equal(effectivePrice(original, detail.promotions, at('2027-01-02T00:00:00+08:00')), original, '全部团期结束恢复原价')
      assert.ok(detail.promotions.every(p => p.showCard === false), '早鸟团期不渲染详情页顶部活动卡')
    }
    const { buildConsultMessage } = await server.ssrLoadModule('/src/composables/useConsult.ts')
    const consultBase = { title: '藏东', days: 12, nights: 11, start: '拉萨', end: '成都', price: 13880 }
    assert.ok(buildConsultMessage({ ...consultBase, promo: { label: promo.label, price: promo.price } }).includes('限时特价 6,880 元 / 人（原价 13,880 元 / 人）'), '特价期咨询文案写明特价与原价')
    assert.ok(buildConsultMessage(consultBase).includes('13,880 元 / 人') && !buildConsultMessage(consultBase).includes('6,880'))
    const { promotionBasis } = await server.ssrLoadModule('/src/composables/usePromotion.ts')
    assert.equal(promotionBasis(promo, '3 人 1 车'), '4 人 1 车')
    assert.equal(promotionBasis(undefined, '3 人 1 车'), '3 人 1 车')
    assert.ok(buildConsultMessage({ ...consultBase, basis: promotionBasis(promo, '3 人 1 车'), promo: { label: promo.label, price: promo.price } }).includes('限时特价 6,880 元 / 人（原价 13,880 元 / 人），4 人 1 车'), '特价期咨询文案按 4 人 1 车')
    assert.ok(buildConsultMessage({ ...consultBase, basis: promotionBasis(undefined, '3 人 1 车') }).includes('13,880 元 / 人，3 人 1 车'), '原价咨询文案仍是 3 人 1 车')
const heroVehicle = html => html.match(/<div[^>]*data-role="vehicle"[^>]*>([\s\S]*?)<\/div>/)?.[1]?.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
    const heroMetaText = html => html.match(/class="hero-price__meta">([\s\S]*?)<\/span>/)?.[1]?.replace(/<!--[\s\S]*?-->/g, '')
    const bbNum = html => html.match(/class="bb-num">([\s\S]*?)<\/div>/)?.[1] ?? ''
    const heroPrice = html => html.match(/class="hero-price__num">([^<]*)</)?.[1]
    const cases = [
      ['2026-11-02T22:00:00+08:00', 'active'],
      ['2026-11-03T23:59:59+08:00', 'active'],
      ['2026-11-04T00:00:00+08:00', 'active'],
      ['2026-11-06T23:59:59+08:00', 'active'],
      ['2026-11-07T00:00:00+08:00', 'ended'],
    ]
    try {
      for (const [now, phase] of cases) {
        setPromotionNow(now)
        const html = await renderPage(cangdong)
        const bar = bbNum(html)
        if (phase === 'active') {
          assert.match(html, /class="promo promo--active"/, `${now} 活动卡展示特价`)
          assert.ok(!html.includes('promo--upcoming') && !html.includes('即将开始') && !html.includes('promo-card__note'), `${now} 不再出现「即将开始」预告`)
          assert.ok(html.includes('出发日期') && !html.includes('下单'), `${now} 活动卡标注出发日期，不出现下单`)
          assert.ok(html.includes('11月4日—11月6日（北京时间）'), '团期日期按北京时间展示')
          assert.ok(bar.startsWith('6,880'), `${now} 底栏显示特价：${bar}`)
          assert.match(bar, /<s class="bb-was"[^>]*>13,880<\/s>/, `${now} 底栏原价划线`)
          assert.equal(heroPrice(html), '6,880')
          assert.match(html, /class="hero-price__was"[^>]*>13,880<\/s>/)
          assert.ok(!html.includes('hero-price__tag'), `${now} Hero 不显示促销角标`)
          assert.match(html, /class="hero-price__was"[^>]*>13,880<\/s>\s*(<!--[^>]*-->\s*)*<span class="hero-price__num">/, `${now} 划线原价在现价左边`)
          assert.ok(html.includes('7,000'), '活动卡显示立省金额')
          assert.equal(heroVehicle(html), '4 人 1 车', `${now} Hero 用车为特价口径`)
          assert.ok(!html.includes('class="cost-note"'), `${now} 费用区不渲染核算注释`)
          assert.equal(heroMetaText(html), undefined, `${now} Hero 价格后不再重复天数 / 车型`)
          assert.ok(!html.includes('限时特价按 4 人 1 车'), `${now} 费用区不渲染促销核算说明`)
          assert.match(html, /<dt>成行方式<\/dt>\s*<dd>4 人 1 车<\/dd>/, `${now} 活动卡显示 4 人 1 车`)
        } else {
          assert.ok(bar.startsWith('13,880'), `${now} 底栏原价：${bar}`)
          assert.ok(!bar.includes('bb-was'), `${now} 底栏无划线`)
          assert.equal(heroPrice(html), '13,880')
          assert.ok(!html.includes('hero-price__was') && !html.includes('cost-summary'))
          assert.ok(!html.includes('promo-card'), '团期结束后活动卡自动隐藏')
          assert.ok(!html.includes('6,880'), '团期结束后不出现特价')
          assert.equal(heroVehicle(html), '3 人 1 车', '团期结束 Hero 用车恢复 3 人 1 车')
          assert.ok(!html.includes('class="cost-note"'), '团期结束后费用区不渲染核算注释')
          assert.equal(heroMetaText(html), undefined)
          assert.ok(!html.includes('4 人 1 车'), '团期结束后不出现 4 人 1 车')
        }
      }
      // 其它路线没有特价团期：底栏不受影响
      setPromotionNow('2026-11-05T12:00:00+08:00')
      const cuomeiHtml = await renderPage(await loadTrip('cuomei-2d'))
      assert.ok(!cuomeiHtml.includes('promo-card') && !cuomeiHtml.includes('bb-was'))
      // 边境线早鸟团期：提前报名窗口内价格生效，但顶部活动卡按数据开关关闭
      setPromotionNow('2026-12-08T12:00:00+08:00')
      for (const detail of [hb8, hb10]) {
        const html = await renderPage(detail)
        assert.ok(!html.includes('promo-card'), `${detail.info.slug} 不应渲染顶部活动卡`)
        assert.ok(html.includes('hero-price__was'), `${detail.info.slug} Hero 早鸟窗口内仍应划线原价`)
      }
      // 两个团期都过了提前报名窗口（12/9 与 12/22）：早鸟价失效，Hero 恢复原价、不再划线
      setPromotionNow('2026-12-25T12:00:00+08:00')
      for (const [detail, original] of [[hb8, '7,880'], [hb10, '10,880']]) {
        const html = await renderPage(detail)
        assert.equal(heroPrice(html), original, `${detail.info.slug} 早鸟价失效后 Hero 恢复原价`)
        assert.ok(!html.includes('hero-price__was'), `${detail.info.slug} 早鸟价失效后不再划线原价`)
      }

      // ---------- 首页路线卡：与详情页同源（路线 JSON promotions），不手写首页特价；摘要 price 仍是原价 ----------
      const { routePromotions, tripCard: homeCangdong } = await server.ssrLoadModule('/src/data/home.ts')
      const { routePricingNow } = await server.ssrLoadModule('/src/composables/usePromotion.ts')
      assert.deepEqual(routePromotions('cangdong-12d'), cangdong.promotions, '首页摘要的特价团期与详情 promotions 是同一份数据')
      assert.equal(routePromotions('cuomei-2d'), undefined)
      assert.equal(routePromotions('zangnan-6d'), undefined)
      assert.equal(routePromotions('__proto__'), undefined)
      assert.equal(homeCangdong.price, 13880, '首页摘要 price 保持原价，与 info.price 一致')
      assert.equal(homeCangdong.price, cangdong.info.price)
      const { default: TripCardList } = await server.ssrLoadModule('/src/components/home/TripCard.vue')
      const renderHomeCards = async () => {
        const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: { template: '<div />' } }, { path: '/trip/:slug', name: 'trip-detail', component: { template: '<div />' } }, { path: '/:shortCode', name: 'trip-short', component: { template: '<div />' } }] })
        await router.push('/')
        const app = createSSRApp(TripCardList)
        app.use(router)
        app.directive('reveal', {})
        app.directive('img-skeleton', {})
        return renderToString(app)
      }
      const cardPrice = (html, slug) => {
        const article = html.match(new RegExp(`<article[^>]*aria-labelledby="trip-${slug}-title"[\\s\\S]*?</article>`))?.[0] ?? ''
        return article.match(/<p class="[^"]*\btrip-card-price\b[^"]*">[\s\S]*?<\/p>/)?.[0] ?? ''
      }
      for (const [now, phase] of cases) {
        setPromotionNow(now)
        const html = await renderHomeCards()
        const price = cardPrice(html, 'cangdong-12d')
        const pricing = routePricingNow(homeCangdong)
        if (phase === 'active') {
          assert.match(price, /<strong>¥6,880<\/strong>/, `${now} 首页卡显示特价：${price}`)
          assert.match(price, /<s class="trip-card-price-was"[^>]*>¥13,880<\/s>/, `${now} 首页卡原价划线`)
          assert.ok(price.includes('is-promo'))
          assert.deepEqual([pricing.price, pricing.originalPrice, pricing.active?.id], [6880, 13880, promo.id])
          assert.ok(!price.includes('核算'), `${now} 首页卡精简后不应有核算口径等冗余文案：${price}`)
        } else {
          assert.match(price, /<strong>¥13,880<\/strong>/, `${now} 首页卡恢复原价：${price}`)
          assert.ok(!price.includes('trip-card-price-was') && !price.includes('is-promo'), `${now} 首页卡无划线`)
          assert.deepEqual([pricing.price, pricing.originalPrice, pricing.active], [13880, undefined, undefined])
          assert.ok(!price.includes('核算'), `${now} 首页卡精简后不应有核算口径等冗余文案：${price}`)
        }
        // 其它路线不受影响
        assert.match(cardPrice(html, 'cuomei-2d'), /<strong>¥1,680<\/strong>/)
        assert.ok(!cardPrice(html, 'cuomei-2d').includes('trip-card-price-was'))
        assert.match(cardPrice(html, 'zangnan-6d'), /<strong>¥6,880<\/strong>/)
        assert.ok(!cardPrice(html, 'zangnan-6d').includes('trip-card-price-was'))
        assert.ok(!cardPrice(html, 'zangnan-6d').includes('核算'), '藏南 6 天卡片精简后无核算冗余文案，且价格不受藏东特价影响')
      }
    } finally {
      setPromotionNow(null)
    }
    console.log('特价团期：出发日期 11-04～11-06（北京时间）；即日起至 11-07 00:00 前底栏 / Hero / 费用区显示 6,880 + 13,880 划线，团期结束自动恢复原价并隐藏活动卡；publishAt 可选；info.price 不变；首页路线卡与详情同源同步切换；非法数据会抛错')
  }

  const original = await loadTrip('cangdong-12d')
  assert.ok(original)
  const originalSnapshot = JSON.stringify(original)
  // 内存测试夹具，不注册到路线目录，也不是实际出行产品。
  const fixture = (slug, count) => {
    const days = Array.from({ length: count }, (_, index) => ({
      id: `d${index + 1}`, label: `D${index + 1}`, stops: [`${slug}起点`, `${slug}终点`],
      stay: `${slug}住宿`, chips: [], desc: `${slug}第${index + 1}天正文`,
      overview: { segment: `${slug}起点 → ${slug}终点`, stay: `${slug}住宿`, altitude: '100 m', keyword: '' },
      highlights: [{ title: `${slug}景点${index + 1}`, category: '测试景点', description: `${slug}景点说明`, kind: 'sight' }],
      opening: { kind: 'car', title: '用车', lines: [`${slug}用车`] },
      ending: { kind: index === count - 1 ? 'finish' : 'stay', title: index === count - 1 ? '散团' : '住宿', lines: [`${slug}结束安排`] },
    }))
    return {
      info: { ...original.info, cover: undefined, slug, title: slug, subtitle: slug, days: count, nights: count - 1, price: count * 100, start: `${slug}起点`, end: `${slug}终点`, headline: [slug], intro: slug, meta: [], pull: '', pullEm: '' },
      days, included: [{ label: '测试费用', lines: [`${slug}包含`] }], excluded: [], vehicles: [], faqs: [], tips: [], whyCards: [], images: [],
      footer: { headline: slug, meta: [], fine: slug },
      presentation: { heroBrand: slug, navBrand: [slug], heroLine: { before: '', emphasis: slug, after: '' }, routeTitle: slug, whyTitle: { before: '', emphasis: '', after: '' }, vehicleSubtitle: '', vehicleIntro: '', costNote: slug, costBasis: slug, footerLine: { before: '', emphasis: slug, after: '' } },
    }
  }
  const a = fixture('fixture-a', 1)
  const b = fixture('fixture-b', 3)
  for (const data of [a, b, a]) {
    validateTrip(data)
    const html = await renderPage(data)
    const other = data === a ? 'fixture-b' : 'fixture-a'
    assert.equal((html.match(/class="day(?:\s[^"]*)?"/g) ?? []).length, data.days.length)
    assert.ok(html.includes(data.days[0].highlights[0].title))
    assert.ok(!html.includes(other))
    for (const wrong of ['拉萨', '南迦巴瓦', '成都', '13880']) assert.ok(!html.includes(wrong), `夹具不得泄漏 ${wrong}`)
    assert.ok(!html.includes('class="image-credits"'))
    assert.ok(!html.includes('href="#route"'))
    assert.ok(!html.includes('href="#elev"'))
  }
  const noSight = { ...a.days[0], highlights: [{ title: '仅散团安排', category: '结束', description: '无景点', kind: 'finish' }] }
  assert.equal(buildTimeline(noSight).some(event => event.kind === 'sight'), false)
  const noSightHtml = await renderToString(createSSRApp(DayTimeline, { day: noSight, expanded: false }))
  assert.ok(!noSightHtml.includes('class="day-previews"'))
  const invalid = { ...a, info: { ...a.info, days: 2 } }
  assert.throws(() => validateTrip(invalid), /天数与每日行程不一致/)
  const duplicate = { ...b, days: [b.days[0], b.days[0], b.days[2]] }
  assert.throws(() => validateTrip(duplicate), /重复日期标识/)
  assert.equal(JSON.stringify(original), originalSnapshot, '测试及渲染不得改变真实路线')
  const missingHtml = await renderPage(null)
  assert.ok(missingHtml.includes('路线不存在或尚未录入'))
  assert.ok(!missingHtml.includes('class="day"'))
  console.log('内存 1 日/3 日路线使用相同 D1 标识仍独立；未知路线、无景点预览、缺少章节、数据约束通过')
} finally {
  await server.close()
}
