import { t } from '@/i18n'

/** 图片署名判定：项目自有 / 用户提供 / 生成的素材不在页面展示「作者 · 许可」文案，只展示需署名的外部图片（Wikimedia、携程等）。 */
export interface CreditLike {
  author?: string
  license?: string
  /** 路线 JSON 用 source，首页 credit 用 sourceUrl */
  source?: string
  sourceUrl?: string
}

const PROJECT_LICENSES = new Set(['项目素材'])
const PROJECT_AUTHORS = new Set(['用户提供', '生成素材'])

/** 无外链来源，且许可为「项目素材」或作者为「用户提供 / 生成素材」→ 视为项目素材 */
export function isProjectAsset(credit: CreditLike | null | undefined): boolean {
  if (!credit) return true
  if ((credit.sourceUrl ?? credit.source ?? '').trim()) return false
  return PROJECT_LICENSES.has((credit.license ?? '').trim()) || PROJECT_AUTHORS.has((credit.author ?? '').trim())
}

/** 需要在页面上展示署名：非项目素材，且至少有作者或许可 */
export function hasPublicCredit(credit: CreditLike | null | undefined): boolean {
  return !!credit && !isProjectAsset(credit) && !!(credit.author?.trim() || credit.license?.trim())
}

/**
 * i18n 二期：署名元数据（author / license）在数据里保持简中原文（上面的判定依赖原文），
 * 只在展示时把已知的固定说法换成当前语言；人名、英文许可（CC BY-SA 等）原样展示。
 */
const CREDIT_LABEL_KEYS: Readonly<Record<string, string>> = {
  仅作住宿参考: 'credit.lodgingReference',
  已授权使用: 'credit.authorized',
  携程旅行网: 'credit.ctrip',
  钉钉: 'credit.dingtalk',
}

export function creditText(value: string | undefined): string {
  const text = value?.trim() ?? ''
  const key = CREDIT_LABEL_KEYS[text]
  return key ? t(key) : text
}
