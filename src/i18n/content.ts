/**
 * i18n 二期：内容层 overlay。
 *
 * - 简体中文源数据（routes/*.json、home.ts、scenery.ts、longform.ts）是唯一事实来源，永不修改；
 * - 其它语言只提供「同结构、只含可翻译字段」的 overlay（如 `routes/cangdong-12d.en.json`）；
 * - mergeOverlay 以源数据的结构为准逐字段合并：overlay 里的非空字符串覆盖，缺失 / 空串 / null 回退简中；
 *   overlay 里多出来的键、类型不符的值一律忽略，所以 overlay 不能改结构、数字、链接或枚举。
 *
 * 可翻译字段 = 不在 CONTENT_SKIP_KEYS 里、且含汉字的字符串叶子。
 * scripts/verify-i18n.mjs 与 scripts/gen-zh-tw.mjs 共用这份规则（经 vite ssrLoadModule 读取）。
 */

/** 永不翻译的键：链接、标识、枚举，以及署名元数据（credit.ts 依赖「项目素材 / 用户提供」原文判断是否展示署名） */
export const CONTENT_SKIP_KEYS: ReadonlySet<string> = new Set([
  'src', 'srcset', 'thumbnail', 'webp', 'jpg', 'webp2x', 'jpg2x', 'lqip',
  'slug', 'id', 'dayId', 'kind', 'variant', 'position', 'color',
  'consultHref', 'source', 'sourceUrl', 'licenseUrl', 'author', 'license', 'status', 'path', 'area',
])

const HAN = /\p{Script=Han}/u

/** 源字符串是否需要翻译（按键名 + 是否含汉字） */
export function isTranslatable(key: string | number | undefined, value: unknown): value is string {
  return typeof value === 'string' && !(typeof key === 'string' && CONTENT_SKIP_KEYS.has(key)) && HAN.test(value)
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

/**
 * 以 source 为骨架合并 overlay，返回新对象（不修改 source）。
 * 只遍历 source 自有键，overlay 无法注入新字段（含 __proto__ 等）。
 */
export function mergeOverlay<T>(source: T, overlay: unknown, key?: string | number): T {
  if (typeof source === 'string') {
    return (isTranslatable(key, source) && typeof overlay === 'string' && overlay.trim() ? overlay : source) as T
  }
  if (Array.isArray(source)) {
    const items = Array.isArray(overlay) ? overlay : []
    // 数组元素继承父键（如 stops: string[]、alt 等），元组 rows 同理
    return source.map((item, index) => mergeOverlay(item, items[index], key)) as T
  }
  if (isPlainObject(source)) {
    const layer = isPlainObject(overlay) ? overlay : {}
    const result: Record<string, unknown> = {}
    for (const [childKey, value] of Object.entries(source)) {
      result[childKey] = mergeOverlay(value, Object.hasOwn(layer, childKey) ? layer[childKey] : undefined, childKey)
    }
    return result as T
  }
  return source
}

/**
 * 从源数据抽出「只含可翻译字段」的骨架：translate(原文, 路径) 返回译文。
 * 数组保持原长度（无可翻译内容的位置为 null / {}），对象里没有可翻译内容的键省略。
 */
export function buildOverlay(source: unknown, translate: (text: string, path: string) => string | null | undefined, key?: string | number, path = ''): unknown {
  if (typeof source === 'string') return isTranslatable(key, source) ? translate(source, path) ?? null : undefined
  if (Array.isArray(source)) {
    const items = source.map((item, index) => buildOverlay(item, translate, key, `${path}[${index}]`))
    if (items.every(item => item === undefined)) return undefined
    return items.map((item, index) => item === undefined ? (isPlainObject(source[index]) ? {} : null) : item)
  }
  if (isPlainObject(source)) {
    const result: Record<string, unknown> = {}
    for (const [childKey, value] of Object.entries(source)) {
      const child = buildOverlay(value, translate, childKey, path ? `${path}.${childKey}` : childKey)
      if (child !== undefined) result[childKey] = child
    }
    return Object.keys(result).length ? result : undefined
  }
  return undefined
}

/**
 * 把同结构的 next 原地写进 reactive 的 target（只写字符串 / 数字 / 布尔叶子），
 * 让首页这类模块级数据在切换语言时保持同一个响应式引用。
 */
export function assignDeep(target: unknown, next: unknown): void {
  if (Array.isArray(target) && Array.isArray(next)) {
    next.forEach((item, index) => {
      if (item !== null && typeof item === 'object') assignDeep(target[index], item)
      else if (target[index] !== item) target[index] = item
    })
    return
  }
  if (isPlainObject(target) && isPlainObject(next)) {
    for (const [key, value] of Object.entries(next)) {
      if (value !== null && typeof value === 'object') assignDeep(target[key], value)
      else if (target[key] !== value) target[key] = value
    }
  }
}

export function cloneContent<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}
