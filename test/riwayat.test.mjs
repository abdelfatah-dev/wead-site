// الروايات: الترقيم وصفحات كل رواية يُعرفان من معرّف القارئ، والمقطع يُضبط عند تغيير الرواية
import assert from 'node:assert/strict';
import test from 'node:test';
import { RIWAYAT, ayahCountIn, fitRange, riwayahOf } from '../src/utils/riwayat.js';
import { pageOf } from '../src/components/quran/riwayatIndex.js';
import { pageOf as hafsPageOf } from '../src/components/quran/quranIndex.js';

const WARSH = 'ar.mp3quran.warsh.120';
const HAFS = 'ar.mp3quran.123';

test('riwayah is read from the edition, everything else is Hafs', () => {
  assert.equal(riwayahOf(WARSH), 'warsh');
  for (const id of [HAFS, 'ar.alafasy', 'ar.mp3quran.nope.1', '', undefined]) assert.equal(riwayahOf(id), 'hafs');
});

test('ayah totals match each printed mushaf', () => {
  const total = (r) => Array.from({ length: 114 }, (_, i) => ayahCountIn(r, i + 1)).reduce((a, b) => a + b, 0);
  assert.deepEqual(RIWAYAT.map((r) => total(r.value)), [6236, 6236, 6214, 6214, 6218]);
});

test('every ayah maps to a page in order, and pages line up with Hafs at surah starts', () => {
  for (const { value } of RIWAYAT) {
    let last = 1; const pages = new Set();
    for (let s = 1; s <= 114; s += 1) {
      assert.equal(pageOf(s, 1, value), hafsPageOf(s, 1), `${value} ${s}`);
      for (let a = 1; a <= ayahCountIn(value, s); a += 1) {
        const p = pageOf(s, a, value);
        assert.ok(p === last || p === last + 1, `${value} ${s}:${a}`);
        last = p; pages.add(p);
      }
    }
    assert.equal(pages.size, 604);
  }
  // آية مقسومة على صفحتين: صفحتها هي التي تبدأ فيها
  assert.equal(pageOf(4, 44, 'warsh'), 85);
});

test('switching riwayah keeps a whole surah whole and clamps partial ranges', () => {
  assert.deepEqual(fitRange({ surah: 2, fromAyah: 1, toAyah: 286 }, HAFS, WARSH), { fromAyah: 1, toAyah: 285 });
  assert.deepEqual(fitRange({ surah: 99, fromAyah: 1, toAyah: 8 }, HAFS, WARSH), { fromAyah: 1, toAyah: 9 });
  assert.deepEqual(fitRange({ surah: 2, fromAyah: 5, toAyah: 9 }, HAFS, WARSH), { fromAyah: 5, toAyah: 9 });
  assert.deepEqual(fitRange({ surah: 2, fromAyah: 286, toAyah: 286 }, HAFS, WARSH), { fromAyah: 285, toAyah: 285 });
});
