import { shallowReactive } from 'vue'

/** 每日行程里的「换一条线」菜单状态：左栏按钮（≥1100）与横向天数条按钮（≤1099）共用一个弹层 / 底部面板 */
export const variantMenu = shallowReactive({
  open: false,
  /** popover = 触发按钮下方的弹层（≥641）；sheet = 底部面板（≤640） */
  mode: 'popover' as 'popover' | 'sheet',
  trigger: null as HTMLElement | null,
  /** 是否用键盘（Enter / Space）打开：只有键盘打开才把焦点放到第一个可点项，鼠标 / 触摸打开时焦点放面板容器 */
  viaKeyboard: false,
})

export const VARIANT_MENU_ID = 'variant-menu'

export function openVariantMenu(trigger: HTMLElement, viaKeyboard = false) {
  variantMenu.trigger = trigger
  variantMenu.viaKeyboard = viaKeyboard
  variantMenu.mode = window.matchMedia('(max-width: 640px)').matches ? 'sheet' : 'popover'
  variantMenu.open = true
}

/** restoreFocus=false：点了某条线要换页时不把焦点抢回旧按钮（新页面会自己接管焦点） */
export function closeVariantMenu(restoreFocus = true) {
  const { trigger } = variantMenu
  variantMenu.open = false
  if (restoreFocus) trigger?.focus({ preventScroll: true })
}

/** event.detail === 0：键盘激活按钮（Enter / Space）产生的 click；鼠标 / 触摸点击 detail ≥ 1 */
export function toggleVariantMenu(trigger: HTMLElement, viaKeyboard = false) {
  if (variantMenu.open && variantMenu.trigger === trigger) closeVariantMenu()
  else openVariantMenu(trigger, viaKeyboard)
}
