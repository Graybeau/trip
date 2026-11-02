<script setup lang="ts">
import { prefersReducedMotion } from '@/composables/useScroll'

/**
 * P1-9：高度 + 透明度展开 / 收起（约 250ms）。
 * 子元素用 v-show 控制显隐，SSR 与无 JS 时仍是 display:none；减少动态效果时直接切换。
 */
const DURATION = 250

function clear(el: Element) {
  const node = el as HTMLElement
  node.style.height = ''
  node.style.opacity = ''
  node.style.overflow = ''
  node.style.transition = ''
}

function onEnter(el: Element, done: () => void) {
  const node = el as HTMLElement
  if (prefersReducedMotion()) return done()
  const target = node.scrollHeight
  node.style.overflow = 'hidden'
  node.style.height = '0px'
  node.style.opacity = '0'
  void node.offsetHeight
  node.style.transition = `height ${DURATION}ms cubic-bezier(.4,0,.2,1), opacity ${DURATION}ms ease`
  node.style.height = `${target}px`
  node.style.opacity = '1'
  window.setTimeout(done, DURATION + 20)
}

function onLeave(el: Element, done: () => void) {
  const node = el as HTMLElement
  if (prefersReducedMotion()) return done()
  node.style.overflow = 'hidden'
  node.style.height = `${node.scrollHeight}px`
  node.style.opacity = '1'
  void node.offsetHeight
  node.style.transition = `height ${DURATION}ms cubic-bezier(.4,0,.2,1), opacity ${DURATION * 0.8}ms ease`
  node.style.height = '0px'
  node.style.opacity = '0'
  window.setTimeout(done, DURATION + 20)
}
</script>

<template>
  <Transition :css="false" @enter="onEnter" @after-enter="clear" @enter-cancelled="clear" @leave="onLeave" @after-leave="clear" @leave-cancelled="clear">
    <slot />
  </Transition>
</template>
