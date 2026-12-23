// Phase 07a: التحقق من الاستماع المتصل لواجب داخل المشغل
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ayahEnded, jumpedTo, seekedWithin, startRound } from '../src/context/listeningTracker.js';

const asg = { id: 'a1', fromAyah: 1, toAyah: 3 };
const play = (state, ayahs) => ayahs.reduce((acc, ayah) => {
  const r = ayahEnded(acc.state, ayah);
  return { state: r.state, done: acc.done || r.roundDone };
}, { state, done: false });

test('a round counts only when every ayah ends in order', () => {
  assert.equal(play(startRound(asg, 1), [1, 2, 3]).done, true);
  assert.equal(play(startRound(asg, 1), [1, 3]).done, false);
  assert.equal(play(startRound(asg, 1), [1, 2]).done, false);
});

test('replaying earlier ayahs is allowed; resuming starts from the saved ayah', () => {
  assert.equal(play(startRound(asg, 1), [1, 2, 1, 2, 3]).done, true);
  assert.equal(play(startRound(asg, 2, 2), [2, 3]).done, true);
  assert.equal(play(startRound(asg, 2, 2), [3]).done, false);
});

test('jumping forward or seeking ahead invalidates only the current round', () => {
  let s = startRound(asg, 1);
  s = ayahEnded(s, 1).state;
  s = jumpedTo(s, 3);
  assert.equal(s.tainted, true);
  assert.equal(ayahEnded(s, 3).roundDone, false);
  // الرجوع للخلف لا يبطل
  assert.equal(jumpedTo(startRound(asg, 1), 1).tainted, false);
  const t = startRound(asg, 1);
  assert.equal(seekedWithin(t, 1, 2, 3).tainted, false); // ثانية واحدة: تسامح
  assert.equal(seekedWithin(t, 1, 2, 10).tainted, true);
  assert.equal(seekedWithin(t, 1, 10, 2).tainted, false); // للخلف
  // دورة جديدة تبدأ نظيفة
  assert.equal(startRound(asg, 2).tainted, false);
});

test('no tracker means no counting', () => {
  assert.deepEqual(ayahEnded(null, 1), { state: null, roundDone: false });
  assert.equal(jumpedTo(null, 2), null);
});
