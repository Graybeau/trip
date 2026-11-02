import { shallowRef } from 'vue'

/**
 * 跨区块跳到某一天：路线总览 / 海拔节点 / 天数导航都只发请求，
 * 由 DaySection 负责展开对应日卡并滚动（避免各处各自计算偏移）。
 */
export const dayJumpRequest = shallowRef<{ id: string; at: number } | null>(null)

export function requestDayJump(id: string) {
  dayJumpRequest.value = { id, at: Date.now() }
}
