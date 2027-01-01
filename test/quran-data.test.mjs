// بيانات المصحف المولدة (Tanzil): العدد والحدود ومطابقة عدد آيات السور مع src/utils/quran.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { nextFarPortion, SURAHS } from '../src/utils/quran.js';
import { PAGE_STARTS, JUZ_STARTS, JUZ_PAGES, pageOf, juzOf, pageOfJuz, pageUrl } from '../src/components/quran/quranIndex.js';

const dir = fileURLToPath(new URL('../public/quran/v1/pages/', import.meta.url));
const pages = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(dir + f, 'utf8')));
const key = (s, a) => s * 1000 + a;

test('604 pages, 6236 ayahs in order, counts match SURAHS', () => {
  assert.equal(pages.length, 604);
  const all = pages.flatMap((p) => p.ayahs);
  assert.equal(all.length, 6236);
  for (let i = 1; i < all.length; i += 1) assert.ok(key(all[i].s, all[i].a) > key(all[i - 1].s, all[i - 1].a));
  const counts = new Array(114).fill(0);
  all.forEach(({ s, t }) => { counts[s - 1] += 1; assert.ok(t.length > 0); });
  assert.deepEqual(counts, SURAHS.map(([, n]) => n));
});

test('page files agree with the bundled index', () => {
  pages.forEach((p, i) => {
    assert.equal(p.page, i + 1);
    assert.deepEqual([p.ayahs[0].s, p.ayahs[0].a], PAGE_STARTS[i]);
    assert.equal(p.juz, juzOf(p.page));
  });
  assert.equal(JUZ_STARTS.length, 30);
  assert.equal(JUZ_PAGES.length, 30);
  for (let i = 1; i < 30; i += 1) assert.ok(JUZ_PAGES[i] > JUZ_PAGES[i - 1]);
});

test('known Madani mushaf positions', () => {
  assert.equal(pageOf(1, 1), 1);
  assert.equal(pageOf(2, 1), 2);
  assert.equal(pageOf(2, 5), 2);
  assert.equal(pageOf(2, 6), 3);
  // حدود الصفحات المطبوعة المعروضة (تختلف عن فهرس Tanzil في هذه المواضع)
  assert.equal(pageOf(94, 2), 596);
  assert.equal(pageOf(94, 3), 597);
  assert.equal(pageOf(5, 77), 120);
  assert.equal(pageOf(5, 78), 121);
  assert.equal(pageOf(6, 131), 145);
  assert.equal(pageOf(18, 1), 293);
  assert.equal(pageOf(36, 1), 440);
  assert.equal(pageOf(67, 1), 562);
  assert.equal(pageOf(114, 6), 604);
  assert.equal(pageOfJuz(1), 1);
  assert.equal(pageOfJuz(30), 582);
  assert.equal(juzOf(604), 30);
  assert.equal(pageUrl(7), '/quran/v1/pages/007.json');
});

test('license notice shipped with the data', () => {
  const license = readFileSync(fileURLToPath(new URL('../public/quran/v1/LICENSE.txt', import.meta.url)), 'utf8');
  assert.match(license, /Tanzil/);
  assert.match(license, /CHANGING IT IS NOT ALLOWED/);
});

test('nextFarPortion: next juz, and turns around at both ends', () => {
  const juz = (i, end) => ({ surah: JUZ_STARTS[i][0], fromAyah: JUZ_STARTS[i][1], ...end });
  const first = juz(0, { toSurah: 2, toAyah: 141 });
  const second = juz(1, { toAyah: 252 });
  const last = juz(29, { toSurah: 114, toAyah: 6 });
  assert.deepEqual(nextFarPortion(first, null), second);
  assert.deepEqual(nextFarPortion(second, juz(2, {})), first);
  assert.deepEqual(nextFarPortion(first, second), second);
  assert.deepEqual(nextFarPortion(last, null), juz(28, { toSurah: 77, toAyah: 50 }));
  assert.equal(nextFarPortion({ ...second, extra: [first] }, null), null);
});
