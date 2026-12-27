import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

let vite, prefs;
before(async () => {
  vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
  prefs = await vite.ssrLoadModule('/src/services/prefs.js');
});
after(() => vite.close());

const a = { surah: 2, ayah: 255, riwayah: 'hafs', at: 2 }, b = { surah: 18, ayah: 10, riwayah: 'hafs', at: 5 }, page = { page: 50, riwayah: 'hafs', at: 9 };
const base = { remote: {}, mine: {}, seen: {}, dirty: [], first: false };

test('marks from both devices are kept, page marks and ayah marks are distinct', () => {
  assert.deepEqual(prefs.mergeMarks([a], [b, a, page]), [page, b, a]);
  assert.deepEqual(prefs.reconcile({ ...base, first: true, remote: { 'quran-marks': { value: [a], at: 1 } }, mine: { 'quran-marks': [b] } }), { apply: { 'quran-marks': [b, a] }, send: { 'quran-marks': [b, a] } });
  assert.deepEqual(prefs.reconcile({ ...base, remote: { 'quran-marks': { value: [a], at: 7 } }, mine: { 'quran-marks': [b] }, seen: { 'quran-marks': 3 }, dirty: ['quran-marks'] }), { apply: { 'quran-marks': [b, a] }, send: { 'quran-marks': [b, a] } });
  // حذف علامة هنا ولا جديد من جهاز آخر: يصل الحذف
  assert.deepEqual(prefs.reconcile({ ...base, remote: { 'quran-marks': { value: [a, b], at: 3 } }, mine: { 'quran-marks': [b] }, seen: { 'quran-marks': 3 }, dirty: ['quran-marks'] }), { apply: {}, send: { 'quran-marks': [b] } });
});

test('unsent local edits win, account settings win on a new device, location never leaves it', () => {
  assert.deepEqual(prefs.reconcile({ ...base, remote: { reciter: { value: 'x', at: 3 }, theme: { value: 'dark', at: 2 }, khatma: { value: 1, at: 9 } }, mine: { reciter: 'y', theme: 'light', khatma: 0 }, seen: { reciter: 1, theme: 2, khatma: 4 }, dirty: ['reciter'] }), { apply: { khatma: 1 }, send: { reciter: 'y' } });
  assert.deepEqual(prefs.reconcile({ ...base, first: true, remote: { reciter: { value: 'x', at: 1 } }, mine: { reciter: 'y', theme: 'dark', 'prayer-city': -1 } }), { apply: { reciter: 'x' }, send: { theme: 'dark' } });
  // الجهاز على موقعه الحالي: مدينة الحساب لا تستبدله
  assert.deepEqual(prefs.reconcile({ ...base, first: true, remote: { 'prayer-city': { value: 3, at: 5 } }, mine: { 'prayer-city': -1 } }), { apply: {}, send: {} });
  // مفتاح يخص التطبيق وحده لا يلمسه الموقع
  assert.deepEqual(prefs.reconcile({ ...base, remote: { 'mushaf-paper': { value: 'night', at: 1 } } }), { apply: {}, send: {} });
});
