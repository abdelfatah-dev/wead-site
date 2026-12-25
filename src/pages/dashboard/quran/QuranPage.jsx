import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import MushafViewer from '../../../components/quran/MushafViewer.jsx';
import { ayahCount, clampPage } from '../../../components/quran/quranIndex.js';
import { pageOf } from '../../../components/quran/riwayatIndex.js';
import { riwayahInfo, riwayahOf } from '../../../utils/riwayat.js';
import { getQuranPosition, saveQuranPosition } from '../../../services/quranApi.js';
import styles from './QuranPage.module.css';
import AyahPlayBar from '../../../components/quran/AyahPlayBar.jsx';
import { DEFAULT_RECITER, useMushafEdition } from '../../../components/quran/reciters.js';
import { useAudioPlayer } from '../../../context/AudioPlayerContext.jsx';
import Loader from '../../../components/ui/Loader.jsx';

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
  const [params, setParams] = useSearchParams();
  const [deepLink] = useState(() => fromSearch(params));
  // الروابط المباشرة لآية بترقيم حفص: تفتح مصحف حفص حتى لو المحفوظ رواية أخرى
  const [edition, setEdition] = useMushafEdition(() => {
    const saved = localStorage.getItem('waed:quran:reciter') || DEFAULT_RECITER.id;
    return deepLink?.surah && riwayahOf(saved) !== 'hafs' ? DEFAULT_RECITER.id : saved;
  }, player.track, Boolean(deepLink?.surah));
  const riwayah = riwayahOf(edition);
  const [start, setStart] = useState(() => deepLink || null);
  // التحديد يخص الرواية التي حُدد فيها (الترقيم يختلف)
  const [picked, setSelected] = useState(deepLink?.surah ? { surah: deepLink.surah, ayah: deepLink.ayah, riwayah: 'hafs' } : null);
  const selected = picked?.riwayah === riwayah ? picked : null;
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
    const keep = current && pageOf(current.surah, current.ayah, current.riwayah) === page ? current : null;
    if (!keep) setSelected(null);
    // الموضع المحفوظ على الحساب بترقيم حفص؛ لغيرها نحفظ الصفحة فقط (الصفحات متوافقة بين الروايات)
    persist(keep?.riwayah === 'hafs' ? { page, surah: keep.surah, ayah: keep.ayah } : { page });
  }, [persist, setParams]);

  const onAyahSelect = useCallback(({ surah, ayah, page }) => {
    setSelected({ surah, ayah, riwayah });
    persist(riwayah === 'hafs' ? { page, surah, ayah } : { page });
  }, [persist, riwayah]);

  return (
    <div className={styles.wrap}>
      <AyahPlayBar
        selected={selected}
        edition={edition}
        onEditionChange={(value) => { setEdition(value); localStorage.setItem('waed:quran:reciter', value); }}
      />
      {start ? (
        <MushafViewer
          page={clampPage(start.page)}
          riwayah={riwayah}
          focus={deepLink?.surah && riwayah === 'hafs' ? { surah: deepLink.surah, fromAyah: deepLink.ayah, toAyah: deepLink.ayah } : null}
          selectedAyah={selected}
          playing={player.track}
          onAyahSelect={onAyahSelect}
          onPageChange={onPageChange}
        />
      ) : (
        <Loader page text="جاري فتح المصحف على آخر موضع قراءة" />
      )}
      <details className={styles.credit}>
        <summary>مصدر المصحف والتلاوات</summary>
        <p>
          صفحات مصحف المدينة النبوية برواية {riwayahInfo(riwayah).label} — المصدر الرسمي:{' '}
          <a href="https://qurancomplex.gov.sa/mushaf-printing/" target="_blank" rel="noopener noreferrer">مجمع الملك فهد لطباعة المصحف الشريف</a>.
          {' '}مضلعات الآيات الموثقة: <a href="https://github.com/quran-ws/quran-svg" target="_blank" rel="noopener noreferrer">quran-svg (CC BY 4.0)</a>.
          {' '}يُستخدم <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer">Tanzil</a> لفهرس البحث فقط دون تعديل الصفحة المطبوعة.
          {' '}التلاوات وتوقيت الآيات من <a href="https://www.mp3quran.net/ar" target="_blank" rel="noopener noreferrer">mp3quran.net</a>، ويستمر المشغل أثناء التنقل داخل المنصة.
        </p>
      </details>
    </div>
  );
}
