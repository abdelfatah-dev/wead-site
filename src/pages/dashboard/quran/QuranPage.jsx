import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import MushafViewer from '../../../components/quran/MushafViewer.jsx';
import { ayahCount, clampPage, pageOf } from '../../../components/quran/quranIndex.js';
import { getQuranPosition, saveQuranPosition } from '../../../services/quranApi.js';
import styles from './QuranPage.module.css';
import { getReciters } from '../../../services/educationV2Api.js';
import { useAudioPlayer } from '../../../context/AudioPlayerContext.jsx';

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
  const player = useAudioPlayer();
  const [reciters, setReciters] = useState([]);
  const [edition, setEdition] = useState(() => localStorage.getItem('waed:quran:reciter') || 'ar.alafasy');
  const [repeats, setRepeats] = useState(1);
  useEffect(() => { getReciters().then(setReciters).catch(() => {}); }, []);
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
      <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',marginBottom:12}}>
        <label>القارئ <select value={edition} onChange={(e) => { setEdition(e.target.value); localStorage.setItem('waed:quran:reciter', e.target.value); }}>{reciters.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.style === 'muallim' ? 'معلم' : 'مرتل'}</option>)}</select></label>
        <label>التكرار <input type="number" min="1" max="100" value={repeats} onChange={(e) => setRepeats(Math.min(100, Math.max(1, Number(e.target.value) || 1)))} style={{width:70}} /></label>
        <button type="button" disabled={!selected} onClick={() => { const r = reciters.find((x) => x.id === edition); if (selected) player.play({ ...selected, edition, reciterName: r?.name || edition, repeats }); }}>تشغيل الآية المحددة</button>
        <small>اختر آية من المصحف ثم شغّلها. يستمر المشغل أثناء التنقل داخل المنصة.</small>
      </div>
      {start ? (
        <MushafViewer
          page={clampPage(start.page)}
          focus={deepLink?.surah ? { surah: deepLink.surah, fromAyah: deepLink.ayah, toAyah: deepLink.ayah } : null}
          selectedAyah={player.track ? { surah: player.track.surah, ayah: player.track.ayah } : selected}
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
