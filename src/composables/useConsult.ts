import { t } from '@/i18n'

/**
 * 咨询与价格格式化工具：
 * 只有配置了真实渠道（presentation.consultHref / TripSummary.consultHref）时才使用「预约」字样；
 * 没有渠道时一律是「咨询行程」，点击即复制咨询文案，不虚构任何联系方式。
 */
export function normalizeConsultHref(href?: string | null) {
  return href?.trim() || ''
}

export function consultEntryLabel(href?: string | null) {
  return normalizeConsultHref(href) ? t('consult.entryBook') : t('consult.entryAsk')
}

export interface ConsultSubject {
  title: string
  days: number
  nights: number
  start: string
  end: string
  price: number
  basis?: string
  promo?: { label: string; price: number }
}

export function buildConsultMessage(subject: ConsultSubject) {
  const basis = subject.basis ? t('consult.messageBasis', { basis: subject.basis }) : ''
  const price = subject.promo && subject.price > 0
    ? t('promo.messagePrice', { label: subject.promo.label, price: formatPrice(subject.promo.price), original: formatPrice(subject.price) })
    : subject.price > 0 ? t('consult.messagePrice', { price: formatPrice(subject.price) }) : t('price.pending')
  return t('consult.message', { title: subject.title, days: subject.days, nights: subject.nights, start: subject.start, end: subject.end, price, basis })
}

export type ConsultStatus = 'idle' | 'copied' | 'manual'

export async function copyConsultMessage(_slug: string, message: string) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
    await navigator.clipboard.writeText(message)
    return 'copied' as ConsultStatus
  } catch {
    return 'manual' as ConsultStatus
  }
}

/** 价格为 0 表示尚未定价，界面统一显示「待定」，不虚构报价。 */
export function formatPrice(price: number) {
  return price > 0 ? price.toLocaleString('zh-CN') : t('price.pending')
}
