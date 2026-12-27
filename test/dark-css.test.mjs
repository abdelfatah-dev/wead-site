import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { darkCss } from '../scripts/dark-css.mjs';

test('ألوان لوحة المتابعة الثابتة تعرف الوضع الداكن، والفاتح والطباعة لا يتغيران', () => {
  const tokens = new Map([['--color-teal', '#0c4d61'], ['--color-success', '#1f8a5b'], ['--color-ink', '#17323a']]);
  const css = darkCss(`.a { background: #fff; color: #17323a; }
.b { background: var(--color-teal); color: #fff; }
.switch::after { background: #fff; }
.e { background: var(--color-success); color: #fff; }
@media print { .a { background: #fff; } }`, tokens);
  assert.match(css, /\.a \{ background: var\(--dk-bg-fff, #fff\); color: var\(--dk-text-17323a, #17323a\); \}/);
  assert.match(css, /@media screen \{ :root\[data-theme='dark'\] \{ --dk-bg-fff: var\(--color-surface\);/);
  assert.match(css, /\.b \{ background: var\(--color-brand\); color: #fff; \}/);
  assert.match(css, /\.switch::after \{ background: #fff; \}/);
  assert.match(css, /\.e \{ background: #1f8a5b; color: #fff; \}/);
  assert.match(css, /@media print \{ \.a \{ background: #fff; \} \}/);
});

test('الوضع على الموقع كله من أول رسم، بلا استثناء للوحة المتابعة', () => {
  const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  assert.doesNotMatch(read('src/utils/theme.js'), /pathname/);
  assert.match(read('index.html'), /dataset\.theme = 'dark'/);
  assert.doesNotMatch(read('index.html').match(/try \{ const t = .*/)[0], /location/);
  for (const file of ['src/components/dashboard/Header.jsx', 'src/components/layout/SiteHeader.jsx', 'src/components/layout/TopBar.jsx']) assert.match(read(file), /<ThemeButton/);
});
