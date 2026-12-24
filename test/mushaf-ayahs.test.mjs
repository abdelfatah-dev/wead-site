// حدود الآيات: العارض يدعم صيغتي المصدر (نقاط polygon ومسار SVG)، وإلا لا تُضغط الآيات من الصفحة 3 فصاعدًا
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('../src/components/quran/MushafViewer.jsx', import.meta.url), 'utf8');
const store = readFileSync(new URL('../src/components/quran/mushafStore.js', import.meta.url), 'utf8');
const worker = readFileSync(new URL('../pwa/sw.template.js', import.meta.url), 'utf8');

test('ayah outlines render as paths in page coordinates or as polygon points', () => {
  assert.match(source, /'path' : 'polygon'/);
  assert.match(source, /'0 0 345 550' : '-53\.3109 -198\.4777 345 550'/);
});

test('saved mushaf pages survive app updates (service worker only clears waed- caches)', () => {
  const name = store.match(/CACHE_NAME = '([^']+)'/)[1];
  assert.match(worker, /key\.startsWith\('waed-'\)/);
  assert.ok(!name.startsWith('waed-'));
});
