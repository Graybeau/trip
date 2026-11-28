import { createApp } from 'vue'

import App from './App.vue'
import { startContinuousCorners } from './composables/useSquircleClip'
import { reveal } from './directives/reveal'
import { imgSkeleton } from './directives/imgSkeleton'
import router from './router'
import { i18n } from './i18n'
import './styles/brandmark.css'
import './styles/home.css'

// 渐进增强标记：没有 JS 时 .reveal 不生效，内容始终可见
document.documentElement.classList.add('js')

createApp(App).use(i18n).use(router).directive('reveal', reveal).directive('img-skeleton', imgSkeleton).mount('#app')

// 全站卡片连续曲率：原生 corner-shape 可用时不介入，否则启用 clip-path 兜底。
startContinuousCorners()
