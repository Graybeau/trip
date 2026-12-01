import { createStore } from '@/lib/store'

/**
 * 跨区块跳到某一天：路线总览 / 海拔节点 / 天数导航都只发请求，
 * 由 DaySection 负责展开对应日卡并滚动（避免各处各自计算偏移）。
 */
const dayJumpStore = createStore<{ id: string; at: number } | null>(null)

export function subscribeDayJump(cb: (id: string) => void): () => void {
  return dayJumpStore.subscribe(() => {
    const req = dayJumpStore.get()
    if (req) cb(req.id)
  })
}

export function requestDayJump(id: string) {
  dayJumpStore.set({ id, at: Date.now() })
}
