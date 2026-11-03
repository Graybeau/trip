import * as OpenCC from 'opencc-js'

/**
 * 简体 → 繁体（台湾字形，OpenCC cn → tw）。
 * 刻意不用 twp（台湾惯用词替换）：它会把「最佳窗口」转成「最佳視窗」、「包含项目」转成「包含專案」，语义错误。
 */
export const toZhTW = OpenCC.Converter({ from: 'cn', to: 'tw' })
