import { useEffect, useSyncExternalStore } from 'react';
import { getPublicSite } from './siteApi.js';

// محتوى الموقع العام لكل صفحاته: طلب واحد مبكر، وآخر نسخة تظهر فورًا من الجهاز ثم تتحدث في الخلفية.
const KEY = 'waed:public-site';
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
let state = { data: saved(), failed: false };
let pending = null;
const listeners = new Set();
const set = (next) => { state = next; listeners.forEach((fn) => fn()); };

export function loadPublicSite() {
  pending ||= getPublicSite().then((data) => {
    // نفس المحتوى: لا إعادة رسم
    if (state.failed || JSON.stringify(data) !== JSON.stringify(state.data)) set({ data, failed: false });
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* مساحة الجهاز ممتلئة: نكمل بدون حفظ */ }
  }).catch(() => { pending = null; set({ ...state, failed: true }); });
  return pending;
}

export function usePublicSite() {
  const value = useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state);
  useEffect(() => { loadPublicSite(); }, []);
  return { ...value, loading: !value.data && !value.failed };
}
