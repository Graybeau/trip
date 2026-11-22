<script setup lang="ts">
/**
 * 每日行程里的换线菜单：≥641 是触发按钮下方的弹层，≤640 是底部面板。
 * 内容是「展开区 + 链接列表」（不用 ARIA menu 角色）；当前线打勾不可点，其它线是 RouterLink，
 * 目标是短码路径 + #days——换线后停在每日行程开头，地址栏不暴露路线 slug。
 * 渲染位置挂到 .trip-page 下（Teleport），避开吸顶天数条自带的层叠上下文，才能盖住吸顶导航 / 底栏。
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { tripHref } from '@/composables/shareUrl'
import { markVariantSwitch, useRouteVariants } from '@/composables/useRouteVariants'
import { useTripData } from '@/composables/useTripData'
import { closeVariantMenu, VARIANT_MENU_ID, variantMenu } from '@/composables/useVariantMenu'
import { t } from '@/i18n'

const { trip } = useTripData()
const { siblings, enabled } = useRouteVariants()
const host = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)

onMounted(() => { host.value = document.querySelector<HTMLElement>('.trip-page') })

const POPOVER_W = 300
const GAP = 8

function place() {
  const el = panel.value
  const trigger = variantMenu.trigger
  if (!el || !trigger || variantMenu.mode !== 'popover') return
  const rect = trigger.getBoundingClientRect()
  const left = Math.min(Math.max(GAP, rect.left), window.innerWidth - POPOVER_W - GAP)
  const below = rect.bottom + GAP
  const fitsBelow = below + el.offsetHeight <= window.innerHeight - GAP
  const top = fitsBelow ? below : Math.max(GAP, rect.top - GAP - el.offsetHeight)
  el.style.left = `${left}px`
  el.style.top = `${top}px`
}

let frame = 0
function schedulePlace() {
  if (frame) return
  frame = requestAnimationFrame(() => { frame = 0; place() })
}

function clickables() {
  return Array.from(panel.value?.querySelectorAll<HTMLElement>('a.variant-menu__item') ?? [])
}

function onKeydown(event: KeyboardEvent) {
  if (!variantMenu.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    closeVariantMenu()
    return
  }
  const items = clickables()
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (!items.length || !panel.value?.contains(document.activeElement)) return
    event.preventDefault()
    const index = items.indexOf(document.activeElement as HTMLElement)
    // 焦点在面板容器上（鼠标 / 触摸打开）时：↓ 到第一项，↑ 到最后一项
    const next = index < 0
      ? (event.key === 'ArrowDown' ? 0 : items.length - 1)
      : event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length
    items[next]?.focus({ preventScroll: true })
    return
  }
  // 底部面板是模态：焦点只在面板内循环
  if (event.key === 'Tab' && variantMenu.mode === 'sheet' && panel.value) {
    const focusables = Array.from(panel.value.querySelectorAll<HTMLElement>('a[href],button:not([disabled])'))
    if (!focusables.length) return
    const first = focusables[0]!
    const last = focusables[focusables.length - 1]!
    const active = document.activeElement
    if (!panel.value.contains(active)) { event.preventDefault(); first.focus({ preventScroll: true }) }
    // 焦点在面板容器自身（鼠标 / 触摸打开）：Tab 进第一项，Shift+Tab 绕到最后一项，不能漏出面板
    else if (active === panel.value) { event.preventDefault(); (event.shiftKey ? last : first).focus({ preventScroll: true }) }
    else if (event.shiftKey && active === first) { event.preventDefault(); last.focus({ preventScroll: true }) }
    else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus({ preventScroll: true }) }
  }
}

/** 点外面关闭。用 click 而不是 pointerdown：mousedown 的默认行为会把焦点移走，要等它之后再把焦点还给按钮 */
async function onOutsideClick(event: MouseEvent) {
  if (!variantMenu.open || variantMenu.mode !== 'popover') return
  const node = event.target as Node
  if (panel.value?.contains(node) || variantMenu.trigger?.contains(node)) return
  closeVariantMenu(false)
  await nextTick() // 面板（及其中的焦点）要等这一帧才真正移除
  // 点到了别的可交互控件（链接 / 按钮 / 输入框）就尊重它的焦点；点在空白或正文（焦点落到 body / main）才回到按钮
  const active = document.activeElement
  const interactive = !!active && active.matches('a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')
  if (!interactive) variantMenu.trigger?.focus({ preventScroll: true })
}

function onResize() {
  // 跨断点（弹层 ↔ 底部面板）直接收起，避免形态错乱
  const isSheet = window.matchMedia('(max-width: 640px)').matches
  if (variantMenu.open && (isSheet ? 'sheet' : 'popover') !== variantMenu.mode) closeVariantMenu(false)
  else schedulePlace()
}

/** 底部面板打开时锁住页面滚动：只改 overflow，滚动位置不动，关闭后自然原位 */
let lockedOverflow: { html: string; body: string } | null = null
function lockScroll() {
  if (lockedOverflow) return
  lockedOverflow = { html: document.documentElement.style.overflow, body: document.body.style.overflow }
  document.documentElement.style.overflow = 'hidden'
  document.body.style.overflow = 'hidden'
}
function unlockScroll() {
  if (!lockedOverflow) return
  document.documentElement.style.overflow = lockedOverflow.html
  document.body.style.overflow = lockedOverflow.body
  lockedOverflow = null
}

watch(() => variantMenu.open, async open => {
  if (open) {
    document.addEventListener('keydown', onKeydown)
    document.addEventListener('click', onOutsideClick, true)
    window.addEventListener('scroll', schedulePlace, { passive: true })
    window.addEventListener('resize', onResize)
    if (variantMenu.mode === 'sheet') lockScroll()
    await nextTick()
    place()
    // 键盘打开：焦点进第一个可点项（有 :focus-visible 轮廓）；鼠标 / 触摸打开：焦点放面板容器，不显示轮廓
    if (variantMenu.viaKeyboard) clickables()[0]?.focus({ preventScroll: true })
    else panel.value?.focus({ preventScroll: true })
  } else {
    document.removeEventListener('keydown', onKeydown)
    document.removeEventListener('click', onOutsideClick, true)
    window.removeEventListener('scroll', schedulePlace)
    window.removeEventListener('resize', onResize)
    unlockScroll()
  }
})

onBeforeUnmount(() => {
  // 换线后页面整体重建：确保状态、监听与滚动锁都被清掉
  if (variantMenu.open) variantMenu.open = false
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('click', onOutsideClick, true)
  window.removeEventListener('scroll', schedulePlace)
  window.removeEventListener('resize', onResize)
  unlockScroll()
  if (frame) cancelAnimationFrame(frame)
})

function pick(slug: string) {
  markVariantSwitch(slug, 'days')
  closeVariantMenu(false)
}
</script>

<template>
  <Teleport v-if="enabled && host && variantMenu.open" :to="host">
    <div v-if="variantMenu.mode === 'sheet'" class="variant-backdrop" @click="closeVariantMenu()"></div>
    <div
      :id="VARIANT_MENU_ID"
      ref="panel"
      class="variant-menu"
      tabindex="-1"
      :class="{ 'is-sheet': variantMenu.mode === 'sheet' }"
      :role="variantMenu.mode === 'sheet' ? 'dialog' : 'group'"
      :aria-modal="variantMenu.mode === 'sheet' ? 'true' : undefined"
      :aria-label="t('trip.routeVariantChoose')"
    >
      <div v-if="variantMenu.mode === 'sheet'" class="variant-menu__head">
        <h3>{{ t('trip.routeVariantChoose') }}</h3>
        <button class="variant-menu__close" type="button" :aria-label="t('trip.routeVariantClose')" @click="closeVariantMenu()">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
        </button>
      </div>
      <ul class="variant-menu__list">
        <li v-for="item in siblings" :key="item.slug">
          <component
            :is="item.slug === trip.slug ? 'span' : RouterLink"
            class="variant-menu__item"
            :class="{ 'is-current': item.slug === trip.slug }"
            v-bind="item.slug === trip.slug
              ? { 'aria-current': 'page' }
              : { to: tripHref(item.slug, '#days'), title: item.title, replace: true, onClick: () => pick(item.slug) }"
          >
            <span class="variant-menu__mark" aria-hidden="true">{{ item.slug === trip.slug ? '✓' : '' }}</span>
            <span class="variant-menu__title"><b>{{ item.variant?.label }} · {{ item.variant?.note }}</b></span>
            <span class="variant-menu__days">{{ t('trip.routeVariantDays', { n: item.days }) }}</span>
            <span v-if="item.variant?.summary" class="variant-menu__desc">{{ item.variant.summary }}</span>
          </component>
        </li>
      </ul>
    </div>
  </Teleport>
</template>
