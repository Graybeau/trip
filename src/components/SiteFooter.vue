<script setup lang="ts">
import { featuredTrip, homeFooter } from '@/data/home'
import { scenerySlides } from '@/data/scenery'

const year = new Date().getFullYear()
// 首页出现的全部实景（轮播 + 路线卡封面）的来源，按作品去重。
const credits = [
  ...scenerySlides.map(slide => ({ caption: slide.presentation.cover.caption, ...slide.presentation.cover.credit })),
  ...(featuredTrip.hero ? [{ caption: `${featuredTrip.hero.cover.caption}（路线卡封面）`, ...featuredTrip.hero.cover.credit }] : []),
].filter((item, index, list) => list.findIndex(other => other.sourceUrl === item.sourceUrl) === index)
</script>

<template>
  <!-- 方案 A：纸色连续到底的轻量工具页脚——1px 顶线 + 小号 ink-3 文字：品牌 / 出行须知 / 图片来源 / 版权。
       不放大标语、双按钮或重复行程卖点的事实表。仅首页使用（详情页用 TripFooter）。 -->
  <footer class="site-footer">
    <div class="container site-footer-inner">
      <p class="footer-brand"><span class="footer-mark">TRIP</span><span>© {{ year }}</span></p>
      <p class="footer-notice"><span class="footer-label">出行须知</span>{{ homeFooter.fine }}</p>
      <details class="footer-credits">
        <summary>图片来源</summary>
        <ul>
          <li v-for="item in credits" :key="item.sourceUrl">
            {{ item.caption }} · {{ item.author }} / Wikimedia Commons ·
            <a :href="item.sourceUrl" target="_blank" rel="noopener noreferrer">原作品</a> ·
            <a :href="item.licenseUrl" target="_blank" rel="noopener noreferrer">{{ item.license }}</a>
          </li>
        </ul>
      </details>
    </div>
  </footer>
</template>
