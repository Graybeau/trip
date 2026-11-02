<script setup lang="ts">
import { consultEntryLabel, formatPrice } from '@/composables/useConsult'
import { consultTarget, routeCards, startHomeConsult } from '@/data/home'
</script>

<template>
  <section id="route-list" class="trip-section" aria-labelledby="route-list-title">
    <div class="container">
      <div v-reveal class="section-head">
        <div>
          <p class="eyebrow">ROUTES</p>
          <h2 id="route-list-title">旅行路线</h2>
        </div>
        <p v-if="routeCards.length" class="section-head-note">目前开放 {{ routeCards.length }} 条</p>
      </div>

      <!-- H-P1-16：没有可售路线时只说明筹备中，不放虚构的联系方式或咨询入口 -->
      <div v-if="!routeCards.length" class="trip-empty" role="status">
        <p class="trip-empty-title">新路线筹备中</p>
        <p>线路确认后会第一时间在这里发布。</p>
      </div>
      <!-- 所有路线同一版式：同图栏比例、同高度节奏、同留白；价格位永远保留。
           整卡即链接（标题 RouterLink 的 ::after 铺满整卡），不再放「看行程」按钮；
           唯一次要动作是安静文字链（有 consultHref 才是「预约咨询」外链，否则「咨询行程」），浮在覆盖层之上，不与整卡链接嵌套。 -->
      <div class="trip-list">
        <article v-for="tripCard in routeCards" :key="tripCard.slug" v-reveal="80" class="trip-card" :aria-labelledby="`trip-${tripCard.slug}-title`">
          <div class="trip-card-media">
            <img
              v-if="tripCard.hero?.cover.src"
              v-img-skeleton
              :src="tripCard.hero.cover.src"
              :srcset="tripCard.hero.cover.srcset"
              sizes="(max-width: 860px) calc(100vw - 40px), 600px"
              :width="tripCard.hero.cover.width"
              :height="tripCard.hero.cover.height"
              :style="{ objectPosition: tripCard.hero.cover.position }"
              :alt="tripCard.hero.cover.alt"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div class="trip-card-copy">
            <div class="trip-card-top">
              <p class="trip-card-eyebrow">{{ tripCard.start }} → {{ tripCard.end }} · {{ tripCard.days }} 天 {{ tripCard.nights }} 晚</p>
              <!-- P1-1：状态由价格派生；无报价为「接受意向咨询」（中性色），有价才是 jade「可直接出发」 -->
              <span class="trip-status" :class="{ 'is-inquiry': !(tripCard.price > 0) }"><i aria-hidden="true"></i>{{ tripCard.status }}</span>
            </div>
            <h3 :id="`trip-${tripCard.slug}-title`">
              <RouterLink class="trip-card-link" :to="{ name: 'trip-detail', params: { slug: tripCard.slug } }">{{ tripCard.title }}</RouterLink>
            </h3>
            <p class="trip-card-desc">{{ tripCard.desc }}</p>
            <ul class="trip-card-meta">
              <li v-if="tripCard.maxAltitude">最高 {{ tripCard.maxAltitude.toLocaleString('zh-CN') }} m</li>
              <li>{{ tripCard.vehicleLabel }}</li>
            </ul>
            <div class="trip-card-foot">
              <!-- 价格位固定：有价显示价格，无价显示「价格待定」，同字号同基线 -->
              <p class="trip-card-price" :class="{ 'is-pending': !(tripCard.price > 0) }">
                <template v-if="tripCard.price > 0">
                  <strong>¥{{ formatPrice(tripCard.price) }}</strong><span>/ 人<template v-if="tripCard.priceBasis"> · 按 {{ tripCard.priceBasis }} 核算</template></span>
                </template>
                <template v-else>
                  <strong>价格待定</strong><span>咨询获取报价</span>
                </template>
              </p>
              <a v-if="tripCard.consultHref" class="trip-card-consult" :href="tripCard.consultHref" target="_blank" rel="noopener noreferrer" :aria-label="`${consultEntryLabel(tripCard.consultHref)}：${tripCard.title}`">{{ consultEntryLabel(tripCard.consultHref) }}</a>
              <RouterLink v-else class="trip-card-consult" :to="consultTarget(tripCard.slug)" :aria-label="`${consultEntryLabel(tripCard.consultHref)}：${tripCard.title}`" @click="startHomeConsult(tripCard)">{{ consultEntryLabel(tripCard.consultHref) }}</RouterLink>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
