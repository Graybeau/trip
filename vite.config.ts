import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    // 目标浏览器：iOS 15+ / Android Chrome 100+，避免多余降级代码
    target: 'es2020',
    cssCodeSplit: true,
    reportCompressedSize: true,
    // 产物目录由 CI / 部署脚本先行清理，构建过程不删除已有文件
    emptyOutDir: false,
  },
})
