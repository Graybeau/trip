<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { consultActionLabel, useTripConsult } from '@/composables/useConsult'
import { currentPageUrl } from '@/composables/shareUrl'
import { useTripData } from '@/composables/useTripData'
import { itineraryCopy } from '@/data/itinerary'
import { hasPublicCredit, creditText } from '@/data/credit'
import { t } from '@/i18n'

const { footer, presentation, itineraryImages } = useTripData()
/** 项目素材不列入「图片来源」，只列需署名的外部图片 */
const creditedImages = computed(() => itineraryImages.value.filter(hasPublicCredit))
const { href: consultHref, goConsult } = useTripConsult()

/** P2-17：复制分享链接（不带锚点）；剪贴板不可用时把链接显示出来供手动复制 */
// 存状态而非文案，切换语言时提示同步更新
const shareStatus = ref<'' | 'copied' | 'manual'>('')
const shareFallback = ref('')
let statusTimer = 0

async function copyShareLink() {
  const url = currentPageUrl()
  window.clearTimeout(statusTimer)
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
    await navigator.clipboard.writeText(url)
    shareFallback.value = ''
    shareStatus.value = 'copied'
  } catch {
    shareFallback.value = url
    shareStatus.value = 'manual'
  }
  statusTimer = window.setTimeout(() => {
    if (!shareFallback.value) shareStatus.value = ''
  }, 2400)
}
onUnmounted(() => window.clearTimeout(statusTimer))
</script>

<template>
  <footer>
    <div class="wrap">
      <div class="big">{{ presentation.footerLine.before }}<em>{{ presentation.footerLine.emphasis }}</em><br>{{ presentation.footerLine.after }}</div>
      <div class="footer-actions">
        <a v-if="consultHref" class="btn btn--primary" :href="consultHref" target="_blank" rel="noopener noreferrer">{{ consultActionLabel(consultHref) }}</a>
        <a v-else class="btn btn--primary" href="#cost" @click="goConsult">{{ consultActionLabel(consultHref) }}</a>
        <RouterLink class="btn btn--light" :to="{ name: 'home', hash: '#route-list' }">{{ t('trip.backToList') }}</RouterLink>
        <button class="btn btn--light" type="button" @click="copyShareLink">{{ t('trip.copyShare') }}</button>
      </div>
      <p class="footer-status" role="status" aria-live="polite">{{ shareStatus === 'copied' ? t('trip.shareCopied') : shareStatus === 'manual' ? t('trip.shareFailed') : '' }}</p>
      <input
        v-if="shareFallback"
        class="footer-share-url"
        type="text"
        readonly
        :value="shareFallback"
        :aria-label="t('trip.shareUrlAria')"
        @focus="($event.target as HTMLInputElement).select()"
      >
      <div class="meta">
        <div v-for="item in footer.meta" :key="item.k">{{ item.k }}<b>{{ item.v }}</b></div>
      </div>
      <div class="fine">{{ footer.fine }}</div>
      <details v-if="creditedImages.length" class="footer-credits">
        <summary>{{ t('common.imageCredits') }}</summary>
        <p>{{ itineraryCopy.creditsNote }}</p>
        <ul>
          <li v-for="image in creditedImages" :key="image.src">
            {{ image.alt }} · {{ creditText(image.author) }}
            <template v-if="image.source"> · <a :href="image.source" target="_blank" rel="noopener noreferrer">{{ itineraryCopy.source }}</a></template>
            <template v-if="image.license"> · <a v-if="image.licenseUrl" :href="image.licenseUrl" target="_blank" rel="noopener noreferrer">{{ creditText(image.license) }}</a><span v-else>{{ creditText(image.license) }}</span></template>
          </li>
        </ul>
      </details>
    </div>
  </footer>
</template>
