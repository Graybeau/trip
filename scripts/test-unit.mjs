import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { createServer } from 'vite'

let server
let promotionMod
let contentMod
let shortLinksMod
let itineraryMod
let squircleMod

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
  promotionMod = await server.ssrLoadModule('/src/data/promotion.ts')
  contentMod = await server.ssrLoadModule('/src/i18n/content.ts')
  shortLinksMod = await server.ssrLoadModule('/src/data/shortLinks.ts')
  itineraryMod = await server.ssrLoadModule('/src/data/itinerary.ts')
  squircleMod = await server.ssrLoadModule('/src/composables/useSquircleClip.ts')
})

after(async () => {
  await server?.close()
})

describe('promotion', () => {
  const samplePromo = {
    id: 'test-promo',
    label: '早鸟',
    title: '早鸟优惠',
    desc: '测试描述',
    price: 5800,
    departureStart: '2026-12-10T00:00:00+08:00',
    departureEnd: '2026-12-12T00:00:00+08:00',
    timeZone: 'Asia/Shanghai',
    earlyBirdCutoffDays: 10,
  }

  it('computes promotion phase and early bird window accurately', () => {
    const { promotionPhase, isEarlyBirdWindow, effectivePrice } = promotionMod
    assert.equal(promotionPhase(samplePromo, Date.parse('2026-11-25T12:00:00+08:00')), 'active')
    assert.equal(promotionPhase(samplePromo, Date.parse('2026-12-12T00:00:00+08:00')), 'ended')
    assert.equal(isEarlyBirdWindow(samplePromo, Date.parse('2026-11-29T23:59:59+08:00')), true)
    assert.equal(isEarlyBirdWindow(samplePromo, Date.parse('2026-11-30T00:00:00+08:00')), false)
    assert.equal(effectivePrice(6800, [samplePromo], Date.parse('2026-11-25T12:00:00+08:00')), 5800)
    assert.equal(effectivePrice(6800, [samplePromo], Date.parse('2026-12-01T12:00:00+08:00')), 6800)
  })
})

describe('i18n content overlay', () => {
  it('merges translatable strings while ignoring skip keys and prototype pollution', () => {
    const { mergeOverlay, isTranslatable } = contentMod
    assert.equal(isTranslatable('title', '藏东秘境'), true)
    assert.equal(isTranslatable('src', '藏东.webp'), false)
    assert.equal(isTranslatable('title', 'TRIP'), false)

    const source = { title: '藏东秘境', src: '/a.webp', count: 12 }
    const overlay = JSON.parse('{"title":"East Tibet","src":"/hacked.webp","count":99,"__proto__":{"polluted":true}}')
    const merged = mergeOverlay(source, overlay)
    assert.deepEqual(merged, { title: 'East Tibet', src: '/a.webp', count: 12 })
    assert.equal(({}).polluted, undefined)
  })
})

describe('shortLinks', () => {
  it('resolves valid short codes and rejects prototype keys', () => {
    const { shortCodeFor, slugForShortCode } = shortLinksMod
    assert.equal(shortCodeFor('cangdong-12d'), 'cd1')
    assert.equal(slugForShortCode('cd1'), 'cangdong-12d')
    assert.equal(slugForShortCode('__proto__'), '')
    assert.equal(shortCodeFor('constructor'), '')
  })
})

describe('itinerary', () => {
  it('groups sight highlights into one node and orders timeline stably', () => {
    const { buildTimeline } = itineraryMod
    const events = buildTimeline({
      id: 'd1',
      label: 'D1',
      stops: ['拉萨', '林芝'],
      stay: '林芝',
      chips: [],
      desc: 'desc',
      overview: { segment: '拉萨 → 林芝', stay: '林芝', altitude: '3000 m', keyword: '' },
      opening: { kind: 'car', title: '交通', lines: ['越野车'] },
      breakfast: '含早餐',
      highlights: [
        { title: '景点A', category: '山峰', description: 'a', kind: 'sight' },
        { title: '体验X', category: '体验', description: 'x', kind: 'activity' },
        { title: '景点B', category: '湖泊', description: 'b', kind: 'sight' },
      ],
      ending: { kind: 'stay', title: '住宿', lines: ['酒店'] },
    })
    assert.deepEqual(events.map(e => e.kind), ['food', 'car', 'activity', 'sight', 'stay'])
    assert.equal(events.find(e => e.kind === 'sight')?.highlights?.length, 2)
  })
})

describe('superellipsePath', () => {
  it('generates closed SVG path with clamped corner radii', () => {
    const { superellipsePath } = squircleMod
    const path = superellipsePath(300, 200, 30, 30, 0, 30)
    assert.ok(path.startsWith('M 30.00,0'))
    assert.ok(path.endsWith('Z'))
  })
})
