<script setup lang="ts">
import { useTripData } from '@/composables/useTripData'
import { t } from '@/i18n'

const { tips } = useTripData()

type TipIcon = 'permit' | 'oxygen' | 'pack' | 'road' | 'calendar' | 'signal'

/** P2-17：每条提示一个图标（证件 / 氧气 / 背包 / 路况 / 日历 / 信号），按标题关键词匹配；含繁体与英文标题（i18n 二期） */
const ICON_RULES: Array<[RegExp, TipIcon]> = [
  [/边防|证件|证|邊防|證|permit|\bID\b/i, 'permit'],
  [/高原|海拔|氧|acclimati|altitude|oxygen/i, 'oxygen'],
  [/装备|行李|背包|裝備|gear|pack|luggage/i, 'pack'],
  [/路况|道路|调整|路況|調整|road/i, 'road'],
  [/窗口|季节|时间|日期|季節|時間|window|season/i, 'calendar'],
  [/信号|补给|网络|信號|補給|網路|signal|suppl/i, 'signal'],
]
const FALLBACK: TipIcon[] = ['permit', 'oxygen', 'pack', 'road', 'calendar', 'signal']

function iconFor(title: string, index: number): TipIcon {
  return ICON_RULES.find(([re]) => re.test(title))?.[1] ?? FALLBACK[index % FALLBACK.length]!
}

/** 边防证与高原适应是出发前必须处理的两项，用陶土色左边框强调 */
function isKey(title: string) {
  return /边防证|高原适应|邊防證|高原適應|border permit|acclimati/i.test(title)
}
</script>

<template>
  <section id="tips" class="tips">
    <div class="wrap">
      <div v-reveal class="eyebrow">Before You Go</div>
      <h2 v-reveal="60">{{ t('tips.title') }}</h2>

      <div class="tip-grid">
        <div
          v-for="(tip, index) in tips"
          :key="tip.title"
          v-reveal="(index % 4) * 55"
          class="tip"
          :class="{ 'tip--key': isKey(tip.title) }"
        >
          <span class="tip-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <template v-if="iconFor(tip.title, index) === 'permit'">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <circle cx="9" cy="11" r="2.2" />
                <path d="M5.8 16c.6-1.5 1.8-2.3 3.2-2.3s2.6.8 3.2 2.3M14.5 10h4M14.5 13.5h3" />
              </template>
              <template v-else-if="iconFor(tip.title, index) === 'oxygen'">
                <rect x="7.5" y="7" width="9" height="14" rx="3.5" />
                <path d="M10 7V4.5h4V7M14 5.5h2.5a2 2 0 0 1 2 2V9" />
                <path d="M10.5 14h3M12 12.5v3" />
              </template>
              <template v-else-if="iconFor(tip.title, index) === 'pack'">
                <path d="M6.5 10a5.5 5.5 0 0 1 11 0v9a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2z" />
                <path d="M10 4.8V4a2 2 0 0 1 4 0v.8M9 14h6v3.5H9z" />
              </template>
              <template v-else-if="iconFor(tip.title, index) === 'road'">
                <path d="M8.5 3 4 21M15.5 3 20 21M12 4v3M12 10.5v3M12 17v3" />
              </template>
              <template v-else-if="iconFor(tip.title, index) === 'calendar'">
                <rect x="3.5" y="5" width="17" height="15" rx="2" />
                <path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2" />
              </template>
              <template v-else>
                <path d="M5 20v-3M9.5 20v-6M14 20V10M18.5 20V6" />
              </template>
            </svg>
          </span>
          <div class="tip-body">
            <h4><i>{{ String(index + 1).padStart(2, '0') }}</i>{{ tip.title }}<span v-if="isKey(tip.title)" class="tip-flag">{{ t('tips.key') }}</span></h4>
            <p>{{ tip.text }}</p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
