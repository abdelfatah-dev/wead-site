import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { MessageChannel } from 'node:worker_threads';
import { listenForPushNavigation } from '../src/pwa/pushNavigation.js';

function worker(clients = []) {
  const handlers = {};
  const notifications = [];
  const shown = [];
  const badges = [];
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
    navigator: { async setAppBadge(value) { badges.push(value); } },
    clients: {
      async matchAll() { return clients; },
      async openWindow(url) { self.opened = url; },
    },
    addEventListener(type, handler) { handlers[type] = handler; },
  };
  const source = readFileSync(new URL('../pwa/sw.template.js', import.meta.url), 'utf8')
    .replace("const VERSION = '__VERSION__';", "const VERSION = 'test';")
    .replace('const PRECACHE = __PRECACHE__;', 'const PRECACHE = [];');
  vm.runInNewContext(source, { self, URL, Response, Promise, Map, Number, Math, Date, MessageChannel, setTimeout, clearTimeout });
  const push = async (data) => {
    let pending;
    handlers.push({ data: { json: () => data }, waitUntil(value) { pending = value; } });
    await pending;
  };
  const click = async (url) => {
    let pending;
    handlers.notificationclick({ notification: { data: { url }, close() {} }, waitUntil(value) { pending = value; } });
    return pending;
  };
  return { push, click, shown, notifications, badges, self };
}

const id = (n) => n.toString(16).padStart(24, '0');
const payload = (n, conversation = 'a') => ({
  title: `واعد — الرسائل (${n})`, body: 'لديك رسالة جديدة',
  tag: `waed-msg-${conversation}`, eventId: id(n), unread: n,
  url: `/dashboard/messages/${conversation}`, badgeCount: n,
});

test('sequential, duplicate and out-of-order message pushes', async () => {
  const sw = worker();
  await sw.push(payload(1)); await sw.push(payload(2)); await sw.push(payload(3));
  assert.equal(sw.shown.length, 3);
  assert.equal(sw.notifications[0].data.unread, 3);
  assert.equal(sw.badges.at(-1), 3);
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

function page(navigate, current = '/dashboard') {
  let handler;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { serviceWorker: {
    addEventListener(type, next) { if (type === 'message') handler = next; },
    removeEventListener() {},
  } } });
  listenForPushNavigation(navigate, () => current);
  return (message, ports) => handler({ data: message, ports });
}

function windowClient({ ready, focused = false, visibilityState = 'hidden' } = {}) {
  const client = {
    url: 'https://waed.site/dashboard', focused, visibilityState, posts: 0, focuses: 0,
    postMessage(message, ports) { client.posts += 1; ready?.(message, ports); },
    async focus() { client.focuses += 1; },
  };
  return client;
}

test('notification click waits for the open app, navigates without reload, and focuses it', async () => {
  const navigations = [];
  const receive = page((url) => navigations.push(url));
  const client = windowClient({ ready(message, ports) {
    // أول إرسال يسبق جاهزية الصفحة، والثاني يصل بعد تركيب listener.
    if (client.posts > 1) receive(message, ports);
  } });
  const sw = worker([client]);
  assert.equal(await sw.click('/dashboard/messages/newest'), 'navigated');
  assert.deepEqual(navigations, ['/dashboard/messages/newest']);
  assert.equal(client.posts, 2);
  assert.equal(client.focuses, 1);
});

test('same conversation acknowledges without duplicate navigation', async () => {
  const navigations = [];
  const receive = page((url) => navigations.push(url), '/dashboard/messages/same');
  const client = windowClient({ ready: receive, focused: true });
  assert.equal(await worker([client]).click('/dashboard/messages/same'), 'navigated');
  assert.deepEqual(navigations, []);
  assert.equal(client.focuses, 1);
});

test('multiple windows choose the first ready candidate and a closed app opens the exact target', async () => {
  const receive = page(() => {});
  const stale = windowClient({ visibilityState: 'visible' });
  const ready = windowClient({ ready: receive });
  assert.equal(await worker([stale, ready]).click('/dashboard/messages/b'), 'navigated');
  assert.equal(stale.focuses, 0);
  assert.equal(ready.focuses, 1);
  const closed = worker([]);
  assert.equal(await closed.click('/dashboard/messages/a'), 'opened');
  assert.equal(closed.self.opened, '/dashboard/messages/a');
});

test('each notification click keeps its own validated destination', async () => {
  const navigations = [];
  const receive = page((url) => navigations.push(url));
  const client = windowClient({ ready: receive });
  const sw = worker([client]);
  await sw.click('/dashboard/messages/newer');
  await sw.click('/dashboard/messages/older');
  await sw.click('https://evil.example/dashboard/messages/x');
  assert.deepEqual(navigations, ['/dashboard/messages/newer', '/dashboard/messages/older', '/dashboard/notifications']);
});
