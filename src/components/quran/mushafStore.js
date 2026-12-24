// تخزين صفحات المصحف على الجهاز: أي صفحة تُفتح مرة تبقى محفوظة وتفتح بعدها فورًا وبدون إنترنت.
// الاسم لا يبدأ بـ waed- عمدًا: الـService Worker يحذف كاشات waed- القديمة عند كل تحديث للتطبيق.
import { useSyncExternalStore } from 'react';
import { API_URL } from '../../services/api.js';
import { JUZ_COUNT, PAGE_COUNT, clampPage, juzOf, pageOfJuz, pageUrl } from './quranIndex.js';

const CACHE_NAME = 'mushaf-pages-v1.1.1';
const MEMORY_LIMIT = 12;
const PARALLEL = 4;
const PAGE_MB = 0.16; // متوسط الصفحة مضغوطة

const pad = (page) => String(clampPage(page)).padStart(3, '0');
const assetUrl = (page, extension) => `${API_URL}/quran/mushaf/pages/${pad(page)}/${extension}`;
const urlsOf = (page) => [pageUrl(clampPage(page)), assetUrl(page, 'json'), assetUrl(page, 'svg')];
const openStore = () => (globalThis.caches ? globalThis.caches.open(CACHE_NAME).catch(() => null) : Promise.resolve(null));

// محفوظ مضغوطًا (الربع تقريبًا) حيث يدعم المتصفح ذلك
async function pack(blob, type) {
  if (!globalThis.CompressionStream) return new Response(blob, { headers: { 'Content-Type': type } });
  const zipped = await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob();
  return new Response(zipped, { headers: { 'Content-Type': type, 'X-Packed': 'gzip' } });
}
async function unpack(response) {
  const type = response.headers.get('Content-Type') || '';
  if (response.headers.get('X-Packed') !== 'gzip') return new Blob([await response.arrayBuffer()], { type });
  return new Blob([await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()], { type });
}

async function readAsset(url, { keep = true } = {}) {
  const store = await openStore();
  const saved = await store?.match(url).catch(() => null);
  if (saved) {
    try { return await unpack(saved); } catch { await store.delete(url).catch(() => {}); }
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error('page');
  const type = (response.headers.get('Content-Type') || '').split(';')[0];
  const blob = new Blob([await response.arrayBuffer()], { type });
  if (store && keep) {
    // امتلاء مساحة الجهاز لا يمنع القراءة
    await pack(blob, type).then((packed) => store.put(url, packed)).then(() => true, () => false);
  }
  return blob;
}

// ===== الصفحات المفتوحة (ذاكرة صغيرة) =====
const memory = new Map();
export function loadPage(page) {
  const p = clampPage(page);
  const known = memory.get(p);
  if (known) { memory.delete(p); memory.set(p, known); return known; }
  const promise = Promise.all(urlsOf(p).map((url) => readAsset(url))).then(async ([text, polygons, svg]) => {
    markSaved(p);
    return { ...JSON.parse(await text.text()), polygons: JSON.parse(await polygons.text()), image: URL.createObjectURL(svg) };
  });
  promise.catch(() => memory.delete(p));
  memory.set(p, promise);
  if (memory.size > MEMORY_LIMIT) {
    const [oldest, value] = memory.entries().next().value;
    memory.delete(oldest);
    value.then((data) => URL.revokeObjectURL(data.image), () => {});
  }
  return promise;
}

// ===== الحفظ الكامل على الجهاز (يستمر عند التنقل داخل الموقع) =====
let state = { ready: false, saved: new Set(), job: null, error: '' };
const listeners = new Set();
const update = (patch) => { state = { ...state, ...patch }; listeners.forEach((fn) => fn()); };

function markSaved(page) {
  if (!state.ready || state.saved.has(page)) return;
  update({ saved: new Set(state.saved).add(page) });
}

let scanning = null;
function scan() {
  scanning ??= (async () => {
    const store = await openStore();
    const keys = new Set(((await store?.keys()) || []).map((request) => request.url));
    const absolute = (url) => new URL(url, window.location.href).href;
    const saved = new Set();
    for (let p = 1; p <= PAGE_COUNT; p += 1) if (urlsOf(p).every((url) => keys.has(absolute(url)))) saved.add(p);
    update({ ready: true, saved });
  })().catch(() => update({ ready: true }));
  return scanning;
}

export const juzPages = (juz) => {
  const from = pageOfJuz(juz);
  const to = juz >= JUZ_COUNT ? PAGE_COUNT : pageOfJuz(juz + 1) - 1;
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
};
export const allPages = () => Array.from({ length: PAGE_COUNT }, (_, i) => i + 1);
export const sizeText = (count) => { const mb = count * PAGE_MB; return mb < 1 ? 'أقل من 1 ميجا' : `حوالي ${Math.round(mb)} ميجا`; };

export async function savePages(pages, label) {
  if (state.job) return;
  await scan();
  const store = await openStore();
  if (!store) { update({ error: 'المتصفح ده مش بيسمح بالحفظ على الجهاز.' }); return; }
  navigator.storage?.persist?.().catch(() => {}); // نطلب ألا يحذفها المتصفح تلقائيًا
  const queue = pages.filter((p) => !state.saved.has(p));
  const job = { label, total: queue.length, done: 0, stop: false };
  let failed = 0;
  update({ job: { ...job }, error: '' });
  current = job;
  const worker = async () => {
    while (queue.length && !job.stop && failed < 5) {
      const p = queue.shift();
      try {
        for (const url of urlsOf(p)) await readAsset(url);
        if (!(await store.match(assetUrl(p, 'svg')))) { failed = 99; update({ error: 'مساحة الجهاز مش كفاية لحفظ باقي الصفحات.' }); return; }
        job.done += 1;
        markSaved(p);
        update({ job: { ...job } });
      } catch { failed += 1; queue.push(p); await new Promise((r) => { setTimeout(r, 800); }); }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  current = null;
  update({ job: null, error: state.error || (failed && queue.length && !job.stop ? 'الاتصال اتقطع. اللي اتحفظ موجود، وتقدر تكمل بعدين.' : '') });
}
let current = null;
export const stopSaving = () => { if (current) current.stop = true; };

const subscribe = (fn) => { listeners.add(fn); scan(); return () => listeners.delete(fn); };
const snapshot = () => state;
export const useMushafStore = () => useSyncExternalStore(subscribe, snapshot, snapshot);
export const juzSaved = (saved, page) => juzPages(juzOf(page)).every((p) => saved.has(p));
