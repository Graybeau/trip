/**
 * 分享地址的唯一来源：复制链接、二维码、分享海报、canonical / og:url 都走这里。
 *
 * - 生产构建：`.env.production` 里的 `VITE_SITE_ORIGIN`（https://trip.aboutmeking.cn），
 *   即使在 localhost 上 `npm run preview`，生成的二维码也指向线上域名。
 * - 本地开发：未配置 `VITE_SITE_ORIGIN`，回退到当前 `location.origin`（局域网 IP 访问时手机可扫）。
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

/** 分享用的 origin：优先配置的站点源，否则当前页面 origin */
export function shareOrigin() {
  return SITE_ORIGIN || location.origin
}

/** 某个站内路径的绝对分享地址；默认当前页（pathname，不带 hash / query） */
export function shareUrl(pathname = location.pathname) {
  return `${shareOrigin()}${pathname.startsWith('/') ? pathname : `/${pathname}`}`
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
