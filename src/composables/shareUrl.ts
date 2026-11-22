import { shortCodeFor } from '@/data/shortLinks'

/**
 * 分享地址的唯一来源：复制链接、二维码、分享海报、canonical / og:url 都走这里。
 *
 * - 生产构建：`.env.production` 里的 `VITE_SITE_ORIGIN`（https://trip.aboutmeking.cn），
 *   即使在 localhost 上 `npm run preview`，生成的二维码也指向线上域名。
 * - 本地开发：未配置 `VITE_SITE_ORIGIN`，回退到当前 `location.origin`（局域网 IP 访问时手机可扫）。
 * - 对外地址一律用短码路径（/<code>），隐藏 /trip/<slug> 里的路线名和天数；长链接仍可访问，作兼容。
 */

/** 规范化配置的站点源：只保留 protocol + host，非法值视为未配置 */
function normalizeOrigin(value: string | undefined) {
  const raw = value?.trim()
  if (!raw) return ''
  try {
    const url = new URL(raw)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : ''
  } catch {
    return ''
  }
}

/** 构建时配置的站点源（无结尾斜杠）；未配置时为空字符串 */
export const SITE_ORIGIN = normalizeOrigin(import.meta.env.VITE_SITE_ORIGIN)

/** 分享用的 origin：优先配置的站点源，否则当前页面 origin（SSR 无 location 时返回空串） */
export function shareOrigin() {
  return SITE_ORIGIN || (typeof location === 'undefined' ? '' : location.origin)
}

/** 某个站内路径的绝对分享地址；默认当前页（pathname，不带 hash / query） */
export function shareUrl(pathname = location.pathname) {
  return `${shareOrigin()}${pathname.startsWith('/') ? pathname : `/${pathname}`}`
}

/**
 * 详情页的规范短路径，由 slug 显式构造（含 BASE_URL）。
 * 一个产品可能有多条路线（如藏东 A 线 / B 线），分享地址必须绑定当前这条 slug，
 * 不能依赖浏览器地址栏或共用产品页地址，否则扫出来会定位到别的走法。
 *
 * 短码优先：已登记的路线返回 /<code>（不暴露路线语义）；未登记的 slug 回退长路径，保证旧链接不失效。
 */
export function tripPath(slug: string) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  const code = shortCodeFor(slug)
  return code ? `${base}/${code}` : `${base}/trip/${slug}`
}

/** 某条具体路线的绝对分享地址：二维码 / 海报 / 复制链接都走这里，始终指向传入的 slug */
export function tripShareUrl(slug: string) {
  return shareUrl(tripPath(slug))
}

/**
 * 站内跳转到某条路线的 RouterLink `to` 值（短码路径 + 可选 hash）。
 * 返回字符串而非命名路由：SSR 回归用的轻量 router 不必注册短码路由也能解析出 href。
 * hash 传 '#d2' 或 'd2' 都归一成带 # 的锚点。
 */
export function tripHref(slug: string, hash = '') {
  const anchor = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : ''
  return `${tripPath(slug)}${anchor}`
}

/** 当前详情页的分享地址（二维码 / 海报 / 复制链接共用） */
export function currentPageUrl() {
  return shareUrl()
}

/** 本地地址生成的二维码，手机扫了打不开；默认判断的是分享地址的主机名 */
export function isLocalHost(hostname = new URL(shareOrigin()).hostname) {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase()
  return host === 'localhost' || host.endsWith('.localhost') || host === '::1' || host === '0.0.0.0' || /^127\./.test(host)
}

/** 写入（不存在则创建）<link rel="canonical"> 与 <meta property="og:url">，跟随路由更新 */
export function applyCanonical(pathname = location.pathname) {
  const url = shareUrl(pathname)
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'canonical'
    document.head.appendChild(link)
  }
  link.href = url
  let og = document.querySelector<HTMLMetaElement>('meta[property="og:url"]')
  if (!og) {
    og = document.createElement('meta')
    og.setAttribute('property', 'og:url')
    document.head.appendChild(og)
  }
  og.content = url
}
