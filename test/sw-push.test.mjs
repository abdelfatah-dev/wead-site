import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function worker() {
  const handlers = {};
  const notifications = [];
  const shown = [];
  const registration = {
    async getNotifications({ tag }) { return notifications.filter((item) => item.tag === tag); },
    async showNotification(title, options) {
      shown.push({ title, ...options });
      const next = { title, ...options };
      const index = notifications.findIndex((item) => item.tag === options.tag);
      if (index < 0) notifications.push(next); else notifications[index] = next;
    },
  };
  const self = {
    location: { origin: 'https://waed.site' }, registration,
    addEventListener(type, handler) { handlers[type] = handler; },
  };
  const source = readFileSync(new URL('../pwa/sw.template.js', import.meta.url), 'utf8')
    .replace("const VERSION = '__VERSION__';", "const VERSION = 'test';")
    .replace('const PRECACHE = __PRECACHE__;', 'const PRECACHE = [];');
  vm.runInNewContext(source, { self, URL, Response, Promise, Map, Number, Math });
  const push = async (data) => {
    let pending;
    handlers.push({ data: { json: () => data }, waitUntil(value) { pending = value; } });
    await pending;
  };
  return { push, shown, notifications };
}

const id = (n) => n.toString(16).padStart(24, '0');
const payload = (n, conversation = 'a') => ({
  title: `واعد — الرسائل (${n})`, body: 'لديك رسالة جديدة',
  tag: `waed-msg-${conversation}`, eventId: id(n), unread: n,
  url: `/dashboard/messages/${conversation}`,
});

test('sequential, duplicate and out-of-order message pushes', async () => {
  const sw = worker();
  await sw.push(payload(1)); await sw.push(payload(2)); await sw.push(payload(3));
  assert.equal(sw.shown.length, 3);
  assert.equal(sw.notifications[0].data.unread, 3);
  await sw.push(payload(3));
  await sw.push(payload(2));
  assert.equal(sw.shown.length, 3, 'duplicate and stale event ids are ignored');
});

test('ten concurrent pushes keep the newest event and conversations independent', async () => {
  const sw = worker();
  await Promise.all(Array.from({ length: 10 }, (_, index) => sw.push(payload(index + 1))));
  assert.equal(sw.shown.length, 10);
  assert.equal(sw.notifications[0].data.unread, 10);
  await sw.push(payload(1, 'b'));
  assert.equal(sw.notifications.length, 2);
  assert.equal(sw.notifications.find((item) => item.tag === 'waed-msg-b').data.url, '/dashboard/messages/b');
});
