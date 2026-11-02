<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useScrollFrame } from '@/composables/useScroll'
import { useTripData } from '@/composables/useTripData'
import { getLongform } from '@/data/longform'
import LongformViewer from './LongformViewer.vue'

const { trip } = useTripData()

/** 手帐长图：按路线 slug 挂营销资源；暂无则整段不渲染 */
const longform = computed(() => getLongform(trip.value.slug))
const viewer = ref<InstanceType<typeof LongformViewer> | null>(null)

/** LQIP：图片解码完成前铺一层模糊小图，完成后淡出 */
const loaded = ref(false)
const img = ref<HTMLImageElement | null>(null)
onMounted(() => {
  if (img.value?.complete && img.value.naturalWidth > 0) loaded.value = true
})

const expanded = ref(false)
const section = ref<HTMLElement | null>(null)
const viewport = ref<HTMLElement | null>(null)
const progressBar = ref<HTMLElement | null>(null)

/** 展开后在相框顶部显示阅读进度：直接写 transform，不走响应式 */
useScrollFrame(() => {
  const bar = progressBar.value
  const el = viewport.value
  if (!bar || !el || !expanded.value) return
  const rect = el.getBoundingClientRect()
  const total = rect.height - window.innerHeight
  const ratio = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1
  bar.style.transform = `scaleX(${ratio})`
})

async function toggle() {
  expanded.value = !expanded.value
  if (expanded.value) return
  // 收起后若标题已滚出视口，把手帐区拉回来，避免读者落在下一节中间
  await nextTick()
  const top = section.value?.getBoundingClientRect().top ?? 0
  if (top < 0) {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: window.scrollY + top - 72, behavior: reduce ? 'auto' : 'smooth' })
  }
}
</script>

<template>
  <section v-if="longform" id="route-story" ref="section" class="route-story">
    <div class="wrap route-story-grid">
      <div class="route-story-intro">
        <div v-reveal class="eyebrow">Route Journal</div>
        <h2 v-reveal="60">一路手帐 <span class="thin">／ {{ longform.title }}</span></h2>
        <p class="lede">{{ trip.routeIntro }}</p>
        <ol class="route-story-stops" aria-label="手帐沿途">
          <li v-for="stop in longform.stops" :key="stop">{{ stop }}</li>
        </ol>
        <a class="route-story-raw" :href="longform.jpg" target="_blank" rel="noopener noreferrer">新窗口查看原图 ↗</a>
      </div>

      <div class="route-album" :class="{ 'is-expanded': expanded }">
        <div v-if="expanded" class="route-album-progress" aria-hidden="true"><i ref="progressBar"></i></div>
        <figure id="route-longform" ref="viewport" class="route-longform">
          <div class="route-longform__media" :class="{ 'is-loaded': loaded }">
            <span
              class="route-longform__lqip"
              aria-hidden="true"
              :style="{ backgroundImage: `url(${longform.lqip})` }"
            ></span>
            <picture>
              <source
                :srcset="`${longform.webp} 720w, ${longform.webp2x} 1440w`"
                sizes="(min-width: 1024px) 724px, calc(100vw - 56px)"
                type="image/webp"
              />
              <img
                ref="img"
                :src="longform.jpg"
                :srcset="`${longform.jpg} 720w, ${longform.jpg2x} 1440w`"
                sizes="(min-width: 1024px) 724px, calc(100vw - 56px)"
                :alt="longform.alt"
                :width="longform.width"
                :height="longform.height"
                loading="lazy"
                decoding="async"
                @load="loaded = true"
              />
            </picture>
          </div>
        </figure>
        <div class="route-album-actions">
          <button
            class="route-album-toggle"
            type="button"
            :aria-expanded="expanded"
            aria-controls="route-longform"
            @click="toggle"
          >{{ expanded ? '收起手帐 ↑' : '展开完整手帐 ↓' }}</button>
          <button
            class="route-album-toggle route-album-zoom"
            type="button"
            aria-haspopup="dialog"
            @click="viewer?.open()"
          >全屏查看</button>
        </div>
      </div>
    </div>
    <LongformViewer ref="viewer" :longform="longform" />
  </section>
</template>
