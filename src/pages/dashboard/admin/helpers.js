import { useCallback, useEffect, useState } from 'react';

export const GENDER_LABELS = { male: 'ذكر', female: 'أنثى' };
export const GENDER_OPTIONS = [['male', 'ذكر'], ['female', 'أنثى']];
export const ACTIVE_OPTIONS = [['true', 'نشط'], ['false', 'متوقف']];

// yyyy-mm-dd بالتوقيت المحلي لحقول <input type="date">
export function toInputDate(value) {
  if (!value) return '';
  const date = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * تحميل بيانات من الـAPI. loading = آخر نتيجة مش بتاعة الطلب الحالي،
 * والبيانات القديمة بتفضل ظاهرة لحد ما الجديدة توصل.
 */
export function useLoader(loader, deps) {
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([...deps, version]);
  const [state, setState] = useState({ key: null, data: null, error: '' });

  useEffect(() => {
    let active = true;
    loader()
      .then((data) => active && setState({ key, data, error: '' }))
      .catch((error) => active && setState({ key, data: null, error: error.message }));
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((data) => setState((previous) => ({ ...previous, data })), []);
  return { data: state.data, error: state.error, loading: state.key !== key, reload, setData };
}
