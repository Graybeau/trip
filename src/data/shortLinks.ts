/**
 * 分享短码：把语义化的详情页路径（/trip/<slug>，暴露路线名与天数）换成短链 /<code>。
 *
 * 设计约束：
 * - 短码是稳定标识，一旦分享出去就不能改，否则旧链接失效。新增路线必须在此登记唯一短码。
 * - 每条真实路线与短码一一对应；解析失败一律返回 undefined，不回退到任意路线（避免串线）。
 * - 只做映射与校验，不依赖浏览器 / import.meta.env，便于 Node 回归脚本直接校验。
 */

/** slug → 分享短码。短码不含路线语义；长度 3–6，仅小写字母与数字。 */
export const SHORT_CODE_BY_SLUG: Readonly<Record<string, string>> = Object.freeze({
  'cangdong-12d': 'cd1',
  'cangdong-12d-b': 'cd2',
  'cuomei-2d': 'cm2',
  'zangnan-6d': 'zn6',
  'zhufeng-9d': 'zf9',
  'himalaya-border-8d': 'hb8',
  'himalaya-border-10d-b': 'hb10',
})

/** 短码 → slug（每次从上面的表反推，避免两份手写映射漂移） */
const SLUG_BY_SHORT_CODE: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(Object.entries(SHORT_CODE_BY_SLUG).map(([slug, code]) => [code, slug])),
)

/** 合法短码：3–6 位小写字母 / 数字（与首页 / 其它静态路径区分，便于 catch-all 兜底） */
export const SHORT_CODE_PATTERN = /^[a-z0-9]{3,6}$/

/** 某条路线是否登记了短码 */
export function hasShortCode(slug: string): boolean {
  return Object.hasOwn(SHORT_CODE_BY_SLUG, slug)
}

/** slug → 短码；未登记的路线返回空串，由调用方决定是否回退长链接 */
export function shortCodeFor(slug: string): string {
  return Object.hasOwn(SHORT_CODE_BY_SLUG, slug) ? SHORT_CODE_BY_SLUG[slug]! : ''
}

/** 短码 → slug；非法 / 未登记短码返回空串，绝不回退到某条默认路线 */
export function slugForShortCode(code: string): string {
  if (!SHORT_CODE_PATTERN.test(code)) return ''
  return Object.hasOwn(SLUG_BY_SHORT_CODE, code) ? SLUG_BY_SHORT_CODE[code]! : ''
}

/** 数据接入自检：每个登记的短码合法、无重复、双向可逆、slug 均在白名单内 */
export function validateShortCodes(slugs: readonly string[]): void {
  const fail = (message: string): never => { throw new Error(`分享短码：${message}`) }
  const expected = new Set(slugs)
  const seen = new Set<string>()
  for (const [slug, code] of Object.entries(SHORT_CODE_BY_SLUG)) {
    if (!expected.has(slug)) fail(`未登记路线 ${slug} 不应有短码`)
    if (!SHORT_CODE_PATTERN.test(code)) fail(`${slug} 的短码「${code}」格式非法`)
    if (seen.has(code)) fail(`短码「${code}」重复`)
    seen.add(code)
    if (slugForShortCode(code) !== slug) fail(`短码「${code}」无法反查 ${slug}`)
  }
  for (const slug of slugs) {
    if (!hasShortCode(slug)) fail(`路线 ${slug} 缺少短码`)
  }
}
