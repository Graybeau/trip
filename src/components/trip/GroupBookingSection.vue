<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { prefersReducedMotion } from '@/composables/useScroll'
import { t } from '@/i18n'

/** 包团说明弹层：原生 dialog，打开时焦点落到关闭按钮，关闭后焦点归还触发按钮。 */
const dialog = ref<HTMLDialogElement | null>(null)
const closeButton = ref<HTMLButtonElement | null>(null)
const trigger = ref<HTMLElement | null>(null)
const shown = ref(false)
const CLOSE_MS = 200
let closeTimer = 0

async function open(from?: HTMLElement) {
  const el = dialog.value
  if (!el || el.open) return
  trigger.value = from ?? null
  window.clearTimeout(closeTimer)
  shown.value = false
  el.showModal()
  await nextTick()
  closeButton.value?.focus()
  requestAnimationFrame(() => { shown.value = true })
}

function close() {
  const el = dialog.value
  if (!el?.open) return
  shown.value = false
  window.clearTimeout(closeTimer)
  if (prefersReducedMotion()) { el.close(); return }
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
  trigger.value?.focus()
  trigger.value = null
}

defineExpose({ open })
</script>

<template>
  <dialog
    id="group-dialog"
    ref="dialog"
    class="group-dialog"
    :class="{ 'is-open': shown }"
    aria-labelledby="group-dialog-title"
    aria-describedby="group-dialog-subtitle"
    @click="onBackdrop"
    @cancel="onCancel"
    @close="onClosed"
  >
    <div class="group-dialog-content">
      <button ref="closeButton" class="dialog-close group-dialog__close" type="button" :aria-label="t('group.close')" @click="close">×</button>
      <h2 id="group-dialog-title" class="group-dialog__title">{{ t('group.title') }}</h2>
      <p id="group-dialog-subtitle" class="group-dialog__subtitle">{{ t('group.subtitle') }}</p>

      <div class="group-dialog__body">
        <p class="group-dialog__intro">{{ t('group.intro') }}</p>
        <dl class="group-rules">
          <div class="group-rule">
            <dt>{{ t('group.ageLabel') }}</dt>
            <dd>{{ t('group.ageText') }}</dd>
          </div>
          <div class="group-rule">
            <dt>{{ t('group.sizeLabel') }}</dt>
            <dd>{{ t('group.sizeLarge') }}<br>{{ t('group.sizeSmall') }}</dd>
          </div>
          <div class="group-rule">
            <dt>{{ t('group.timeLabel') }}</dt>
            <dd>{{ t('group.timeText') }}</dd>
          </div>
        </dl>
      </div>
    </div>
  </dialog>
</template>
