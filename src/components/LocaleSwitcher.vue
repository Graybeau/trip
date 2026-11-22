<script setup lang="ts">
import { computed } from 'vue'
import { currentLocale, isAppLocale, setLocale, SUPPORTED_LOCALES, t } from '@/i18n'

/** 语言切换：原生 select，键盘 / 读屏 / 移动端选择器都开箱可用；选择写入 localStorage `trip.locale` */
const model = computed({
  get: () => currentLocale.value,
  set: value => { if (isAppLocale(value)) setLocale(value) },
})
</script>

<template>
  <label class="locale-switcher">
    <span class="sr-only">{{ t('locale.label') }}</span>
    <svg class="locale-switcher__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
    </svg>
    <select v-model="model" class="locale-switcher__select">
      <option v-for="code in SUPPORTED_LOCALES" :key="code" :value="code" :lang="code">{{ t(`locale.names.${code}`) }}</option>
    </select>
    <span class="locale-switcher__short" aria-hidden="true">{{ t(`locale.short.${model}`) }}</span>
  </label>
</template>

<style scoped>
/* 视觉上只露出图标 + 短标签（简 / 繁 / EN），透明的原生 select 覆盖整块，保证 44px 触控区 */
.locale-switcher {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 44px;
  min-height: 44px;
  padding: 0 8px;
  color: inherit;
  font-size: 13px;
  line-height: 1;
  letter-spacing: .04em;
  cursor: pointer;
  flex: none;
}
.locale-switcher__icon { width: 16px; height: 16px; opacity: .85; }
.locale-switcher__short { white-space: nowrap; }
.locale-switcher__select {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  font-size: 16px; /* 避免 iOS 聚焦时自动放大 */
  border: 0;
}
.locale-switcher__select option { color: #1b1a17; background: var(--surface); }
.locale-switcher:focus-within {
  outline: 2px solid currentColor;
  outline-offset: -4px;
  border-radius: 999px;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
