<script setup lang="ts">
/**
 * 复制当前路线的分享链接：二维码 / 海报弹层共用。
 * url 由调用方用 tripShareUrl(trip.slug) 生成，保证 A/B 线各指向自己的详情页。
 */
import { t } from '@/i18n'
import { useShareLink } from '@/composables/useShareLink'

const props = defineProps<{ url: string }>()
const { status, fallbackUrl, copy, reset } = useShareLink()

async function onClick() {
  await copy(props.url)
}

defineExpose({ reset })
</script>

<template>
  <div class="share-link">
    <button class="share-link__btn" type="button" @click="onClick">{{ t('trip.copyShare') }}</button>
    <p v-if="status === 'copied'" class="share-link__status" role="status" aria-live="polite">{{ t('trip.shareCopied') }}</p>
    <template v-else-if="status === 'manual'">
      <p class="share-link__status" role="status" aria-live="polite">{{ t('trip.shareFailed') }}</p>
      <input
        class="share-link__fallback"
        type="text"
        readonly
        :value="fallbackUrl"
        :aria-label="t('trip.shareUrlAria')"
        @focus="($event.target as HTMLInputElement).select()"
      >
    </template>
  </div>
</template>
