import { createApp } from 'vue'

import App from './App.vue'
import { reveal } from './directives/reveal'
import { imgSkeleton } from './directives/imgSkeleton'
import router from './router'
import { i18n } from './i18n'
import './styles/brandmark.css'
import './styles/home.css'

// 渐进增强标记：没有 JS 时 .reveal 不生效，内容始终可见
document.documentElement.classList.add('js')

createApp(App).use(i18n).use(router).directive('reveal', reveal).directive('img-skeleton', imgSkeleton).mount('#app')
