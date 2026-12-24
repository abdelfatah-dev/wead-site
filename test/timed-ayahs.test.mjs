import test from 'node:test';
import assert from 'node:assert/strict';
import { endOf, endedAyahs, startOf } from '../src/context/timedAyahs.js';

// آيات بينها سكتات: الآية ٢ تنتهي عند 19.6 والثالثة تبدأ 20
const ayahs = [[0, 12.8], [13.3, 19.6], [20, 25], [25.5, 30]];

test('an ayah runs until the next one starts, and the last ayah of a range stops at its own end', () => {
  assert.equal(startOf(ayahs, 2), 13.3);
  assert.equal(endOf(ayahs, 2, 4), 20);
  assert.equal(endOf(ayahs, 2, 2), 19.6, 'a single ayah never leaks into the next');
  assert.equal(endOf(ayahs, 4, 4), 30);
});

test('ended ayahs are reported in order even when the browser reports late', () => {
  assert.deepEqual(endedAyahs(ayahs, 1, 4, 13), []);
  assert.deepEqual(endedAyahs(ayahs, 1, 4, 13.3), [1]);
  assert.deepEqual(endedAyahs(ayahs, 1, 4, 26), [1, 2, 3]);
  assert.deepEqual(endedAyahs(ayahs, 1, 2, 40), [1, 2], 'never past the chosen range');
  assert.deepEqual(endedAyahs(ayahs, 3, 4, Infinity), [3, 4]);
});

test('reciter search ignores spacing and letter forms', async () => {
  const { matchesSearch } = await import('../src/utils/search.js');
  assert.ok(matchesSearch('عبد الباسط عبد الصمد · المصحف المجود', 'عبدالباسط'));
  assert.ok(matchesSearch('أحمد بن علي العجمي', 'احمد بن علي'));
  assert.ok(!matchesSearch('ماهر المعيقلي', 'السديس'));
});
