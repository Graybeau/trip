import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { loadTrip, validateTrip } = await server.ssrLoadModule('/src/data/trips.ts')
  const { routeCards, assertRouteStatus, routeStatusFor, ROUTE_STATUS, assertShortLabel, showRouteChips } = await server.ssrLoadModule('/src/data/home.ts')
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
  assert.equal(showRouteChips, routeCards.length > 1)
  assert.throws(() => assertShortLabel({ slug: 'bad', shortLabel: '' }), /缺少 shortLabel/)
  assert.throws(() => assertShortLabel({ slug: 'bad', shortLabel: '藏东秘境线' }), /超过 4 字/)
  console.log('P2-3 shortLabel 通过（藏东 / 措美，≤4 字，缺省或超长会抛错）')
  console.log('P1-1 价格 × 状态矩阵通过（措美 ¥1680 / 藏东 ¥13880 均可直接出发；矛盾数据会抛错）')
  const { buildTimeline } = await server.ssrLoadModule('/src/data/itinerary.ts')
  const { scenerySlides } = await server.ssrLoadModule('/src/data/scenery.ts')
  assert.equal(new Set(scenerySlides.map(item => item.id)).size, scenerySlides.length)
  for (const slide of scenerySlides) {
    const detail = await loadTrip(slide.route.slug)
    assert.ok(detail, `${slide.id} 必须关联真实路线`)
    if (slide.dayId) assert.ok(detail.days.some(day => day.id === slide.dayId), `${slide.id} 必须关联该路线的有效日期`)
  }
  const { default: DayTimeline } = await server.ssrLoadModule('/src/components/trip/DayTimeline.vue')
  const { default: TripView } = await server.ssrLoadModule('/src/views/TripView.vue')
  const renderPage = async detail => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: { template: '<div />' } }] })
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
      const expectedTitles = [...expected.filter(item => item.image), ...expected.filter(item => !item.image)].map(item => item.title)
      const actualTitles = [...preview.matchAll(/class="highlight-caption">([^<]*)<\/span>/g)].map(match => match[1])
      assert.deepEqual(actualTitles, expectedTitles, `${day.label} 预览只含景点`)
      assert.equal(html.includes('class="day-previews"'), expected.length > 0)
      const panelTag = html.match(/<div[^>]*class="day-panel"[^>]*>/)?.[0] ?? ''
      if (index === 0) assert.ok(!panelTag.includes('display:none;'), `${day.label} 默认展开`)
      else assert.match(panelTag, /display:none;/, `${day.label} 默认收起`)
      assert.ok(html.includes(day.desc))
    }
    const html = await renderPage(detail)
    assert.equal((html.match(/class="day(?:\s[^"]*)?"/g) ?? []).length, detail.days.length)
    if (detail.info.price > 0) assert.ok(html.includes(detail.info.price.toLocaleString('zh-CN')) || html.includes(String(detail.info.price)))
    else {
      // P1-1：无报价详情页 Hero / 费用区 / 底栏统一「价格待定 / 咨询获取报价」，且不出现可成行字样
      assert.ok((html.match(/价格待定/g) ?? []).length >= 3, `${summary.slug} Hero / 费用 / 底栏都应显示价格待定`)
      assert.ok((html.match(/咨询获取报价/g) ?? []).length >= 3, `${summary.slug} Hero / 费用 / 底栏都应显示咨询获取报价`)
      for (const word of ['可直接出发', '即刻成行']) assert.ok(!html.includes(word), `${summary.slug} 无报价不得出现 ${word}`)
    }
    console.log(`${summary.slug}：${detail.days.length} 天，独立数据、单景点节点、纯景点预览、首日展开其余折叠通过`)
  }
  for (const slug of ['not-entered', 'constructor', '__proto__', 'toString', '']) {
    assert.equal(await loadTrip(slug), null, `${slug} 不可加载默认路线`)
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
