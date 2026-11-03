<script setup lang="ts">
import { computed, ref } from 'vue'
import { currentPageUrl, isLocalHost, usePoster } from '@/composables/usePoster'
import { prefersReducedMotion } from '@/composables/useScroll'
import { useTripData } from '@/composables/useTripData'
import { t } from '@/i18n'

const { trip } = useTripData()
const { status, imageUrl, error, generate } = usePoster()

const dialog = ref<HTMLDialogElement | null>(null)
const shown = ref(false)
const pageUrl = ref('')
const localOnly = ref(false)
const fileName = computed(() => `${trip.value.slug}-poster.jpg`)
const CLOSE_MS = 200
let closeTimer = 0

function open() {
  const el = dialog.value
  if (!el) return
  window.clearTimeout(closeTimer)
  pageUrl.value = currentPageUrl()
  localOnly.value = isLocalHost()
  if (!el.open) el.showModal()
  requestAnimationFrame(() => { shown.value = true })
  void generate({ trip: trip.value, url: pageUrl.value })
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

function retry() {
  void generate({ trip: trip.value, url: pageUrl.value })
}

defineExpose({ open })
</script>

<template>
  <dialog
    ref="dialog"
    class="poster-dialog"
    :class="{ 'is-open': shown }"
    aria-labelledby="poster-dialog-title"
    @click="onBackdrop"
    @cancel="onCancel"
    @close="shown = false"
  >
    <div class="poster-panel">
      <header class="poster-head">
        <div>
          <p class="poster-eyebrow">SHARE POSTER</p>
          <h2 id="poster-dialog-title">{{ t('poster.title') }}</h2>
        </div>
        <button class="poster-close" type="button" :aria-label="t('poster.close')" @click="close">×</button>
      </header>

      <div class="poster-stage" :aria-busy="status === 'loading'">
        <img v-if="status === 'ready' && imageUrl" class="poster-image" :src="imageUrl" :alt="t('poster.alt', { title: trip.title })">
        <p v-else-if="status === 'error'" class="poster-state" role="alert">
          {{ t('poster.failed', { error }) }}
          <button class="poster-retry" type="button" @click="retry">{{ t('common.retry') }}</button>
        </p>
        <p v-else class="poster-state" role="status">{{ t('poster.loading') }}</p>
      </div>

      <p v-if="localOnly" class="poster-warn" role="note">
        {{ t('poster.localWarn', { url: pageUrl }) }}
      </p>

      <div class="poster-actions">
        <p class="poster-tip">{{ t('common.longPressTip') }}</p>
        <a
          class="poster-save"
          :class="{ 'is-disabled': status !== 'ready' }"
          :href="status === 'ready' ? imageUrl : undefined"
          :download="fileName"
          :aria-disabled="status !== 'ready'"
        >{{ t('common.saveImage') }}</a>
      </div>
    </div>
  </dialog>
</template>
