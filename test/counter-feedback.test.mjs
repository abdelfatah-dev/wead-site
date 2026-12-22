// Phase 06.4: ردود فعل عداد الأذكار والمسبحة — الاهتزاز والصوت مستقلان ولا أخطاء بدون دعم المتصفح
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const calls = { vibrate: [], tones: 0, contexts: 0 };
class FakeAudioContext {
  constructor() { calls.contexts += 1; this.state = 'running'; this.currentTime = 0; this.destination = {}; }
  createOscillator() { calls.tones += 1; return { type: '', frequency: { setValueAtTime() {} }, connect: (g) => g, start() {}, stop() {} }; }
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (d) => d }; }
}
globalThis.window = { AudioContext: FakeAudioContext };
Object.defineProperty(globalThis, 'navigator', { value: { vibrate: (p) => { calls.vibrate.push(p); return true; } }, configurable: true, writable: true });
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const { feedback, canVibrate } = await import('../src/pages/public/services/feedback.js');

beforeEach(() => { calls.vibrate = []; calls.tones = 0; });

test('normal tap is a light vibration; completion is a distinct pattern', () => {
  feedback('tap', { haptics: true, sound: false });
  feedback('complete', { haptics: true, sound: false });
  assert.deepEqual(calls.vibrate, [8, [16, 70, 16, 70, 44]]);
  assert.equal(calls.tones, 0);
});

test('vibration and sound are independent', () => {
  feedback('tap', { haptics: false, sound: true });
  assert.equal(calls.vibrate.length, 0);
  assert.equal(calls.tones, 1);
  feedback('complete', { haptics: true, sound: false });
  assert.equal(calls.vibrate.length, 1);
  assert.equal(calls.tones, 1);
  feedback('complete', { haptics: false, sound: false });
  assert.equal(calls.vibrate.length, 1);
  assert.equal(calls.tones, 1);
});

test('one shared audio context and a two-note completion chime', () => {
  feedback('complete', { haptics: false, sound: true });
  assert.equal(calls.tones, 2);
  feedback('tap', { haptics: false, sound: true });
  assert.equal(calls.contexts, 1);
});

test('unsupported vibration or audio never throws', () => {
  globalThis.navigator = {};
  assert.equal(canVibrate(), false);
  assert.doesNotThrow(() => feedback('complete', { haptics: true, sound: false }));
  globalThis.navigator = { vibrate: () => { throw new Error('blocked'); } };
  assert.doesNotThrow(() => feedback('tap', { haptics: true, sound: false }));
});
