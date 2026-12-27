import { getStoredUser, hasSession, mustChangePassword, request } from './api.js';
import { write as save } from '../pages/public/services/storage.js';

/*
 * إعدادات الخدمات العامة وعلامات المصحف على حساب المستخدم: هي نفسها في الموقع وتطبيق الهاتف (التطبيق يستخدم هذا الملف).
 * المحفوظ على الجهاز هو المعروض دائمًا (يعمل بلا إنترنت)، والمزامنة في الخلفية: لكل مفتاح آخر تعديل يكسب، والعلامات تُدمج.
 * زائر بلا حساب، أو خادم لا يعرف الميزة: كل شيء يبقى على الجهاز كما كان.
 */
export const KEYS = [
  'quran-marks', 'quran-position', 'reciter', 'tafsir-position', 'khatma',
  'adhkar-favs', 'adhkar-text', 'adhkar-mode', 'feedback-haptics', 'feedback-sound', 'tasbeeh-text', 'tasbeeh-goal', 'tasbeeh-log',
  'prayer-city', 'prayer-method', 'prayer-asr', 'prayer-tune', 'hijri-offset', 'theme',
];
// ما يخص صاحبه: لا يبقى ظاهرًا في المتصفح بعد خروجه (قد يكون جهازًا مشتركًا)
const PERSONAL = ['quran-marks', 'quran-position', 'tafsir-position', 'khatma', 'adhkar-favs', 'tasbeeh-log'];
export const APPLIED = 'waed:prefs-applied'; // detail: المفاتيح التي تغيّرت من جهاز آخر
const META = 'waed:prefs'; // { owner, seen: { key: at }, dirty: [key], first? }
const FIELD = 'waed:guest:';
const PATH = '/auth/me/preferences';
const PUBLIC = /^\/($|services(\/|$)|initiative\/)/;
let keys = KEYS;
let personalDevice = false;
const raw = (key) => localStorage.getItem(FIELD + key);
const parse = (text) => { try { return JSON.parse(text); } catch { return text; } }; // الوضع الداكن نص بلا JSON
const local = (key) => { const v = raw(key); return v === null ? undefined : parse(v); };
const load = (name) => { try { return JSON.parse(localStorage.getItem(name)); } catch { return null; } };
const readMeta = () => ({ seen: {}, dirty: [], ...load(META) });
const writeMeta = (m) => localStorage.setItem(META, JSON.stringify(m));
const userId = () => { const u = getStoredUser(); return hasSession() && !mustChangePassword() ? String(u?._id || u?.id || '') : ''; };
// موقع الجهاز نفسه لا يخرج منه
const sendable = (key, value) => value !== undefined && !(key === 'prayer-city' && value === -1);
const put = (key, value) => { if (key === 'theme') localStorage.setItem(FIELD + key, value); else save(key, value); };

const markId = (m) => `${m.riwayah || 'hafs'}:${m.surah || 'p'}:${m.ayah || m.page}`;
export const mergeMarks = (a, b) => [...new Map([...b, ...a].map((m) => [markId(m), m])).values()].sort((x, y) => (y.at || 0) - (x.at || 0));

/*
 * قرار المزامنة لكل مفتاح (دالة صافية، لها اختبار):
 *   first = أول مزامنة لهذا الحساب على هذا الجهاز
 *   يرجع { apply: { key: value }, send: { key: value } }
 */
export function reconcile({ remote, mine, seen, dirty, first }, list = keys) {
  const apply = {}, send = {};
  for (const key of list) {
    const theirs = remote[key], own = mine[key];
    // هذا الجهاز على «موقعي الحالي»: مدينة محفوظة من جهاز آخر لا تستبدله
    if (key === 'prayer-city' && own === -1) continue;
    const edited = dirty.includes(key) && !first;
    const changed = Boolean(theirs) && (first || theirs.at !== seen[key]);
    // علامات أُضيفت هنا وهناك: لا تضيع واحدة منها
    if (key === 'quran-marks' && changed && own?.length && (first || edited)) {
      apply[key] = mergeMarks(own, theirs.value);
      if (edited || apply[key].length > theirs.value.length) send[key] = apply[key];
    } else if (edited || !theirs) { if (sendable(key, own)) send[key] = own; } else if (changed) apply[key] = theirs.value;
  }
  return { apply, send };
}

let applying = false;
function announce(changed) {
  applying = true;
  changed.forEach((key) => window.dispatchEvent(new CustomEvent('waed:guest-write', { detail: key })));
  applying = false;
  window.dispatchEvent(new CustomEvent(APPLIED, { detail: changed }));
}
// نسخة صاحب الحساب تُحفظ له وحده على الجهاز حتى يعود
function stash(meta, drop) {
  localStorage.setItem(`${META}:${meta.owner}`, JSON.stringify({ meta, values: Object.fromEntries(keys.map((k) => [k, raw(k)]).filter(([, v]) => v !== null)) }));
  drop.forEach((k) => localStorage.removeItem(FIELD + k));
}
function changeOwner(meta, owner) {
  if (meta.owner) stash(meta, keys);
  const kept = load(`${META}:${owner}`);
  const visited = meta.owner ? [] : local('quran-marks') || []; // علامات حفظها وهو خارج الحساب
  if (kept) Object.entries(kept.values).forEach(([k, v]) => localStorage.setItem(FIELD + k, v));
  const next = kept ? kept.meta : { owner, seen: {}, dirty: [], first: true };
  if (kept && visited.length) { save('quran-marks', mergeMarks(visited, local('quran-marks') || [])); next.dirty = [...new Set([...next.dirty, 'quran-marks'])]; }
  writeMeta(next);
  if (kept || meta.owner) announce(keys);
  return next;
}

let queue = Promise.resolve();
let offered = true; // الخادم يعرف الميزة
let last = 0;
async function run() {
  const owner = userId();
  if (!owner) return;
  let meta = readMeta();
  if (meta.owner !== owner) meta = changeOwner(meta, owner);
  if (!offered) return;
  const { items } = await request(PATH, { quietExpiry: !personalDevice && PUBLIC.test(window.location.pathname) });
  if (userId() !== owner) return;
  meta = readMeta(); // قد يكون المستخدم غيّر شيئًا أثناء الطلب
  const { apply, send } = reconcile({ remote: items, mine: Object.fromEntries(keys.map((k) => [k, local(k)])), seen: meta.seen, dirty: meta.dirty, first: Boolean(meta.first) });
  // المتغيّر فعلًا فقط، فلا تُعاد شاشة مفتوحة بلا سبب
  const fresh = Object.keys(apply).filter((k) => JSON.stringify(apply[k]) !== JSON.stringify(local(k)));
  fresh.forEach((k) => put(k, apply[k]));
  Object.entries(items).forEach(([k, v]) => { if (!(k in send)) meta.seen[k] = v.at; });
  writeMeta({ owner, seen: meta.seen, dirty: Object.keys(send) });
  if (fresh.length) announce(fresh);
  if (!Object.keys(send).length) return;
  const saved = await request(PATH, { method: 'PUT', body: JSON.stringify({ items: send }) });
  if (userId() !== owner) return;
  meta = readMeta();
  // ما تغيّر أثناء الإرسال يبقى للمرة القادمة
  meta.dirty = meta.dirty.filter((k) => !(k in send) || JSON.stringify(local(k)) !== JSON.stringify(send[k]));
  Object.entries(saved.items).forEach(([k, v]) => { meta.seen[k] = v.at; });
  writeMeta(meta);
}
export function syncPrefs() {
  last = Date.now();
  queue = queue.then(run).catch((e) => { if (e.status === 404) offered = false; });
  return queue;
}

let timer = 0;
function onWrite({ detail: key }) {
  if (applying || !keys.includes(key)) return;
  const meta = readMeta();
  if (!meta.owner || (userId() && meta.owner !== userId())) return;
  if (!meta.dirty.includes(key)) writeMeta({ ...meta, dirty: [...meta.dirty, key] });
  clearTimeout(timer);
  timer = setTimeout(syncPrefs, 3000);
}
function onLeave() {
  const meta = readMeta();
  if (!meta.owner) return;
  clearTimeout(timer);
  stash(meta, PERSONAL);
  writeMeta({});
  announce(PERSONAL);
}
/*
 * extra: مفاتيح إضافية يعرفها التطبيق وحده.
 * keep: هاتف شخصي، فتبقى العلامات ظاهرة بعد الخروج (المتصفح قد يكون مشتركًا).
 */
export function startPrefs({ extra = [], keep = false } = {}) {
  keys = [...KEYS, ...extra];
  personalDevice = keep;
  window.addEventListener('waed:guest-write', onWrite);
  if (!keep) window.addEventListener('waed:session-cleared', onLeave);
  window.addEventListener('online', syncPrefs);
  document.addEventListener('visibilitychange', () => {
    const waiting = readMeta().dirty.length > 0;
    if (document.visibilityState === 'hidden' ? waiting : Date.now() - last > 60000) { clearTimeout(timer); syncPrefs(); }
  });
  syncPrefs();
}
