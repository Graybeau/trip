<script setup lang="ts">
import { reactive } from 'vue'
import CollapseTransition from '@/components/trip/CollapseTransition.vue'
import SectionIcon from '@/components/trip/SectionIcon.vue'
import { useTripData } from '@/composables/useTripData'
import { t } from '@/i18n'

const { faqs } = useTripData()

/** P2-17：按钮 + 区域的手风琴，展开 / 收起走高度动画（CollapseTransition 已处理减少动态效果） */
const open = reactive<Record<number, boolean>>({})
function toggle(index: number) {
  open[index] = !open[index]
}
</script>

<template>
  <section id="faq">
    <div class="wrap">
      <h2 v-reveal="60"><SectionIcon name="faq" />{{ t('faq.title') }}</h2>

      <div class="trip-faq">
        <div
          v-for="(item, index) in faqs"
          :key="item.q"
          v-reveal="(index % 4) * 55"
          class="faq-item"
          :class="{ 'is-open': open[index] }"
        >
          <h3 class="faq-q">
            <button
              :id="`faq-q-${index}`"
              type="button"
              :aria-expanded="open[index] ? 'true' : 'false'"
              :aria-controls="`faq-a-${index}`"
              @click="toggle(index)"
            ><span class="faq-q__index" aria-hidden="true">Q{{ index + 1 }}</span><span class="faq-q__text">{{ item.q }}</span></button>
          </h3>
          <CollapseTransition>
            <div
              v-show="open[index]"
              :id="`faq-a-${index}`"
              class="faq-a"
              role="region"
              :aria-labelledby="`faq-q-${index}`"
            >
              <!-- 文案为项目内静态内容，允许少量 <b> 强调 -->
              <div class="a" v-html="item.a"></div>
            </div>
          </CollapseTransition>
        </div>
      </div>
    </div>
  </section>
</template>
