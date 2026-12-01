import { createStore } from '@/lib/store'
import zhCN from '@/locales/zh-CN.json'

/**
 * i18n 一期：UI 文案（导航、按钮、弹层、标签等）走这里的 messages；
 * 二期：路线 JSON / 首页 / 风景 / 长图内容走 overlay（src/i18n/content.ts，overlay 文件见 data/routes/*.{en,zh-TW}.json、data/i18n/）。
 * 非默认语言包（en / zh-TW）与对应 overlay 按需懒加载，不拖慢默认简中首屏加载。
 */
export const SUPPORTED_LOCALES = ['zh-CN', 'zh-TW', 'en'] as const
export type AppLocale = (typeof SUPPORTED_LOCALES)[number]
export const DEFAULT_LOCALE: AppLocale = 'zh-CN'
export const LOCALE_STORAGE_KEY = 'trip.locale'

type MessageTree = { [key: string]: string | MessageTree }

const MESSAGES: Partial<Record<AppLocale, MessageTree>> = {
  'zh-CN': zhCN as MessageTree,
}

const UI_LOADERS: Partial<Record<AppLocale, () => Promise<{ default: MessageTree }>>> = {
  'zh-TW': () => import('@/locales/zh-TW.json') as Promise<{ default: MessageTree }>,
  en: () => import('@/locales/en.json') as Promise<{ default: MessageTree }>,
}

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

/** 只读用户显式选择过的语言；不按 navigator.language 自动切换，默认简体中文。 */
function readStoredLocale(): AppLocale {
  try {
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(LOCALE_STORAGE_KEY) : null
    return isAppLocale(stored) ? stored : DEFAULT_LOCALE
  } catch {
    return DEFAULT_LOCALE
  }
}

const initialLocale = readStoredLocale()
const localeStore = createStore<AppLocale>(initialLocale)
const preSubscribers = new Set<(locale: AppLocale) => void>()
const resourcePreloaders = new Set<(locale: AppLocale) => Promise<void>>()
let switchSeq = 0

export function registerLocalePreloader(loader: (locale: AppLocale) => Promise<void>) {
  resourcePreloaders.add(loader)
}

export async function ensureLocaleReady(locale: AppLocale): Promise<void> {
  if (locale === DEFAULT_LOCALE) return
  const tasks: Promise<void>[] = []
  if (!MESSAGES[locale]) {
    const loader = UI_LOADERS[locale]
    if (loader) {
      tasks.push(loader().then(mod => { MESSAGES[locale] = mod.default }))
    }
  }
  resourcePreloaders.forEach(preload => tasks.push(preload(locale)))
  await Promise.all(tasks)
}

function lookup(tree: MessageTree | undefined, key: string): string | undefined {
  if (!tree) return undefined
  let cursor: string | MessageTree | undefined = tree
  for (const part of key.split('.')) {
    if (!cursor || typeof cursor !== 'object') return undefined
    cursor = cursor[part]
  }
  return typeof cursor === 'string' ? cursor : undefined
}

export function t(key: string, params?: Record<string, string | number | undefined>): string {
  const locale = localeStore.get()
  const template = lookup(MESSAGES[locale], key) ?? lookup(MESSAGES[DEFAULT_LOCALE], key) ?? key
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = params[name]
    return value === undefined ? '' : String(value)
  })
}

/** 保持 `.value` 接口兼容既有非组件模块与校验脚本 */
export const currentLocale = {
  get value(): AppLocale {
    return localeStore.get()
  },
}

/** React 组件订阅语言变更 */
export function useLocale(): AppLocale {
  return localeStore.use()
}

/** 同步钩子：在触发 React 重渲染前更新数据层本地化内容 / 路由重载等 */
export function onLocaleChange(listener: (locale: AppLocale) => void, immediate = false): () => void {
  preSubscribers.add(listener)
  if (immediate) listener(localeStore.get())
  return () => {
    preSubscribers.delete(listener)
  }
}

function syncDocumentLang(locale: AppLocale) {
  if (typeof document !== 'undefined') document.documentElement.lang = locale
}

export async function setLocale(locale: AppLocale): Promise<void> {
  const seq = ++switchSeq
  await ensureLocaleReady(locale)
  if (seq !== switchSeq) return
  syncDocumentLang(locale)
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    /* 隐私模式等写入失败时只影响记忆，不影响本次切换 */
  }
  preSubscribers.forEach(listener => listener(locale))
  localeStore.set(locale)
}

/** 首屏挂载前调用：仅当用户曾记住非默认语言时才加载对应语言包 */
export async function initLocale(): Promise<void> {
  const locale = localeStore.get()
  if (locale !== DEFAULT_LOCALE) {
    await ensureLocaleReady(locale)
    preSubscribers.forEach(listener => listener(locale))
  }
  syncDocumentLang(locale)
}

syncDocumentLang(initialLocale)
