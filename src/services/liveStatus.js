import { useSyncExternalStore } from 'react';
import { getLiveStatus } from './liveApi.js';

/*
 * حالة WAED Live (مفعّلة أم خاملة) من الخادم: GET /api/live/status.
 * القيم: 'unknown' (قبل الرد أو عند الفشل) | 'on' | 'off'. أي قيمة غير 'on' = الميزة مخفية بالكامل.
 * تُجلب مرة لكل جلسة دخول، وتُصفّر عند تسجيل الخروج.
 */
let state = 'unknown';
let loading = null;
const listeners = new Set();
const set = (next) => { if (next !== state) { state = next; listeners.forEach((fn) => fn()); } };

export function loadLiveStatus() {
  if (state !== 'unknown' || loading) return loading;
  if (!localStorage.getItem('waed_token')) return null;
  loading = getLiveStatus()
    .then((d) => set(d?.enabled === true ? 'on' : 'off'))
    .catch(() => set('off')) // تعذر المعرفة = مخفية
    .finally(() => { loading = null; });
  return loading;
}

if (typeof window !== 'undefined') window.addEventListener('waed:session-cleared', () => { loading = null; set('unknown'); });

const subscribe = (fn) => { listeners.add(fn); loadLiveStatus(); return () => listeners.delete(fn); };
const snapshot = () => state;

// 'unknown' | 'on' | 'off'
export const useLiveStatus = () => useSyncExternalStore(subscribe, snapshot, snapshot);
export const useLiveEnabled = () => useLiveStatus() === 'on';
export const isLiveEnabled = () => state === 'on';
