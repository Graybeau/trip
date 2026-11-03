/**
 * i18n 二期：由简体中文源预生成 zh-TW overlay（OpenCC cn → twp）。
 * 源数据（routes/*.json、home.ts、scenery.ts、longform.ts）修改后运行：npm run i18n:zh-tw
 * 生成文件可以手工微调个别用词，但下次生成会被覆盖；verify-i18n 会提示与 OpenCC 输出不一致的条目（仅警告）。
 */
import { writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { loadUnits, ROOT } from './i18n/units.mjs'
import { toZhTW } from './i18n/opencc.mjs'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { buildOverlay } = await server.ssrLoadModule('/src/i18n/content.ts')
  for (const unit of await loadUnits(server)) {
    const overlay = buildOverlay(unit.source, text => toZhTW(text)) ?? {}
    await writeFile(`${ROOT}${unit.file('zh-TW')}`, `${JSON.stringify(overlay, null, 2)}\n`)
    console.log(`zh-TW ← ${unit.name} → ${unit.file('zh-TW')}`)
  }
} finally {
  await server.close()
}
