<script setup lang="ts">
import { computed } from 'vue'
import { useTripData } from '@/composables/useTripData'
import { getLongform } from '@/data/longform'
import { t } from '@/i18n'
import SectionIcon from './SectionIcon.vue'

const { trip } = useTripData()
/** 手帐长图：按路线 slug 挂营销资源；暂无则整段不渲染。图直接内联在页面里，完整展示。 */
const longform = computed(() => getLongform(trip.value.slug))
</script>

<template>
  <section v-if="longform" id="route-story" class="route-story">
    <div class="wrap">
      <h2 v-reveal="60"><SectionIcon name="image" />{{ t('story.title') }}</h2>
      <figure
        class="story-figure"
        :style="{ backgroundImage: `url(${longform.lqip})` }"
      >
        <picture>
          <source
            :srcset="`${longform.webp} 720w, ${longform.webp2x} 1440w`"
            sizes="(min-width: 1280px) 1200px, calc(100vw - 40px)"
            type="image/webp"
          />
          <img
            :src="longform.jpg"
            :srcset="`${longform.jpg} 720w, ${longform.jpg2x} 1440w`"
            sizes="(min-width: 1280px) 1200px, calc(100vw - 40px)"
            :alt="longform.alt"
            :width="longform.width"
            :height="longform.height"
            loading="lazy"
            decoding="async"
          />
        </picture>
      </figure>
    </div>
  </section>
</template>
