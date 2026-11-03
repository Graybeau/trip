import { computed } from 'vue'
import { createI18n } from 'vue-i18n'

import zhCN from '@/locales/zh-CN.json'
import zhTW from '@/locales/zh-TW.json'
import en from '@/locales/en.json'

/**
 * i18n 一期：UI 文案（导航、按钮、弹层、标签等）走这里的 messages；
 * 二期：路线 JSON / 首页 / 风景 / 长图内容走 overlay（src/i18n/content.ts，overlay 文件见 data/routes/*.{en,zh-TW}.json、data/i18n/）。
 * 组件直接 import { t } 使用全局 composer，而不是 useI18n()：
 * scripts/verify-trip-data.mjs 在 SSR 里单独渲染 TripView / DayTimeline，不安装插件也要能取到文案。
 */
export const SUPPORTED_LOCALES = ['zh-CN', 'zh-TW', 'en'] as const
export type AppLocale = typeof SUPPORTED_LOCALES[number]
export const DEFAULT_LOCALE: AppLocale = 'zh-CN'
export const LOCALE_STORAGE_KEY = 'trip.locale'

type MessageSchema = typeof zhCN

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

export const i18n = createI18n<[MessageSchema], AppLocale, false>({
  legacy: false,
  locale: readStoredLocale(),
  fallbackLocale: { 'zh-TW': ['zh-CN'], en: ['zh-CN'], default: ['zh-CN'] },
  messages: { 'zh-CN': zhCN, 'zh-TW': zhTW, en },
  missingWarn: false,
  fallbackWarn: false,
})

export const t = i18n.global.t

/** 当前语言（响应式），用于 watch 重算 title / meta、海报缓存键等 */
export const currentLocale = computed<AppLocale>(() => i18n.global.locale.value)

function syncDocumentLang(locale: AppLocale) {
  if (typeof document !== 'undefined') document.documentElement.lang = locale
}

export function setLocale(locale: AppLocale) {
  i18n.global.locale.value = locale
  syncDocumentLang(locale)
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    /* 隐私模式等写入失败时只影响记忆，不影响本次切换 */
  }
}

syncDocumentLang(currentLocale.value)
