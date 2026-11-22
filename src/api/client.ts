/**
 * 后端接口的最小封装。
 *
 * 设计原则：**所有请求都可能失败**。后端挂了、网络断了、超时了，
 * 页面必须还能用打包在产物里的 JSON 正常渲染，所以这里只抛 ApiError，
 * 由调用方决定回退策略，绝不在这一层做兜底。
 */

/** 空字符串 = 同源。开发走 vite proxy，生产走 nginx 反代 /api。 */
const BASE = (import.meta.env.VITE_API_BASE ?? '').trim().replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export interface ApiResult<T> {
  /** 304 时 data 为 undefined */
  status: number
  data?: T
  etag?: string
}

interface RequestOptions {
  /** 毫秒，默认 3 秒。首屏路线数据不该让用户等更久。 */
  timeout?: number
  etag?: string
  body?: unknown
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const { timeout = 3000, etag, body, method = 'GET' } = options
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (etag) headers['If-None-Match'] = etag

  try {
    const response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      // 同源请求带上 cookie 也没用（本服务不用 cookie），显式关掉减少预检
      credentials: 'omit',
    })

    if (response.status === 304) {
      return { status: 304, etag: response.headers.get('etag') ?? etag }
    }
    if (!response.ok) {
      let message = `HTTP ${response.status}`
      try {
        const payload = (await response.json()) as { detail?: unknown }
        if (typeof payload?.detail === 'string') message = payload.detail
        else if (Array.isArray(payload?.detail)) message = '提交内容有误'
      } catch {
        // 非 JSON 错误体（nginx 502 页面等），保留状态码文案
      }
      throw new ApiError(response.status, message)
    }
    return { status: response.status, data: (await response.json()) as T, etag: response.headers.get('etag') ?? undefined }
  } finally {
    clearTimeout(timer)
  }
}
