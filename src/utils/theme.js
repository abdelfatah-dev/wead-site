import { useSyncExternalStore } from 'react';

// وضع العرض للموقع العام (الرئيسية والخدمات والمبادرات)، محفوظ على جهاز الزائر. لوحة التحكم فاتحة دائمًا.
// نفس المفتاح ونفس المسارات في index.html (قبل فتح التطبيق حتى لا تومض الشاشة).
const KEY = 'waed:guest:theme';
const PUBLIC = /^\/($|services(\/|$)|initiative\/)/;
const saved = () => {
  try {
    const value = localStorage.getItem(KEY);
    // من فعّل الوضع الليلي للمصحف قبل أن يصبح للموقع كله
    return value ? value === 'dark' : localStorage.getItem('waed:guest:quran-night') === 'true';
  } catch { return false; }
};
let dark = saved();
const listeners = new Set();

export function applyTheme(pathname = window.location.pathname) {
  const on = dark && PUBLIC.test(pathname);
  if (on) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', on ? '#0f1b20' : '#0c4d61');
}

// الوضع المحفوظ على الحساب وصل من جهاز آخر
if (typeof window !== 'undefined') window.addEventListener('waed:prefs-applied', () => {
  if (saved() === dark) return;
  dark = !dark;
  applyTheme();
  listeners.forEach((fn) => fn());
});

export function toggleTheme() {
  dark = !dark;
  try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch { /* التخزين مغلق: يعمل حتى إغلاق الصفحة */ }
  window.dispatchEvent(new CustomEvent('waed:guest-write', { detail: 'theme' }));
  applyTheme();
  listeners.forEach((fn) => fn());
}

export const useDark = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => dark);
