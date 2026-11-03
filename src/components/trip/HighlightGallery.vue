<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { ItineraryImage } from '@/data/types'
import { prefersReducedMotion } from '@/composables/useScroll'
import { hasPublicCredit, creditText } from '@/data/credit'
import { t } from '@/i18n'

const props = defineProps<{ images: ItineraryImage[]; title: string; eyebrow?: string }>()

const dialog = ref<HTMLDialogElement | null>(null)
const thumbs = ref<HTMLElement | null>(null)
const active = ref(0)
/** P1-13：打开时淡入 + 0.96→1 缩放；关闭时反向，动画结束再真正 close() */
const shown = ref(false)
const current = computed(() => props.images[active.value] ?? props.images[0]!)
const CLOSE_MS = 200
let closeTimer = 0

function open(index = 0) {
  if (!props.images.length || !dialog.value) return
  window.clearTimeout(closeTimer)
  active.value = Math.min(Math.max(0, index), props.images.length - 1)
  if (!dialog.value.open) dialog.value.showModal()
  requestAnimationFrame(() => {
    shown.value = true
    void syncThumb('auto')
  })
}

function close() {
  const el = dialog.value
  if (!el?.open) return
  shown.value = false
  window.clearTimeout(closeTimer)
  if (prefersReducedMotion()) {
    el.close()
    return
  }
  closeTimer = window.setTimeout(() => el.close(), CLOSE_MS)
}

/** Esc：拦下原生瞬间关闭，走同一套淡出 */
function onCancel(event: Event) {
  event.preventDefault()
  close()
}

function step(delta: number) {
  const total = props.images.length
  if (total < 2) return
  active.value = (active.value + delta + total) % total
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1) }
  if (event.key === 'ArrowRight') { event.preventDefault(); step(1) }
}

function onBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) close()
}

/** 移动端左右滑动切图（水平位移明显大于垂直位移才算） */
let touchX = 0
let touchY = 0
let touching = false
function onTouchStart(event: TouchEvent) {
  if (event.touches.length !== 1) return
  touching = true
  touchX = event.touches[0]!.clientX
  touchY = event.touches[0]!.clientY
}
function onTouchEnd(event: TouchEvent) {
  if (!touching) return
  touching = false
  const touch = event.changedTouches[0]
  if (!touch) return
  const dx = touch.clientX - touchX
  const dy = touch.clientY - touchY
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) step(dx < 0 ? 1 : -1)
}

/** 缩略图条自动把当前张滚到中间 */
async function syncThumb(behavior: ScrollBehavior = 'smooth') {
  await nextTick()
  const strip = thumbs.value
  const item = strip?.children[active.value] as HTMLElement | undefined
  if (!strip || !item || strip.scrollWidth <= strip.clientWidth) return
  const left = item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2
  strip.scrollTo({ left: Math.max(0, left), behavior: prefersReducedMotion() ? 'auto' : behavior })
}
watch(active, () => { void syncThumb() })

defineExpose({ open })
</script>

<template>
  <dialog
    v-if="images.length"
    ref="dialog"
    class="highlight-gallery"
    :class="{ 'is-open': shown }"
    :aria-label="t('gallery.aria', { title })"
    @keydown="onKeydown"
    @click="onBackdrop"
    @cancel="onCancel"
    @close="shown = false"
  >
    <div class="gallery-panel">
      <header class="gallery-head">
        <div>
          <p class="gallery-eyebrow">{{ eyebrow ?? 'IMAGE MATERIAL' }}</p>
          <h2>{{ title }}</h2>
        </div>
        <p class="gallery-count">
          <strong>{{ String(active + 1).padStart(2, '0') }}</strong>
          <span>/ {{ String(images.length).padStart(2, '0') }}</span>
        </p>
        <button class="gallery-close" type="button" :aria-label="t('common.closeImage')" @click="close">×</button>
      </header>

      <div class="gallery-stage" @touchstart.passive="onTouchStart" @touchend="onTouchEnd">
        <button v-if="images.length > 1" class="gallery-nav gallery-nav--prev" type="button" :aria-label="t('gallery.previous')" @click="step(-1)">‹</button>
        <Transition name="gallery-fade">
          <img :key="current.src" class="gallery-image" :src="current.src" :alt="current.alt" :width="current.width" :height="current.height">
        </Transition>
        <button v-if="images.length > 1" class="gallery-nav gallery-nav--next" type="button" :aria-label="t('gallery.next')" @click="step(1)">›</button>
      </div>

      <div class="gallery-foot">
        <div ref="thumbs" class="gallery-thumbs">
          <button
            v-for="(image, index) in images"
            :key="image.src"
            type="button"
            :class="{ active: index === active }"
            :aria-label="t('gallery.thumb', { index: index + 1, alt: image.alt })"
            :aria-current="index === active"
            @click="active = index"
          >
            <img :src="image.src" alt="" width="96" height="72" loading="lazy">
          </button>
        </div>
        <p v-if="hasPublicCredit(current)" class="gallery-credit">{{ creditText(current.author) }}<template v-if="current.license"> · {{ creditText(current.license) }}</template></p>
      </div>
    </div>
  </dialog>
</template>
