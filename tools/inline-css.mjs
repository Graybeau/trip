#!/usr/bin/env node
/**
 * 把页面层的 CSS 内联进 HTML，消除首屏渲染阻塞请求。
 *
 * 用法：node tools/inline-css.mjs [html 文件，默认 index.html]
 *
 * 约定：HTML 里放一个带 id="critical" 的 <style> 占位块，
 * 并在 data-src 里写好源文件路径（多个用逗号分隔，按顺序拼接）。
 * 脚本只替换这个块的内部内容，其余 HTML 不动。
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = resolve(root, process.argv[2] || 'index.html');
const html = await readFile(htmlPath, 'utf8');

const block = html.match(/<style id="critical"[^>]*>([\s\S]*?)<\/style>/);
if (!block) {
  console.error('✗ 没找到 <style id="critical" data-src="..."> 占位块');
  process.exit(1);
}

const srcAttr = block[0].match(/data-src="([^"]+)"/);
if (!srcAttr) {
  console.error('✗ <style id="critical"> 缺少 data-src 属性');
  process.exit(1);
}

const files = srcAttr[1].split(',').map((s) => s.trim()).filter(Boolean);
const parts = [];
for (const file of files) {
  const css = await readFile(resolve(root, file), 'utf8');
  parts.push(`/* ${file} */\n${css.trim()}`);
}

const next = html.replace(
  /(<style id="critical"[^>]*>)[\s\S]*?(<\/style>)/,
  (_m, open, close) => `${open}\n${parts.join('\n\n')}\n  ${close}`
);

await writeFile(htmlPath, next);
const bytes = parts.join('').length;
console.log(`✓ 已内联 ${files.length} 个样式文件（${(bytes / 1024).toFixed(1)} KB）→ ${process.argv[2] || 'index.html'}`);
