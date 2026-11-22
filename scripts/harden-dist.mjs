#!/usr/bin/env node
/**
 * 构建后加固（生产/预发）：
 * 1. 按 Vite manifest 删除 dist/assets 里未被本次构建引用的旧 hash 文件（旧版本 JS 可直接下载）；
 * 2. 清掉任何 sourceMappingURL 注释与 *.map 文件，避免反查源码；
 * 3. 删除 manifest 本身（无需部署）；
 * 4. 校验 robots.txt / sitemap.xml 已就位。
 * （不在 HTML 里放隐藏蜜罐链接：隐藏链接有 SEO 降权风险，改由 Nginx 拦截扫描路径。）
 *
 * 用法：node scripts/harden-dist.mjs [dist 目录]
 */
import { readFile, writeFile, readdir, unlink, rm, stat } from 'node:fs/promises'
import { join, resolve, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const distDir = resolve(root, process.argv[2] || 'dist')
const assetsDir = join(distDir, 'assets')
const manifestPath = join(distDir, '.vite', 'manifest.json')

const fails = []
const notes = []

async function exists(file) {
  try { await stat(file); return true } catch { return false }
}

/** 递归收集需要处理的文件 */
async function walk(dir) {
  const out = []
  let entries = []
  try { entries = await readdir(dir, { withFileTypes: true }) } catch { return out }
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await walk(full))
    else if (entry.isFile()) out.push(full)
  }
  return out
}

/* ---- 1. 按 manifest 清理旧产物 ---- */
const keep = new Set()
if (await exists(manifestPath)) {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  for (const entry of Object.values(manifest)) {
    if (entry.file) keep.add(entry.file)
    for (const field of ['css', 'assets', 'imports', 'dynamicImports']) {
      for (const file of entry[field] ?? []) keep.add(file)
    }
  }

  let pruned = 0
  for (const entry of await readdir(assetsDir, { withFileTypes: true })) {
    // 只清文件；assets 下可能存在历史遗留目录（如 design-system），交给部署脚本处理
    if (!entry.isFile()) continue
    if (!keep.has(`assets/${entry.name}`)) {
      await unlink(join(assetsDir, entry.name))
      pruned += 1
    }
  }
  notes.push(`清理 ${pruned} 个未引用的旧构建产物`)
} else {
  fails.push('缺少 .vite/manifest.json，跳过旧产物清理（请确认 vite.config.ts 的 build.manifest 已开启）')
}

/* ---- 2. 移除 source map 引用与残留文件 ---- */
let unmapped = 0
for (const file of await walk(distDir)) {
  const ext = extname(file)
  if (ext !== '.js' && ext !== '.css') continue
  const code = await readFile(file, 'utf8')
  const next = code
    .replace(/^\s*\/\/# sourceMappingURL=.*$/gm, '')
    .replace(/\/\*# sourceMappingURL=[\s\S]*?\*\//g, '')
  if (next !== code) {
    await writeFile(file, next)
    unmapped += 1
  }
}
let maps = 0
for (const file of await walk(distDir)) {
  if (file.endsWith('.map') || file.endsWith('/.DS_Store')) {
    await unlink(file)
    maps += 1
  }
}
notes.push(`移除 ${unmapped} 处 sourceMappingURL 引用、${maps} 个 .map / .DS_Store 文件`)

/* ---- 3. 删除 manifest（构建清单不部署） ---- */
try {
  await rm(join(distDir, '.vite'), { recursive: true, force: true })
  notes.push('已移除 .vite/manifest.json')
} catch { /* 不存在时忽略 */ }

/* ---- 4. 校验公开声明文件 ---- */
for (const file of ['robots.txt', 'sitemap.xml']) {
  if (await exists(join(distDir, file))) notes.push(`${file} 已就位`)
  else fails.push(`缺少 dist/${file}`)
}

console.log(notes.map(n => `· ${n}`).join('\n'))
if (fails.length) {
  console.error(fails.map(f => `✗ ${f}`).join('\n'))
  process.exitCode = 1
} else {
  console.log('✓ dist 加固完成')
}
