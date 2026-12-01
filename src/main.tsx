import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App'
import { startContinuousCorners } from './composables/useSquircleClip'
import { installPopStateReturnCapture } from './composables/useTripTransition'
import { initLocale } from './i18n'
import './styles/tailwind.css'
import './styles/brandmark.css'
import './styles/home.css'
import './styles/trip-transition.css'

// 渐进增强标记：没有 JS 时 .reveal 不生效，内容始终可见
document.documentElement.classList.add('js')

// 在 BrowserRouter 挂载前注册 popstate 捕获监听，以便浏览器后退时先截取详情页坐标
installPopStateReturnCapture()

void initLocale().then(() => {
  createRoot(document.getElementById('app')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  // 全站卡片连续曲率：原生 corner-shape 可用时不介入，否则启用 clip-path 兜底。
  startContinuousCorners()
})
