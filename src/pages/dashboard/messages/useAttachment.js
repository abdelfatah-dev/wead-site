import { useEffect, useState } from 'react';
import { fetchAttachmentBlob } from '../../../services/api.js';

// تحميل المرفق بالتوكن وتحويله لرابط محلي (blob:). ذاكرة مؤقتة للجلسة حتى لا يُحمّل نفس الملف مرتين.
const cache = new Map();

export function loadAttachment(id) {
  if (!cache.has(id)) {
    const promise = fetchAttachmentBlob(id).then((blob) => URL.createObjectURL(blob));
    promise.catch(() => cache.delete(id));
    cache.set(id, promise);
  }
  return cache.get(id);
}

export function clearAttachmentCache() {
  for (const promise of cache.values()) promise.then((url) => URL.revokeObjectURL(url)).catch(() => {});
  cache.clear();
}

export function useAttachmentUrl(id, enabled = true) {
  const [state, setState] = useState({ id: null, url: null, error: '' });
  useEffect(() => {
    if (!id || !enabled) return undefined;
    let alive = true;
    loadAttachment(id)
      .then((url) => alive && setState({ id, url, error: '' }))
      .catch((err) => alive && setState({ id, url: null, error: err.message }));
    return () => { alive = false; };
  }, [id, enabled]);
  const ready = state.id === id;
  return { url: ready ? state.url : null, error: ready ? state.error : '', loading: Boolean(id && enabled && !ready) };
}

export function downloadUrl(url, name) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name || 'ملف';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// تسجيل الخروج أو تبديل الحساب: لا تبقى ملفات المحادثات المحمّلة في الذاكرة
if (typeof window !== 'undefined') window.addEventListener('waed:session-cleared', clearAttachmentCache);
