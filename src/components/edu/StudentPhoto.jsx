import { useEffect, useState } from 'react';
import { fetchStudentPhotoBlob } from '../../services/api.js';
import styles from './StudentPhoto.module.css';

// صورة الطالب المحمية (تُحمّل بالتوكن). بدون صورة: أول حرف من الاسم.
const cache = new Map();
function loadPhoto(id, version) {
  const key = `${id}:${version}`;
  if (!cache.has(key)) {
    const promise = fetchStudentPhotoBlob(id, version).then((blob) => URL.createObjectURL(blob));
    promise.catch(() => cache.delete(key));
    cache.set(key, promise);
  }
  return cache.get(key);
}
if (typeof window !== 'undefined') {
  window.addEventListener('waed:session-cleared', () => {
    for (const promise of cache.values()) promise.then((url) => URL.revokeObjectURL(url)).catch(() => {});
    cache.clear();
  });
}

export default function StudentPhoto({ id, version, name, size = 56 }) {
  const [state, setState] = useState({ key: null, url: null });
  const key = version ? `${id}:${version}` : null;
  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    loadPhoto(id, version).then((url) => alive && setState({ key, url })).catch(() => alive && setState({ key, url: null }));
    return () => { alive = false; };
  }, [id, version, key]);
  const url = state.key === key ? state.url : null;
  const style = { width: size, height: size, fontSize: Math.round(size * 0.4) };
  if (url) return <img className={styles.photo} style={style} src={url} alt={name || ''} />;
  return <span className={styles.initial} style={style} aria-hidden="true">{(name || '؟').trim().charAt(0)}</span>;
}
