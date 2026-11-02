<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { consultActionLabel, useTripConsult } from '@/composables/useConsult'
import { useTripData } from '@/composables/useTripData'
import { itineraryCopy } from '@/data/itinerary'

const { footer, presentation, itineraryImages } = useTripData()
const { href: consultHref, goConsult } = useTripConsult()

/** P2-17：复制分享链接（不带锚点）；剪贴板不可用时把链接显示出来供手动复制 */
const shareStatus = ref('')
const shareFallback = ref('')
let statusTimer = 0

async function copyShareLink() {
  const url = `${location.origin}${location.pathname}`
  window.clearTimeout(statusTimer)
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
    await navigator.clipboard.writeText(url)
    shareFallback.value = ''
    shareStatus.value = '已复制分享链接'
  } catch {
    shareFallback.value = url
    shareStatus.value = '无法自动复制，请手动复制下方链接'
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
        <RouterLink class="btn btn--light" :to="{ name: 'home', hash: '#route-list' }">返回路线列表</RouterLink>
        <button class="btn btn--light" type="button" @click="copyShareLink">复制分享链接</button>
      </div>
      <p class="footer-status" role="status" aria-live="polite">{{ shareStatus }}</p>
      <input
        v-if="shareFallback"
        class="footer-share-url"
        type="text"
        readonly
        :value="shareFallback"
        aria-label="分享链接"
        @focus="($event.target as HTMLInputElement).select()"
      >
      <div class="meta">
        <div v-for="item in footer.meta" :key="item.k">{{ item.k }}<b>{{ item.v }}</b></div>
      </div>
      <div class="fine">{{ footer.fine }}</div>
      <details v-if="itineraryImages.length" class="footer-credits">
        <summary>图片来源</summary>
        <p>{{ itineraryCopy.creditsNote }}</p>
        <ul>
          <li v-for="image in itineraryImages" :key="image.src">
            {{ image.alt }} · {{ image.author }}
            <template v-if="image.source"> · <a :href="image.source" target="_blank" rel="noopener noreferrer">{{ itineraryCopy.source }}</a></template>
            <template v-if="image.license"> · <a v-if="image.licenseUrl" :href="image.licenseUrl" target="_blank" rel="noopener noreferrer">{{ image.license }}</a><span v-else>{{ image.license }}</span></template>
          </li>
        </ul>
      </details>
    </div>
  </footer>
</template>
