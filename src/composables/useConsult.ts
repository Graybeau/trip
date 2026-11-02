import { computed, reactive } from 'vue'
import { scrollToId } from './useScroll'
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
  return normalizeConsultHref(href) ? '预约咨询' : '咨询行程'
}

/** 详情页转化入口（Hero 主按钮 / 页脚 / 底栏进入费用区后）；long 用于费用汇总卡 */
export function consultActionLabel(href?: string | null, long = false) {
  if (!normalizeConsultHref(href)) return '复制咨询信息'
  return long ? '立即咨询 / 预约名额' : '咨询 / 预约名额'
}

export const CONSULT_COPIED_TEXT = '已复制，粘贴发给旅行顾问即可确认日期与名额。'
export const CONSULT_MANUAL_TEXT = '请复制下面这段话发给你的旅行顾问：'

export interface ConsultSubject {
  title: string
  days: number
  nights: number
  start: string
  end: string
  price: number
  basis?: string
}

/** 咨询文案：无真实渠道时复制给用户，便于粘贴给顾问。 */
export function buildConsultMessage(subject: ConsultSubject) {
  const basis = subject.basis ? `，${subject.basis}` : ''
  const priceText = subject.price > 0 ? `${formatPrice(subject.price)} 元 / 人` : '价格待定'
  return `你好，我想咨询「${subject.title}」${subject.days} 天 ${subject.nights} 晚（${subject.start} → ${subject.end}，${priceText}${basis}），请告知可出发的日期与剩余名额。`
}

export type ConsultStatus = 'idle' | 'copied' | 'manual'

/** 跨组件 / 跨页面共享的复制状态：首页或 Hero 点击时复制，费用区汇总卡展示结果。 */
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
  const message = computed(() => buildConsultMessage({
    title: trip.value.title,
    days: trip.value.days,
    nights: trip.value.nights,
    start: trip.value.start,
    end: trip.value.end,
    price: trip.value.price,
    basis: presentation.value.costBasis,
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
  return price > 0 ? price.toLocaleString('zh-CN') : '价格待定'
}
