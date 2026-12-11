import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import MushafViewer from '../../../components/quran/MushafViewer.jsx';
import { ayahCount, clampPage, pageOf } from '../../../components/quran/quranIndex.js';
import { getQuranPosition, saveQuranPosition } from '../../../services/quranApi.js';
import styles from './QuranPage.module.css';

const LOCAL_KEY = 'waed:quran:position';
const SAVE_DELAY = 1200;

const readLocal = () => {
  try {
    const value = JSON.parse(localStorage.getItem(LOCAL_KEY));
    return value?.page ? value : null;
  } catch {
    return null;
  }
};

// رابط مباشر: ?page=12 أو ?surah=18&ayah=10
function fromSearch(params) {
  const surah = Number(params.get('surah'));
  if (Number.isInteger(surah) && surah >= 1 && surah <= 114) {
    const ayahRaw = Number(params.get('ayah'));
    const ayah = Number.isInteger(ayahRaw) && ayahRaw >= 1 && ayahRaw <= ayahCount(surah) ? ayahRaw : 1;
    return { page: pageOf(surah, ayah), surah, ayah };
  }
  const page = Number(params.get('page'));
  return Number.isInteger(page) && page >= 1 && page <= 604 ? { page } : null;
}

// المصحف الإلكتروني: يفتح على آخر موضع قراءة للمستخدم (من الخادم، أو الجهاز احتياطيًا)
export default function QuranPage() {
  const [params, setParams] = useSearchParams();
  const [deepLink] = useState(() => fromSearch(params));
  const [start, setStart] = useState(() => deepLink || null);
  const [selected, setSelected] = useState(deepLink?.surah ? { surah: deepLink.surah, ayah: deepLink.ayah } : null);
  const selectedRef = useRef(selected);
  useEffect(() => { selectedRef.current = selected; }, [selected]);
  const timer = useRef(null);
  const latest = useRef(null);

  useEffect(() => {
    if (deepLink) return undefined;
    let alive = true;
    getQuranPosition()
      .then((position) => { if (alive) setStart(position?.page ? position : readLocal() || { page: 1 }); })
      .catch(() => { if (alive) setStart(readLocal() || { page: 1 }); });
    return () => { alive = false; };
  }, [deepLink]);

  const persist = useCallback((position) => {
    latest.current = position;
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(position)); } catch { /* غير متاح */ }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      saveQuranPosition(latest.current).catch(() => {});
      latest.current = null;
    }, SAVE_DELAY);
  }, []);

  // حفظ آخر تغيير معلّق عند مغادرة الصفحة
  useEffect(() => () => {
    clearTimeout(timer.current);
    if (latest.current) saveQuranPosition(latest.current).catch(() => {});
  }, []);

  const onPageChange = useCallback((page) => {
    setParams((current) => {
      if (current.get('page') === String(page) && !current.get('surah')) return current;
      return new URLSearchParams({ page: String(page) });
    }, { replace: true });
    const current = selectedRef.current;
    const keep = current && pageOf(current.surah, current.ayah) === page ? current : null;
    if (!keep) setSelected(null);
    persist(keep ? { page, surah: keep.surah, ayah: keep.ayah } : { page });
  }, [persist, setParams]);

  const onAyahSelect = useCallback(({ surah, ayah, page }) => {
    setSelected({ surah, ayah });
    persist({ page, surah, ayah });
  }, [persist]);

  return (
    <div className={styles.wrap}>
      {start ? (
        <MushafViewer
          page={clampPage(start.page)}
          focus={deepLink?.surah ? { surah: deepLink.surah, fromAyah: deepLink.ayah, toAyah: deepLink.ayah } : null}
          selectedAyah={selected}
          onAyahSelect={onAyahSelect}
          onPageChange={onPageChange}
        />
      ) : (
        <p className={styles.loading} role="status">جاري فتح المصحف على آخر موضع قراءة…</p>
      )}
      <p className={styles.credit}>
        صفحات مصحف المدينة النبوية برواية حفص — المصدر الرسمي:{' '}
        <a href="https://qurancomplex.gov.sa/mushaf-printing/" target="_blank" rel="noopener noreferrer">مجمع الملك فهد لطباعة المصحف الشريف</a>.
        {' '}مضلعات الآيات الموثقة: <a href="https://github.com/quran-ws/quran-svg" target="_blank" rel="noopener noreferrer">quran-svg (CC BY 4.0)</a>.
        {' '}يُستخدم <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer">Tanzil</a> لفهرس البحث فقط دون تعديل الصفحة المطبوعة.
        اضغط على أي آية لتحديدها كموضع قراءتك.
      </p>
    </div>
  );
}
