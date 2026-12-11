/* Service Worker — واعد. يُولَّد عند البناء (vite.config.js) بالإصدار وقائمة الملفات.
 * يخزن الملفات الثابتة فقط (التطبيق والأيقونات وصفحة عدم الاتصال). لا يخزن أي طلب API أو بيانات مستخدم أو رسائل:
 * الـAPI على نطاق آخر (api.waed.site) ولا يمر بهذا الـcache أبدًا. */
/* global __PRECACHE__ */
const VERSION = '__VERSION__';
const STATIC_CACHE = `waed-static-${VERSION}`;
const PRECACHE = __PRECACHE__;
// صفحات المصحف (ملفات ثابتة مُرقّمة الإصدار /quran/v1/) — كاش مستقل يبقى بين تحديثات التطبيق ويُملأ عند القراءة فقط
const QURAN_CACHE = 'waed-quran-v1';

self.addEventListener('install', (event) => {
  // لا skipWaiting تلقائي: المستخدم يختار وقت التحديث حتى لا يُقطع أثناء عمل
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('waed-') && key !== STATIC_CACHE && key !== QURAN_CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  if (event.data === 'GET_VERSION') event.ports[0]?.postMessage(VERSION);
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // الـAPI والخطوط الخارجية لا تُخزن هنا
  if (request.mode === 'navigate') {
    // التطبيق من الشبكة دائمًا (أحدث نسخة)، وعند انقطاع الاتصال صفحة توضيحية
    // no-store: لا نسخة قديمة من كاش المتصفح (توافق دائم مع الـAPI الحالي)
    event.respondWith(fetch(request, { cache: 'no-store' }).catch(async () => (
      (await caches.match('/index.html')) || (await caches.match('/offline.html')) || Response.error()
    )));
    return;
  }
  if (url.pathname.startsWith('/quran/v1/')) {
    event.respondWith((async () => {
      const cache = await caches.open(QURAN_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) cache.put(request, response.clone());
      return response;
    })());
    return;
  }
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/manifest.webmanifest') {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && url.pathname.startsWith('/assets/')) {
        const cache = await caches.open(STATIC_CACHE);
        cache.put(request, response.clone());
      }
      return response;
    })());
  }
});

// ===== إشعارات الجهاز =====
// الوجهة: مسار داخلي في واعد فقط (المعرفات يولدها الخادم). أي قيمة أخرى ← صفحة الإشعارات.
const SAFE_PATH = /^\/dashboard(\/[A-Za-z0-9_-]+)*\/?$/;
const SAFE_QUERY = /^(\?[A-Za-z0-9_=&-]{0,80})?$/;
function safeTarget(raw) {
  try {
    const url = new URL(raw || '/dashboard', self.location.origin);
    if (url.origin !== self.location.origin || !SAFE_PATH.test(url.pathname) || !SAFE_QUERY.test(url.search)) return '/dashboard/notifications';
    return url.pathname + url.search;
  } catch {
    return '/dashboard/notifications';
  }
}

// النص يأتي جاهزًا من الخادم (اسم المرسل والغرفة، دون محتوى إلا بإذن صريح للجهاز). لا تخزين لأي بيانات هنا.
const pushQueues = new Map();
self.addEventListener('push', (event) => {
  let data;
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  const title = typeof data.title === 'string' && data.title ? data.title.slice(0, 80) : 'واعد';
  const tag = typeof data.tag === 'string' ? data.tag.slice(0, 80) : 'waed';
  const eventId = typeof data.eventId === 'string' && /^[a-f\d]{24}$/i.test(data.eventId) ? data.eventId : null;
  const task = (pushQueues.get(tag) || Promise.resolve()).catch(() => {}).then(async () => {
    const current = eventId ? await self.registration.getNotifications({ tag }) : [];
    if (current.some((item) => item.data?.eventId === eventId)) return;
    if (current.some((item) => item.data?.eventId && item.data.eventId > eventId)) return;
    await self.registration.showNotification(title, {
      body: typeof data.body === 'string' ? data.body.slice(0, 240) : 'لديك إشعار جديد',
      icon: '/icons/icon-192.png',
      badge: '/icons/maskable-192.png',
      tag,
      renotify: true,
      timestamp: Date.now(),
      lang: 'ar',
      dir: 'rtl',
      data: { url: safeTarget(data.url), eventId, unread: Math.max(1, Number(data.unread) || 1) },
    });
    if (Number.isFinite(Number(data.badgeCount)) && self.navigator?.setAppBadge) {
      await self.navigator.setAppBadge(Math.max(0, Number(data.badgeCount))).catch(() => {});
    }
  });
  pushQueues.set(tag, task);
  event.waitUntil(task.finally(() => { if (pushQueues.get(tag) === task) pushQueues.delete(tag); }));
});

// الضغط: نافذة واعد مفتوحة ← تركيز وتنقل داخلها بلا إعادة تحميل (لا تبويبات مكررة). لا نوافذ ← نافذة جديدة.
// الوجهة تُفتح داخل التطبيق فقط؛ التحقق من الجلسة والصلاحية تقوم به الصفحة نفسها عبر الـAPI.
const NAVIGATION_ACK_TIMEOUT = 500;
const NAVIGATION_ATTEMPTS = 8;

function requestNavigation(client, target, requestId) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => { channel.port1.close(); resolve(false); }, NAVIGATION_ACK_TIMEOUT);
    channel.port1.onmessage = (event) => {
      if (event.data?.type !== 'waed:navigation-ack' || event.data.requestId !== requestId) return;
      clearTimeout(timer);
      channel.port1.close();
      resolve(event.data.accepted === true);
    };
    try {
      client.postMessage({ type: 'waed:navigate', url: target, requestId }, [channel.port2]);
    } catch {
      clearTimeout(timer);
      channel.port1.close();
      resolve(false);
    }
  });
}

async function openTarget(raw) {
  const target = safeTarget(raw);
  const windows = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
    .filter((client) => new URL(client.url).origin === self.location.origin);
  if (windows.length) {
    const preferred = windows.find((c) => c.focused) || windows.find((c) => c.visibilityState === 'visible');
    const candidates = preferred ? [preferred, ...windows.filter((c) => c !== preferred)] : windows;
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    for (let attempt = 0; attempt < NAVIGATION_ATTEMPTS; attempt += 1) {
      for (const client of candidates) {
        if (await requestNavigation(client, target, requestId)) {
          await client.focus().catch(() => {});
          return 'navigated';
        }
      }
    }
    // لا نفتح نافذة مكررة ولا نعيد التحميل عند وجود نافذة للتطبيق.
    await candidates[0].focus().catch(() => {});
    return 'unacknowledged';
  }
  await self.clients.openWindow(target);
  return 'opened';
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openTarget(event.notification.data?.url));
});
