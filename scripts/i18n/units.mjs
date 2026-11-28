/**
 * i18n 二期：内容层翻译单元清单。每个单元 = 一份简体中文源（唯一事实来源）+ 各语言 overlay 文件。
 * overlay 与源同结构、只含可翻译字段（规则见 src/i18n/content.ts）；缺字段运行时回退简中。
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const ROOT = fileURLToPath(new URL('../../', import.meta.url))
export const OVERLAY_LOCALES = ['en', 'zh-TW']
export const ROUTE_SLUGS = ['cangdong-12d', 'cangdong-12d-b', 'cuomei-2d', 'zangnan-6d', 'zhufeng-9d', 'himalaya-border-8d', 'himalaya-border-10d-b']

/** @param {import('vite').ViteDevServer} server */
export async function loadUnits(server) {
  const { homeContentSource } = await server.ssrLoadModule('/src/data/home.ts')
  const { sceneryContentSource } = await server.ssrLoadModule('/src/data/scenery.ts')
  const { longformContentSource } = await server.ssrLoadModule('/src/data/longform.ts')
  const units = []
  for (const slug of ROUTE_SLUGS) {
    const source = JSON.parse(await readFile(`${ROOT}src/data/routes/${slug}.json`, 'utf8'))
    units.push({ name: `route:${slug}`, source, file: locale => `src/data/routes/${slug}.${locale}.json` })
  }
  units.push({ name: 'home', source: homeContentSource, file: locale => `src/data/i18n/home.${locale}.json` })
  units.push({ name: 'scenery', source: sceneryContentSource, file: locale => `src/data/i18n/scenery.${locale}.json` })
  units.push({ name: 'longform', source: longformContentSource, file: locale => `src/data/i18n/longform.${locale}.json` })
  // ssrLoadModule 返回的是模块内对象，先转成纯 JSON 快照，避免 reactive / 引用影响生成
  return units.map(unit => ({ ...unit, source: JSON.parse(JSON.stringify(unit.source)) }))
}
