<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { formatPrice } from '@/composables/useConsult'
import { useSquircleClip } from '@/composables/useSquircleClip'
import { tripHref } from '@/composables/shareUrl'
import { useRoutePricing } from '@/composables/usePromotion'
import { routeCards, type TripSummary } from '@/data/home'
import { t } from '@/i18n'

/** 展示价由路线 JSON 的 promotions（与详情页同源）派生：有效期内特价 + 划线原价，团期结束自动恢复 */
const { pricing } = useRoutePricing()

/**
 * 一个「产品」= 同一条路线的全部走法。
 * 藏东 A 线（拉萨集合）/ B 线（成都集合）是同一个产品的两种走法，不是两个产品：
 * 在数据层它们仍是两条独立摘要（slug、JSON、详情页、SEO 各自独立，校验脚本也依赖），
 * 但首页只占一张卡，走法在卡内切换，整卡内容随选中走法一起变。
 */
interface TripProduct {
  /** 产品键：有 variant.group 用 group，否则用 slug */
  key: string
  /** 该产品的全部走法，按 routeCards 定义顺序（A 在前） */
  variants: TripSummary[]
}

const products = computed<TripProduct[]>(() => {
  const out: TripProduct[] = []
  const groups = new Map<string, TripProduct>()
  for (const card of routeCards) {
    const group = card.variant?.group
    if (group) {
      const existing = groups.get(group)
      if (existing) {
        existing.variants.push(card)
        continue
      }
    }
    const product: TripProduct = { key: group ?? card.slug, variants: [card] }
    if (group) groups.set(group, product)
    out.push(product)
  }
  return out
})

/** 每张产品卡当前选中的走法序号，按产品键记忆；切界面语言不丢。 */
const activeIndex = reactive<Record<string, number>>({})

function current(product: TripProduct): TripSummary {
  return product.variants[activeIndex[product.key] ?? 0] ?? product.variants[0]!
}
function isActive(product: TripProduct, index: number): boolean {
  return index === (activeIndex[product.key] ?? 0)
}
function select(product: TripProduct, index: number) {
  activeIndex[product.key] = index
}

/** 路线类别切换：全部 / 进藏 / 冬游西藏，按摘要 category 归类（同 group 走法同类，不会拆卡）。 */
type Category = 'all' | 'enter' | 'winter'
const category = ref<Category>('all')
type LabelKey = 'home.categoryAll' | 'home.categoryEnter' | 'home.categoryWinter'
const categories: { key: Category; labelKey: LabelKey }[] = [
  { key: 'all', labelKey: 'home.categoryAll' },
  { key: 'enter', labelKey: 'home.categoryEnter' },
  { key: 'winter', labelKey: 'home.categoryWinter' },
]
/** 按类别筛选产品；藏东 A/B 同类，进藏下仍是同一张卡。 */
const visibleProducts = computed<TripProduct[]>(() =>
  category.value === 'all' ? products.value : products.value.filter(p => p.variants[0]!.category === category.value),
)

// 连续曲率圆角：原生 corner-shape 不支持时，自动用超椭圆 clip-path 兜底（含类别切换重建）。
useSquircleClip(category)
</script>

<template>
  <section id="route-list" class="trip-section" aria-labelledby="route-list-title">
    <div class="container">
      <div v-reveal class="section-head">
        <div>
          <h2 id="route-list-title">{{ t('home.routes') }}</h2>
        </div>
        <p v-if="visibleProducts.length" class="section-head-note">{{ t('home.openCount', { count: visibleProducts.length }) }}</p>
      </div>

      <!-- 路线类别切换：全部 / 进藏 / 冬游西藏，按 summary.category 归类 -->
      <div class="category-tabs" role="tablist" :aria-label="t('home.categoryAria')">
        <button
          v-for="item in categories"
          :key="item.key"
          type="button"
          role="tab"
          class="category-tab"
          :class="{ 'is-active': category === item.key }"
          :aria-selected="category === item.key"
          @click="category = item.key"
        >{{ t(item.labelKey) }}</button>
      </div>

      <!-- 冬游西藏等类别若未来无真实线路，兜底只说明筹备中，不虚构路线（当前三类均有真实路线，不会触发） -->
      <div v-if="!visibleProducts.length && category !== 'all'" class="winter-empty" role="status">
        <svg class="winter-empty-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
          <path d="M24 4v40M6.7 14l34.6 20M6.7 34l34.6-20" />
          <path d="M20 8l4 4 4-4M20 40l4-4 4 4M9.5 18.5l5.6 1.2-1.2-5.6M38.5 29.5l-5.6-1.2 1.2 5.6M9.5 29.5l5.6-1.2-1.2 5.6M38.5 18.5l-5.6 1.2 1.2-5.6" />
        </svg>
        <p class="winter-empty-title">{{ t('home.winterEmptyTitle') }}</p>
        <p class="winter-empty-desc">{{ t('home.winterEmptyDesc') }}</p>
      </div>

      <!-- H-P1-16：没有可售路线时只说明筹备中，不放虚构的联系方式或咨询入口 -->
      <div v-else-if="!visibleProducts.length" class="trip-empty" role="status">
        <p class="trip-empty-title">{{ t('home.emptyTitle') }}</p>
        <p>{{ t('home.emptyDesc') }}</p>
      </div>
      <!-- 一张卡 = 一个产品；同一产品的多个走法在卡内切换，不再并列成多张卡。
           整卡即链接（标题 RouterLink 的 ::after 铺满整卡），走法按钮抬到覆盖层之上，
           不与整卡链接嵌套；唯一次要动作是安静文字链。 -->
      <div v-else :key="category" class="trip-list">
        <article v-for="product in visibleProducts" :key="product.key" v-reveal="80" class="trip-card" :aria-labelledby="`trip-${product.variants[0].slug}-title`">
          <div class="trip-card-face">
          <div class="trip-card-media">
            <img
              v-if="current(product).hero?.cover.src"
              v-img-skeleton
              :src="current(product).hero?.cover.src"
              :srcset="current(product).hero?.cover.srcset"
              sizes="(max-width: 860px) calc(100vw - 40px), 600px"
              :width="current(product).hero?.cover.width"
              :height="current(product).hero?.cover.height"
              :style="{ objectPosition: current(product).hero?.cover.position }"
              :alt="current(product).hero?.cover.alt"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div class="trip-card-copy">
            <p class="trip-card-eyebrow"><span class="trip-card-index" aria-hidden="true"></span><span>{{ t('common.daysShort', { days: current(product).days }) }} · {{ t('common.gatherAt', { city: current(product).start }) }}</span></p>
            <h3 :id="`trip-${product.variants[0].slug}-title`">
              <RouterLink class="trip-card-link" :to="tripHref(current(product).slug)">{{ current(product).title }}</RouterLink>
            </h3>
            <!-- 同一产品的走法切换：只改选中序号，整卡内容随之更新；不跳路由，所以还在首页 -->
            <div v-if="product.variants.length > 1" class="trip-card-variants" role="group" :aria-label="t('trip.routeVariant')">
              <button
                v-for="(variant, index) in product.variants"
                :key="variant.slug"
                type="button"
                class="trip-card-variant"
                :class="{ 'is-active': isActive(product, index) }"
                :aria-pressed="isActive(product, index)"
                :title="variant.variant?.summary"
                @click="select(product, index)"
              >
                <b>{{ variant.variant?.label }}</b><span>{{ variant.variant?.note }}</span>
              </button>
            </div>
            <div class="trip-card-foot">
              <!-- 价格位固定：有价显示价格，无价显示「价格待定」，同字号同基线 -->
              <p class="trip-card-price" :class="{ 'is-pending': !(current(product).price > 0), 'is-promo': !!pricing(current(product)).active }">
                <template v-if="current(product).price > 0">
                  <span class="trip-card-price-row"><strong>¥{{ formatPrice(pricing(current(product)).price) }}</strong><s v-if="pricing(current(product)).originalPrice" class="trip-card-price-was" :aria-label="t('promo.originalAria', { price: formatPrice(pricing(current(product)).originalPrice!) })">¥{{ formatPrice(pricing(current(product)).originalPrice!) }}</s><small>{{ t('price.perPersonShort') }}</small></span>
                </template>
                <template v-else>
                  <strong>{{ t('price.pending') }}</strong>
                </template>
              </p>
            </div>
          </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
