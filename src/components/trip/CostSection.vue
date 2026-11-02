<script setup lang="ts">
import {
  CONSULT_COPIED_TEXT, CONSULT_ID, CONSULT_MANUAL_TEXT, consultActionLabel, formatPrice, useTripConsult,
} from '@/composables/useConsult'
import { useTripData } from '@/composables/useTripData'

const { excluded, included, presentation, trip } = useTripData()
/** 有 consultHref → 外链 +「立即咨询 / 预约名额」；没有 → 「复制咨询信息」，复制结果与 Hero / 底栏触发的共用一份状态 */
const { href, shownMessage, status, copy } = useTripConsult()
</script>

<template>
  <section id="cost">
    <div class="wrap">
      <div v-reveal class="eyebrow">Price &amp; Included</div>
      <h2 v-reveal="60">费用说明</h2>

      <div class="cost-layout">
        <aside class="cost-summary" aria-labelledby="cost-summary-title" v-reveal>
          <p id="cost-summary-title" class="cost-summary__k">每人费用</p>
          <p class="cost-summary__price"><b>{{ formatPrice(trip.price) }}</b><span v-if="trip.price > 0">元 / 人</span><span v-else>咨询获取报价</span></p>
          <dl class="cost-summary__facts">
            <div v-if="presentation.costBasis"><dt>成行方式</dt><dd>{{ presentation.costBasis }}</dd></div>
            <div><dt>行程天数</dt><dd>{{ trip.days }} 天 {{ trip.nights }} 晚</dd></div>
            <div><dt>起止城市</dt><dd>{{ trip.start }} → {{ trip.end }}</dd></div>
          </dl>

          <a
            v-if="href"
            :id="CONSULT_ID"
            class="btn btn--primary btn--block"
            :href="href"
            target="_blank"
            rel="noopener noreferrer"
          >{{ consultActionLabel(href, true) }}</a>
          <template v-else>
            <button
              :id="CONSULT_ID"
              class="btn btn--primary btn--block"
              type="button"
              @click="copy"
            >{{ consultActionLabel(href, true) }}</button>
            <p class="cost-summary__status" role="status" aria-live="polite">
              <template v-if="status === 'copied'">{{ CONSULT_COPIED_TEXT }}</template>
              <template v-else-if="status === 'manual'">{{ CONSULT_MANUAL_TEXT }}</template>
            </p>
            <p v-if="status !== 'idle'" class="cost-summary__message">{{ shownMessage }}</p>
          </template>

          <p class="cost-summary__note">{{ presentation.costNote }}</p>
        </aside>

        <div class="cost-card" v-reveal>
          <h3 class="cost-sub cost-sub--in"><span class="cost-mark" aria-hidden="true">✓</span>费用包含</h3>
          <div class="cost-table cost-table--in">
            <div v-for="group in included" :key="group.label" class="cost-row">
              <div class="cost-label">{{ group.label }}</div>
              <div class="cost-desc">
                <p v-for="line in group.lines" :key="line">{{ line }}</p>
              </div>
            </div>
          </div>

          <h3 class="cost-sub cost-sub--ex"><span class="cost-mark" aria-hidden="true">×</span>费用不含</h3>
          <div class="cost-table cost-table--ex">
            <div v-for="group in excluded" :key="group.label" class="cost-row">
              <div class="cost-label">{{ group.label }}</div>
              <div class="cost-desc">
                <p v-for="line in group.lines" :key="line">{{ line }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
