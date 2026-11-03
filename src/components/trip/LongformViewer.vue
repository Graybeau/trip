<script setup lang="ts">
import { nextTick, ref } from 'vue'
import type { Longform } from '@/data/longform'
import { prefersReducedMotion } from '@/composables/useScroll'
import { t } from '@/i18n'

const props = defineProps<{ longform: Longform }>()

const dialog = ref<HTMLDialogElement | null>(null)
const stage = ref<HTMLElement | null>(null)
/** 首次打开才挂 2x 大图，避免页面加载时就拉 1440 宽资源 */
const mounted = ref(false)
const shown = ref(false)
const zoomed = ref(false)
const CLOSE_MS = 200
let closeTimer = 0
let returnFocus: HTMLElement | null = null

function open() {
  const el = dialog.value
  if (!el) return
  window.clearTimeout(closeTimer)
  returnFocus = document.activeElement as HTMLElement | null
  mounted.value = true
  zoomed.value = false
  if (!el.open) el.showModal()
  requestAnimationFrame(() => {
    shown.value = true
    stage.value?.scrollTo({ top: 0, left: 0 })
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

function onCancel(event: Event) {
  event.preventDefault()
  close()
}

function onBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) close()
}

function onClosed() {
  shown.value = false
  returnFocus?.focus?.()
  returnFocus = null
}

/** 放大时保持当前阅读位置的相对比例，不跳回顶部 */
async function toggleZoom() {
  const el = stage.value
  const ratio = el && el.scrollHeight > el.clientHeight ? el.scrollTop / (el.scrollHeight - el.clientHeight) : 0
  zoomed.value = !zoomed.value
  await nextTick()
  if (!el) return
  el.scrollTop = ratio * (el.scrollHeight - el.clientHeight)
  el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
}

defineExpose({ open })
</script>

<template>
  <dialog
    ref="dialog"
    class="highlight-gallery longform-viewer"
    :class="{ 'is-open': shown, 'is-zoomed': zoomed }"
    :aria-label="t('story.viewerAria', { title: props.longform.title })"
    @click="onBackdrop"
    @cancel="onCancel"
    @close="onClosed"
  >
    <div class="gallery-panel">
      <header class="gallery-head">
        <div>
          <p class="gallery-eyebrow">ROUTE JOURNAL</p>
          <h2>{{ t('story.viewerTitle', { title: props.longform.title }) }}</h2>
        </div>
        <button
          class="longform-zoom"
          type="button"
          :aria-pressed="zoomed"
          @click="toggleZoom"
        >{{ zoomed ? t('story.fitWidth') : t('story.zoomIn') }}</button>
        <button class="gallery-close" type="button" :aria-label="t('common.closeImage')" @click="close">×</button>
      </header>
      <div
        ref="stage"
        class="longform-stage"
        tabindex="0"
        :aria-label="t('story.scrollAria')"
      >
        <picture v-if="mounted">
          <source :srcset="props.longform.webp2x" type="image/webp" />
          <img
            :src="props.longform.jpg2x"
            :alt="props.longform.alt"
            :width="props.longform.width * 2"
            :height="props.longform.height * 2"
            decoding="async"
            @click="toggleZoom"
          />
        </picture>
      </div>
    </div>
  </dialog>
</template>
