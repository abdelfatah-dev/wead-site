// Phase 06.4: خط زمني لجلسة التلاوة كاملة (عدة آيات + تكرار) والانتقال داخلها
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locate, sessionOf } from '../src/context/playerSession.js';

const track = { surah: 1, fromAyah: 1, toAyah: 3, ayah: 1, repeats: 2 };
const durs = [10, 20, 30]; // دورة = ٦٠ث، الجلسة = ١٢٠ث

test('elapsed spans previous ayahs and rounds without resetting on ayah change', () => {
  const first = sessionOf(track, { now: 5, total: 10 }, 1, durs);
  assert.equal(first.complete, true);
  assert.equal(first.duration, 120);
  assert.equal(first.elapsed, 5);
  const third = sessionOf({ ...track, ayah: 3 }, { now: 0, total: 30 }, 1, durs);
  assert.equal(third.elapsed, 30); // الانتقال للآية الثالثة يبدأ من ٣٠ث لا من الصفر
  const secondRound = sessionOf({ ...track, ayah: 2 }, { now: 4, total: 20 }, 2, durs);
  assert.equal(secondRound.elapsed, 60 + 10 + 4);
  assert.equal(secondRound.ratio, 74 / 120);
});

test('unknown durations never produce a fabricated total', () => {
  const pending = sessionOf(track, { now: 2, total: 10 }, 1, [10, undefined, 30]);
  assert.equal(pending.complete, false);
  assert.equal(pending.elapsed, undefined);
  assert.equal(pending.duration, undefined);
  assert.equal(pending.known, 2);
  assert.equal(pending.failed, false);
  assert.ok(pending.ratio > 0 && pending.ratio < 1);
  assert.equal(sessionOf(track, { now: 0, total: 0 }, 1, [10, null, 30]).failed, true);
  assert.equal(sessionOf(null, { now: 0, total: 0 }, 1, []), null);
});

test('seeking maps a session position to round, ayah and offset', () => {
  const info = sessionOf(track, { now: 0, total: 10 }, 1, durs);
  assert.deepEqual(locate(track, info, 0), { round: 1, ayah: 1, offset: 0 });
  assert.deepEqual(locate(track, info, 15), { round: 1, ayah: 2, offset: 5 });
  assert.deepEqual(locate(track, info, 95), { round: 2, ayah: 3, offset: 5 });
  // ما بعد النهاية يثبت قبيل آخر لحظة في آخر آية من آخر دورة
  const end = locate(track, info, 999);
  assert.equal(end.round, 2); assert.equal(end.ayah, 3); assert.ok(end.offset > 29.9 && end.offset < 30);
  assert.deepEqual(locate(track, info, -5), { round: 1, ayah: 1, offset: 0 });
  assert.equal(locate(track, sessionOf(track, { now: 0, total: 0 }, 1, [10, undefined, 30]), 15), null);
});

test('single ayah session without repeats', () => {
  const one = { surah: 2, fromAyah: 255, toAyah: 255, ayah: 255, repeats: 1 };
  const info = sessionOf(one, { now: 12, total: 48 }, 1, [48]);
  assert.equal(info.duration, 48);
  assert.equal(info.elapsed, 12);
  assert.deepEqual(locate(one, info, 30), { round: 1, ayah: 255, offset: 30 });
});
