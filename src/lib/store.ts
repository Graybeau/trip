import { useSyncExternalStore } from 'react'

export type Listener = () => void

export interface ExternalStore<T> {
  get: () => T
  set: (next: T | ((prev: T) => T)) => void
  subscribe: (listener: Listener) => () => void
  use: () => T
}

/**
 * 极简外部状态容器：基于 React 18+ useSyncExternalStore，
 * 让非组件模块（如时钟、咨询状态、多语言、路由菜单）与组件共享同步状态。
 */
export function createStore<T>(initial: T): ExternalStore<T> {
  let state = initial
  const listeners = new Set<Listener>()

  const get = () => state
  const subscribe = (listener: Listener) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  const set = (next: T | ((prev: T) => T)) => {
    const value = typeof next === 'function' ? (next as (prev: T) => T)(state) : next
    if (Object.is(value, state)) return
    state = value
    listeners.forEach(listener => listener())
  }
  const use = () => useSyncExternalStore(subscribe, get, get)

  return { get, set, subscribe, use }
}
