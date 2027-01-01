import { useSyncExternalStore } from 'react';

/*
 * الاجتماع الجاري يعيش فوق الصفحات (LiveHost) لا داخل صفحته، فالتنقل لا يقطعه:
 * id: الاجتماع المفتوح · slot: مكانه داخل صفحته، أو null فيصبح نافذة عائمة · on: متصل الآن
 * pip: التطبيق كله مصغّر في نافذة النظام (أندرويد). native: التطبيق يتولى النافذة العائمة بدل المتصفح.
 */
let state = { id: '', slot: null, on: false, mic: false, canMic: false, title: '', pip: false, native: null };
const listeners = new Set();
const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((f) => f()); };

export const liveDock = () => state;
export const subscribeDock = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const useLiveDock = () => useSyncExternalStore(subscribeDock, liveDock);

export const openSlot = (id, slot) => set({ id, slot });
export const leaveSlot = (slot) => { if (state.slot === slot) set(state.on ? { slot: null } : { slot: null, id: '' }); };
export const closeDock = () => state.id && set({ id: '', slot: null, on: false, mic: false });
export const setPip = (pip) => set({ pip });

// أوامر من خارج الصفحة (أزرار نافذة النظام وإشعار الاجتماع): mic | leave
let command = null;
export const setLiveCommand = (f) => { command = f; };
export const liveCommand = (name) => command?.(name);
export const setNativeFloat = (native) => set({ native });

// حالة الغرفة نفسها. انتهت وهي عائمة: تختفي
export function reportLive(patch) {
  if (Object.keys(patch).every((k) => state[k] === patch[k])) return;
  set(patch.on === false && !state.slot ? { ...patch, id: '' } : patch);
}
