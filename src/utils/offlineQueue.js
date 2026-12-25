// طابور الحفظ من غير نت للجلسة: الحضور ومتابعة الطالب بس (طلبات PUT بتتكرر من غير ضرر).
// نفس المسار بيتحفظ مرة واحدة (الأحدث بيكسب)، والحضور بيتدمج بالطالب.
// بيتبعت تلقائي أول ما النت يرجع أو التطبيق يتفتح، بنفس توكن المستخدم.
const KEY = 'waed_offline_queue_v1';
const EVENT = 'waed:offline-queue';

export const NETWORK_ERROR_TEXT = 'تعذر الاتصال بالخادم';

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const write = (items) => {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { count: items.length } }));
};

// owner: المستخدم اللي سجّل التعديل. الطابور بيتبعت بس وهو مسجّل دخول (مش بحساب حد تاني على نفس الجهاز)
export const pendingCount = (owner) => read().filter((item) => owner === undefined || item.owner === owner).length;
export const onQueueChange = (fn) => {
  const handler = (event) => fn(event.detail?.count ?? pendingCount());
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
};

export function isNetworkFailure(error) {
  return !error?.status && (typeof navigator !== 'undefined' && navigator.onLine === false || String(error?.message || '').startsWith(NETWORK_ERROR_TEXT));
}

export function enqueue({ path, body, label, owner }) {
  const items = read();
  const at = new Date().toISOString();
  const existing = items.find((item) => item.path === path && item.owner === owner);
  if (existing && path.endsWith('/attendance')) {
    const byStudent = new Map((existing.body.records || []).map((r) => [r.student, r]));
    (body.records || []).forEach((r) => byStudent.set(r.student, r));
    existing.body = { records: [...byStudent.values()] };
    existing.at = at;
  } else if (existing) {
    existing.body = body; existing.at = at; existing.label = label;
  } else {
    items.push({ path, method: 'PUT', body, label, at, owner });
  }
  write(items);
  const error = new Error('اتحفظ على الجهاز، وهيتبعت تلقائي أول ما النت يرجع.');
  error.queued = true;
  return error;
}

let flushing = null;
// send(path, options) لازم يرمي Error فيه status للرد اللي مش ناجح
export function flush(send, owner) {
  if (flushing) return flushing;
  flushing = (async () => {
    const failed = [];
    let sent = 0;
    for (;;) {
      const item = read().find((x) => x.owner === owner);
      if (!item) break;
      try {
        await send(item.path, { method: item.method, body: JSON.stringify(item.body) });
        sent += 1;
      } catch (error) {
        if (!error?.status) break; // لسه مفيش نت: نسيبه ونحاول بعدين
        failed.push({ label: item.label, message: error.message });
      }
      write(read().filter((x) => !(x.path === item.path && x.at === item.at)));
    }
    return { sent, failed, left: pendingCount(owner) };
  })().finally(() => { flushing = null; });
  return flushing;
}
