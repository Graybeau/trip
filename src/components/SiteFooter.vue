<script setup lang="ts">
import { featuredTrip, homeFooter } from '@/data/home'
import { scenerySlides } from '@/data/scenery'
import { computed } from 'vue'
import { hasPublicCredit, creditText } from '@/data/credit'
import { t } from '@/i18n'

const year = new Date().getFullYear()
// 首页出现的全部实景（轮播 + 路线卡封面）的来源，按作品去重。computed：图注随内容语言切换。
const credits = computed(() => [
  ...scenerySlides.map(slide => ({ caption: slide.presentation.cover.caption, ...slide.presentation.cover.credit })),
  ...(featuredTrip.hero ? [{ caption: featuredTrip.hero.cover.caption, isCover: true, ...featuredTrip.hero.cover.credit }] : []),
].filter(hasPublicCredit)
  .map(item => ({ ...item, key: item.sourceUrl || `${item.author}:${item.caption}` }))
  .filter((item, index, list) => list.findIndex(other => other.key === item.key) === index))
</script>

<template>
  <!-- 方案 A：纸色连续到底的轻量工具页脚——1px 顶线 + 小号 ink-3 文字：品牌 / 出行须知 / 图片来源 / 版权。
       不放大标语、双按钮或重复行程卖点的事实表。仅首页使用（详情页用 TripFooter）。 -->
  <footer class="site-footer">
    <div class="container site-footer-inner">
      <p class="footer-brand"><span class="footer-mark">TRIP</span><span>© {{ year }}</span></p>
      <p class="footer-notice"><span class="footer-label">{{ t('home.footerNotice') }}</span>{{ homeFooter.fine }}</p>
      <details v-if="credits.length" class="footer-credits">
        <summary>{{ t('common.imageCredits') }}</summary>
        <ul>
          <li v-for="item in credits" :key="item.key">
            <template v-if="item.sourceUrl">
              {{ item.caption }}<template v-if="'isCover' in item">{{ t('home.coverCreditSuffix') }}</template> · {{ creditText(item.author) }} / Wikimedia Commons ·
              <a :href="item.sourceUrl" target="_blank" rel="noopener noreferrer">{{ t('common.originalWork') }}</a> ·
              <a :href="item.licenseUrl" target="_blank" rel="noopener noreferrer">{{ creditText(item.license) }}</a>
            </template>
            <template v-else>{{ item.caption }}<template v-if="'isCover' in item">{{ t('home.coverCreditSuffix') }}</template> · {{ creditText(item.author) }} · {{ creditText(item.license) }}</template>
          </li>
        </ul>
      </details>
    </div>
  </footer>
</template>
