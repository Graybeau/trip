/**
 * 路线 / 余位 / 留资的接口调用。
 *
 * 读接口（路线、余位）失败一律返回 null，由调用方回退到打包 JSON；
 * 写接口（留资）失败抛出 ApiError，因为用户需要看到失败原因。
 */

import type { TripDetail } from '@/data/types'
import { ApiError, apiRequest } from './client'

export interface RouteDetailPayload {
  slug: string
  version: number
  detail: TripDetail
  /** 该语言的译文 overlay；zh-CN 为 null。合并仍由前端 mergeOverlay 完成 */
  overlay: unknown | null
  /** 团期 id -> 剩余名额；未配置余位的团期不出现 */
  seats: Record<string, number>
}

/**
 * ETag 缓存：切语言时用 If-None-Match 换 304，省掉整份路线 JSON 的传输。
 * 只存在内存里，刷新页面即失效——路线数据本身有版本号，不需要更久的缓存。
 */
const etagCache = new Map<string, { etag: string; payload: RouteDetailPayload }>()

export async function fetchRouteDetail(
  slug: string,
  locale: string,
  timeout = 3000,
): Promise<RouteDetailPayload | null> {
  const key = `${slug}::${locale}`
  const cached = etagCache.get(key)
  try {
    const result = await apiRequest<RouteDetailPayload>(
      `/api/routes/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`,
      { etag: cached?.etag, timeout },
    )
    if (result.status === 304 && cached) return cached.payload
    if (!result.data) return null
    if (result.etag) etagCache.set(key, { etag: result.etag, payload: result.data })
    return result.data
  } catch {
    return null
  }
}

/** 轮询余位用，体积比整份路线小一个数量级 */
export async function fetchRouteSeats(slug: string, timeout = 2500): Promise<Record<string, number> | null> {
  try {
    const result = await apiRequest<{ seats: Record<string, number> }>(
      `/api/routes/${encodeURIComponent(slug)}/seats`,
      { timeout },
    )
    return result.data?.seats ?? null
  } catch {
    return null
  }
}

export interface ConsultPayload {
  slug: string
  promoId?: string
  name: string
  phone?: string
  wechat?: string
  partySize?: number
  message?: string
  locale?: string
  source?: string
  pageUrl?: string
}

export interface ConsultResult {
  id: number
  createdAt: string
}

export async function submitConsult(payload: ConsultPayload, timeout = 8000): Promise<ConsultResult> {
  try {
    const result = await apiRequest<ConsultResult>('/api/consult', { method: 'POST', body: payload, timeout })
    if (!result.data) throw new ApiError(500, '提交失败，请稍后再试')
    return result.data
  } catch (error) {
    if (error instanceof ApiError) throw error
    // 超时 / 断网：AbortError 或 TypeError
    throw new ApiError(0, '网络异常，请稍后再试')
  }
}
