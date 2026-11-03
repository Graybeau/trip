import { computed, reactive } from 'vue'
import { t } from '@/i18n'
import { scrollToId } from './useScroll'
import { usePromotion } from './usePromotion'
import { useTripData } from './useTripData'

/** 费用区咨询按钮的锚点；Hero 主按钮、吸顶栏、底栏与页脚的咨询入口都会落到这里。 */
export const CONSULT_ID = 'consult'

/**
 * P0-1 咨询闭环：只有配置了真实渠道（presentation.consultHref / TripSummary.consultHref）时才使用「预约」字样；
 * 没有渠道时一律是「咨询行程 / 复制咨询信息」，点击即复制咨询文案，不虚构任何联系方式。
 */
export function normalizeConsultHref(href?: string | null) {
  return href?.trim() || ''
}

/** 首页入口（HomeHeader / Hero 次按钮 / 路线卡） */
export function consultEntryLabel(href?: string | null) {
  return normalizeConsultHref(href) ? t('consult.entryBook') : t('consult.entryAsk')
}

/** 详情页转化入口（Hero 主按钮 / 页脚 / 底栏进入费用区后）；long 用于费用汇总卡 */
export function consultActionLabel(href?: string | null, long = false) {
  if (!normalizeConsultHref(href)) return t('consult.actionCopy')
  return long ? t('consult.actionBookLong') : t('consult.actionBook')
}

/** 复制结果提示（随语言切换），由费用区汇总卡展示 */
export function consultCopiedText() {
  return t('consult.copied')
}
export function consultManualText() {
  return t('consult.manual')
}

export interface ConsultSubject {
  title: string
  days: number
  nights: number
  start: string
  end: string
  price: number
  basis?: string
  /** 有效期内的活动：咨询文案写明活动价与原价 */
  promo?: { label: string; price: number }
}

/** 咨询文案：无真实渠道时复制给用户，便于粘贴给顾问。 */
export function buildConsultMessage(subject: ConsultSubject) {
  // 路线标题 / 起止 / 成行方式来自路线数据（一期不翻译），句式随界面语言
  const basis = subject.basis ? t('consult.messageBasis', { basis: subject.basis }) : ''
  const price = subject.promo && subject.price > 0
    ? t('promo.messagePrice', { label: subject.promo.label, price: formatPrice(subject.promo.price), original: formatPrice(subject.price) })
    : subject.price > 0 ? t('consult.messagePrice', { price: formatPrice(subject.price) }) : t('price.pending')
  return t('consult.message', { title: subject.title, days: subject.days, nights: subject.nights, start: subject.start, end: subject.end, price, basis })
}

export type ConsultStatus = 'idle' | 'copied' | 'manual'

/** 跨组件 / 跨页面共享的复制状态：首页入口或详情页吸顶栏 / 底栏点击时复制，费用区汇总卡展示结果。 */
const consultState = reactive({ slug: '', status: 'idle' as ConsultStatus, message: '', seq: 0 })

/**
 * 在点击手势内立即写剪贴板（iOS Safari 需要用户手势），结果写入共享状态；
 * 失败时状态为 manual，费用区显示可手动复制的文案。
 */
export async function copyConsultMessage(slug: string, message: string) {
  const seq = ++consultState.seq
  consultState.slug = slug
  consultState.message = message
  consultState.status = 'idle'
  let next: ConsultStatus
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
    await navigator.clipboard.writeText(message)
    next = 'copied'
  } catch {
    next = 'manual'
  }
  if (seq === consultState.seq) consultState.status = next
  return next
}

/** 滚到费用区并把焦点交给咨询按钮 */
export function scrollToConsult() {
  history.replaceState(history.state, '', '#cost')
  scrollToId('cost')
  document.getElementById(CONSULT_ID)?.focus({ preventScroll: true })
}

/** 详情页咨询逻辑：渠道、文案、状态与统一入口 */
export function useTripConsult() {
  const { trip, presentation } = useTripData()
  const href = computed(() => normalizeConsultHref(presentation.value.consultHref))
  const { active: activePromo, basis: promoBasis } = usePromotion()
  const message = computed(() => buildConsultMessage({
    title: trip.value.title,
    days: trip.value.days,
    nights: trip.value.nights,
    start: trip.value.start,
    end: trip.value.end,
    price: trip.value.price,
    basis: promoBasis.value,
    promo: activePromo.value ? { label: activePromo.value.label, price: activePromo.value.price } : undefined,
  }))
  const status = computed<ConsultStatus>(() => (!href.value && consultState.slug === trip.value.slug ? consultState.status : 'idle'))
  const shownMessage = computed(() => (consultState.slug === trip.value.slug && consultState.message) || message.value)

  /** 费用区按钮：只复制 */
  function copy() {
    return copyConsultMessage(trip.value.slug, message.value)
  }

  /**
   * Hero / 吸顶栏 / 底栏 / 页脚：有渠道时由 <a target="_blank"> 直接打开外链；
   * 无渠道时在本次点击里复制一次，并滚到费用区展示复制结果（失败则展示手动复制文案）。
   */
  function goConsult(event?: Event) {
    if (href.value) return
    event?.preventDefault()
    void copy()
    scrollToConsult()
  }

  return { href, message, shownMessage, status, copy, goConsult }
}

/** 价格为 0 表示尚未定价，界面统一显示「待定」，不虚构报价。 */
export function formatPrice(price: number) {
  // P1-1：price === 0 的价格位统一为「价格待定」，副文案「咨询获取报价」由各组件放在单位位
  return price > 0 ? price.toLocaleString('zh-CN') : t('price.pending')
}
