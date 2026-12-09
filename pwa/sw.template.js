/* Service Worker — واعد. يُولَّد عند البناء (vite.config.js) بالإصدار وقائمة الملفات.
 * يخزن الملفات الثابتة فقط (التطبيق والأيقونات وصفحة عدم الاتصال). لا يخزن أي طلب API أو بيانات مستخدم أو رسائل:
 * الـAPI على نطاق آخر (api.waed.site) ولا يمر بهذا الـcache أبدًا. */
/* global __PRECACHE__ */
const VERSION = '__VERSION__';
const STATIC_CACHE = `waed-static-${VERSION}`;
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (event) => {
  // لا skipWaiting تلقائي: المستخدم يختار وقت التحديث حتى لا يُقطع أثناء عمل
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('waed-') && key !== STATIC_CACHE).map((key) => caches.delete(key)));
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
    event.respondWith(fetch(request, { cache: 'no-store' }).catch(async () => (await caches.match('/offline.html')) || Response.error()));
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

// إشعارات الجهاز: نص عام دائمًا (لا محتوى خاص على شاشة القفل)
self.addEventListener('push', (event) => {
  let data;
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  event.waitUntil(self.registration.showNotification(data.title || 'واعد', {
    body: data.body || 'لديك إشعار جديد',
    icon: '/icons/icon-192.png',
    badge: '/icons/maskable-192.png',
    tag: data.tag || 'waed',
    renotify: true,
    lang: 'ar',
    dir: 'rtl',
    data: { url: typeof data.url === 'string' && data.url.startsWith('/dashboard') ? data.url : '/dashboard' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/dashboard', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find((client) => client.url.startsWith(self.location.origin));
    if (existing) { await existing.focus(); return existing.navigate(target); }
    return self.clients.openWindow(target);
  })());
});
