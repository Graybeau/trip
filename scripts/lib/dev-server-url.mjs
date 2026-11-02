// 解析本机 dev server 地址。
// macOS + Node 17+ 下 Vite 默认 host=localhost 往往只绑定 IPv6 [::1]，
// 写死 http://127.0.0.1:5173 会 ECONNREFUSED；反之亦然。这里按候选顺序探测，取第一个能连上的。
// 显式传入的 URL（环境变量）优先，并同样做 127.0.0.1 ↔ [::1] ↔ localhost 回退。
import http from 'node:http'

const probe = url => new Promise(resolve => {
  const req = http.get(url, { timeout: 1500 }, res => { res.resume(); resolve(res.statusCode > 0 && res.statusCode < 500) })
  req.once('timeout', () => { req.destroy(); resolve(false) })
  req.once('error', () => resolve(false))
})

const LOOPBACK = ['127.0.0.1', '[::1]', 'localhost']

/** @param {string | undefined} explicit 例如 process.env.HOME_URL；@returns 不带结尾斜杠的 origin+path */
export async function resolveDevServerUrl(explicit, fallbackPort = 5173) {
  const base = new URL(explicit || `http://127.0.0.1:${fallbackPort}/`)
  const candidates = [base.href]
  if (LOOPBACK.includes(base.hostname) || base.hostname === '::1') {
    for (const host of LOOPBACK) {
      const alt = new URL(base.href)
      alt.hostname = host
      if (!candidates.includes(alt.href)) candidates.push(alt.href)
    }
  }
  for (const url of candidates) {
    if (await probe(url)) return url.replace(/\/$/, '')
  }
  throw new Error(`连不上本机 dev server（已尝试：${candidates.join('、')}）。请先 npm run dev，或用 HOME_URL / TRIP_TEST_URL 指定地址。`)
}
