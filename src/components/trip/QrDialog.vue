<script setup lang="ts">
import { computed, ref } from 'vue'
import { drawTripQr, isLocalHost, tripShareUrl, usePoster } from '@/composables/usePoster'
import { prefersReducedMotion } from '@/composables/useScroll'
import { useTripData } from '@/composables/useTripData'
import { t } from '@/i18n'
import ShareLink from '@/components/trip/ShareLink.vue'

/** 轻量二维码弹层：只出当前详情页二维码图（不含封面 / 价格），复用海报的绘制与缓存逻辑 */
const { trip } = useTripData()
const { status, imageUrl, error, generate } = usePoster(drawTripQr)

const dialog = ref<HTMLDialogElement | null>(null)
const shareLink = ref<InstanceType<typeof ShareLink> | null>(null)
const shown = ref(false)
const localOnly = ref(false)
/** 二维码指向的地址由当前路线 slug 显式生成：A/B 线各定位到自己的详情页 */
const pageUrl = computed(() => tripShareUrl(trip.value.slug))
const fileName = computed(() => `${trip.value.slug}-qrcode.png`)
const CLOSE_MS = 200
let closeTimer = 0

function open() {
  const el = dialog.value
  if (!el) return
  window.clearTimeout(closeTimer)
  localOnly.value = isLocalHost()
  shareLink.value?.reset()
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
    class="poster-dialog qr-dialog"
    :class="{ 'is-open': shown }"
    aria-labelledby="qr-dialog-title"
    @click="onBackdrop"
    @cancel="onCancel"
    @close="shown = false"
  >
    <div class="poster-panel">
      <header class="poster-head">
        <div>
          <h2 id="qr-dialog-title">{{ t('qr.title') }}</h2>
        </div>
        <button class="poster-close" type="button" :aria-label="t('qr.close')" @click="close">×</button>
      </header>

      <div class="poster-stage qr-stage" :aria-busy="status === 'loading'">
        <img v-if="status === 'ready' && imageUrl" class="poster-image qr-image" :src="imageUrl" :alt="t('qr.alt', { title: trip.title })">
        <p v-else-if="status === 'error'" class="poster-state" role="alert">
          {{ t('qr.failed', { error }) }}
          <button class="poster-retry" type="button" @click="retry">{{ t('common.retry') }}</button>
        </p>
        <p v-else class="poster-state" role="status">{{ t('qr.loading') }}</p>
      </div>

      <p v-if="localOnly" class="poster-warn" role="note">
        {{ t('qr.localWarn') }}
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
      <ShareLink ref="shareLink" :url="pageUrl" />
    </div>
  </dialog>
</template>
