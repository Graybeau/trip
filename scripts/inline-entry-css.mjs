#!/usr/bin/env node
/**
 * 构建后把入口 CSS 内联进 index.html。
 *
 * 原因：首屏多一个渲染阻塞的 CSS 请求，在弱网下就是一次完整 RTT。
 * 入口样式只有 ~3KB(gzip)，内联比外链更快；详情页样式仍是按需加载的独立文件。
 *
 * 用法：node scripts/inline-entry-css.mjs [dist 目录]
 */
import { readFile, writeFile, access } from 'node:fs/promises'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const distDir = resolve(root, process.argv[2] || 'dist')
const htmlPath = join(distDir, 'index.html')

const html = await readFile(htmlPath, 'utf8')
const linkRe = /<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g
const matches = [...html.matchAll(linkRe)]

if (!matches.length) {
  console.log('· 没有需要内联的样式表，跳过')
  process.exit(0)
}

let next = html
let inlined = 0
for (const [tag, href] of matches) {
  const file = join(distDir, href.replace(/^\//, ''))
  try {
    await access(file)
  } catch {
    continue
  }
  const css = await readFile(file, 'utf8')
  next = next.replace(tag, `<style>${css}</style>`)
  inlined += 1
}

await writeFile(htmlPath, next)
console.log(`✓ 已内联 ${inlined} 个入口样式表 → dist/index.html`)
