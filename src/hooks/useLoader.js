import { useCallback, useEffect, useState } from 'react';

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
  // يقبل قيمة أو دالة (زي setState): setData((d) => ({ ...d, ... }))
  const setData = useCallback((next) => setState((previous) => ({ ...previous, data: typeof next === 'function' ? next(previous.data) : next })), []);
  return { data: state.data, error: state.error, loading: state.key !== key, reload, setData };
}
