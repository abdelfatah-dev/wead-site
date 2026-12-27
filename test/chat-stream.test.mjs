// اتصال الرسائل الفوري: يتخطى وسيط تطبيق الآيفون، ويعود وحده بعد نوم الهاتف
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('بث المحادثات: fetch الأصلي، واتصال جديد بعد نوم مع مراجعة ما فات', async (t) => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  t.after(() => vite.close());
  const target = () => Object.assign(new EventTarget(), {});
  const bodies = [];
  let wrong = 0;
  globalThis.window = Object.assign(target(), {
    fetch: () => { wrong += 1; return new Promise(() => {}); },
    CapacitorWebFetch: async () => {
      let push;
      const body = new ReadableStream({ start(c) { push = (text) => c.enqueue(new TextEncoder().encode(text)); } });
      bodies.push(push);
      return { status: 200, ok: true, body };
    },
  });
  globalThis.document = Object.assign(target(), { visibilityState: 'visible' });
  globalThis.localStorage = { getItem: () => 'token', setItem() {}, removeItem() {} };
  t.after(() => { delete globalThis.window; delete globalThis.document; delete globalThis.localStorage; });
  const { openChatStream } = await vite.ssrLoadModule('/src/services/api.js');
  const events = []; const statuses = [];
  const close = openChatStream({ onEvent: (event, data) => events.push([event, data.n]), onStatus: (s) => statuses.push(s) });
  const tick = () => new Promise((r) => setTimeout(r, 20));
  await tick();
  bodies[0]('event: message\ndata: {"n":1}\n\nevent: mess'); bodies[0]('age\ndata: {"n":2}\n\n');
  await tick();
  assert.deepEqual(events, [['message', 1], ['message', 2]]);
  document.dispatchEvent(new Event('visibilitychange'));
  await tick();
  assert.equal(bodies.length, 1, 'اتصال حي لا يُعاد');
  const now = Date.now;
  Date.now = () => now() + 40000;
  document.dispatchEvent(new Event('visibilitychange'));
  await tick();
  Date.now = now;
  assert.equal(bodies.length, 2);
  assert.deepEqual(statuses, ['connected', 'reconnected']);
  bodies[1]('event: message\ndata: {"n":3}\n\n');
  await tick();
  assert.deepEqual(events.at(-1), ['message', 3]);
  assert.equal(wrong, 0, 'لا يمر عبر fetch المعدّل');
  close();
  window.dispatchEvent(new Event('online'));
  await tick();
  assert.equal(bodies.length, 2, 'لا اتصال بعد الإغلاق');
});
