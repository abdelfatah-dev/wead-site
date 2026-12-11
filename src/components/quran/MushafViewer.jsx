import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Minus, Plus, RefreshCw, Search, X } from 'lucide-react';
import Select from '../ui/Select.jsx';
import { API_URL } from '../../services/api.js';
import {
  JUZ_COUNT, PAGE_COUNT, SURAHS, ayahCount, clampPage, juzOf, pageOf, pageOfJuz, pageUrl, surahName,
} from './quranIndex.js';
import styles from './MushafViewer.module.css';

/*
 * عارض صفحات مصحف المدينة الرسمية (حفص، مجمع الملك فهد) مع مضلعات آيات موثقة.
 *   <MushafViewer page={n} focus={{ surah, fromAyah, toAyah }} selectedAyah={{ surah, ayah }}
 *     onAyahSelect={({ surah, ayah, page }) => …} onPageChange={(page, firstAyah) => …} compact />
 * - page: الصفحة الابتدائية/المطلوبة (تغييرها من الخارج ينقل العارض إليها).
 * - focus: مقطع يُميَّز بصريًا؛ تغييره ينقل تلقائيًا لصفحة بدايته.
 * - SVG ومضلعات الآيات تُحمّل صفحةً صفحة من خادم WAED بعد تحقق SHA-256.
 */
const SCALE_KEY = 'waed:quran:scale';
const MIN_SCALE = 0.8;
const MAX_SCALE = 1.8;
const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arabicNumber = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
const mushafAsset = (page, extension) => `${API_URL}/quran/mushaf/pages/${String(clampPage(page)).padStart(3, '0')}/${extension}`;

// ذاكرة صغيرة فقط: لا نحتفظ بالمصحف كاملًا في المتصفح أثناء جلسة طويلة.
const cache = new Map();
const CACHE_LIMIT = 8;
function loadPage(page) {
  const p = clampPage(page);
  if (!cache.has(p)) {
    const promise = Promise.all([fetch(pageUrl(p)), fetch(mushafAsset(p, 'json'))]).then(async ([textResponse, polygonsResponse]) => {
      if (!textResponse.ok || !polygonsResponse.ok) throw new Error('page');
      const [textData, polygons] = await Promise.all([textResponse.json(), polygonsResponse.json()]);
      return { ...textData, polygons };
    });
    promise.catch(() => cache.delete(p));
    cache.set(p, promise);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
  }
  return cache.get(p);
}

const readScale = () => {
  const value = Number(localStorage.getItem(SCALE_KEY));
  return value >= MIN_SCALE && value <= MAX_SCALE ? value : 1;
};

const focusKey = (focus) => (focus?.surah ? `${focus.surah}:${focus.fromAyah || 1}:${focus.toAyah || focus.fromAyah || 1}` : '');
const inFocus = (focus, s, a) => Boolean(focus?.surah) && s === Number(focus.surah)
  && a >= Number(focus.fromAyah || 1) && a <= Number(focus.toAyah || focus.fromAyah || ayahCount(s));

export default function MushafViewer({ page = 1, focus = null, selectedAyah = null, onAyahSelect, onPageChange, compact = false }) {
  const initial = focus?.surah ? pageOf(focus.surah, focus.fromAyah || 1) : clampPage(page);
  const [current, setCurrent] = useState(initial);
  // تغيّر page أو focus من الخارج ← انتقال (تعديل الحالة أثناء العرض بدل effect)
  const [external, setExternal] = useState({ page: clampPage(page), focus: focusKey(focus) });
  const nextFocus = focusKey(focus);
  if (external.focus !== nextFocus || external.page !== clampPage(page)) {
    if (nextFocus && external.focus !== nextFocus) setCurrent(pageOf(focus.surah, focus.fromAyah || 1));
    else if (external.page !== clampPage(page)) setCurrent(clampPage(page));
    setExternal({ page: clampPage(page), focus: nextFocus });
  }

  const [wide, setWide] = useState(() => !compact && window.matchMedia?.('(min-width: 1100px)').matches);
  const [state, setState] = useState({ key: '', pages: [], error: false });
  const [retry, setRetry] = useState(0);
  const [scale, setScale] = useState(readScale);
  const [fullscreen, setFullscreen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const rootRef = useRef(null);
  const textRef = useRef(null);
  const touch = useRef(null);

  useEffect(() => {
    if (compact || !window.matchMedia) return undefined;
    const query = window.matchMedia('(min-width: 1100px)');
    const update = () => setWide(query.matches);
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, [compact]);

  useEffect(() => {
    let alive = true;
    const requested = [current, ...(wide && current < PAGE_COUNT ? [current + 1] : [])];
    const key = requested.join(':');
    Promise.all(requested.map(loadPage)).then(
      (pages) => { if (alive) setState({ key, pages, error: false }); },
      () => { if (alive) setState({ key, pages: [], error: true }); },
    );
    // تحميل مسبق للصفحتين المجاورتين
    [current - 1, current + 1].filter((p) => p >= 1 && p <= PAGE_COUNT).forEach((p) => loadPage(p).catch(() => {}));
    return () => { alive = false; };
  }, [current, retry, wide]);

  const expectedKey = [current, ...(wide && current < PAGE_COUNT ? [current + 1] : [])].join(':');
  const pages = state.key === expectedKey ? state.pages : [];
  const data = pages[0] || null;
  const error = state.key === expectedKey && state.error;

  const goTo = useCallback((target) => {
    const p = clampPage(target);
    setCurrent(p);
    setSearchOpen(false);
  }, []);

  useEffect(() => {
    if (data) onPageChange?.(data.page, data.ayahs[0] ? { surah: data.ayahs[0].s, ayah: data.ayahs[0].a } : null);
    // onPageChange مقصود خارج الاعتماديات: نبلغ عند تغيّر الصفحة المعروضة فقط
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const zoom = (delta) => setScale((value) => {
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round((value + delta) * 10) / 10));
    try { localStorage.setItem(SCALE_KEY, String(next)); } catch { /* غير متاح */ }
    return next;
  });

  // ملء الشاشة: Fullscreen API، أو طبقة ثابتة تغطي الشاشة (iOS Safari على الآيفون لا يدعم الـAPI للعناصر)
  useEffect(() => {
    const onChange = () => { if (!document.fullscreenElement) setFullscreen(false); };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  useEffect(() => {
    if (!fullscreen) return undefined;
    const onKey = (event) => { if (event.key === 'Escape' && !document.fullscreenElement) setFullscreen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);
  const toggleFullscreen = async () => {
    if (fullscreen) {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      setFullscreen(false);
      return;
    }
    if (document.fullscreenEnabled && rootRef.current?.requestFullscreen) {
      try { await rootRef.current.requestFullscreen(); } catch { /* الطبقة الثابتة تكفي */ }
    }
    setFullscreen(true);
  };

  const onKeyDown = (event) => {
    if (event.target.closest('input, [role="combobox"], [role="listbox"]')) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(current + 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); goTo(current - 1); }
  };
  // السحب: لليمين ← الصفحة التالية (اتجاه تقليب المصحف)، لليسار ← السابقة
  const onTouchStart = (event) => { touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; };
  const onTouchEnd = (event) => {
    if (!touch.current) return;
    const dx = event.changedTouches[0].clientX - touch.current.x;
    const dy = event.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) goTo(current + (dx > 0 ? 1 : -1));
  };

  const select = (s, a, shownPage) => onAyahSelect?.({ surah: s, ayah: a, page: shownPage });

  const renderPage = (pageData) => (
    <article className={styles.page} key={pageData.page} aria-label={`صفحة ${pageData.page}`}>
      <div className={styles.sheet}>
        <img src={mushafAsset(pageData.page, 'svg')} alt={`صفحة ${pageData.page} من مصحف المدينة برواية حفص`} loading="lazy" decoding="async" draggable="false" />
        <svg className={styles.ayahLayer} viewBox="-53.3109 -198.4777 345 550" aria-label="حدود الآيات التفاعلية">
          {(pageData.polygons || []).map((item) => {
            const focused = inFocus(focus, item.surahNumber, item.ayahNumber);
            const selected = selectedAyah?.surah === item.surahNumber && selectedAyah?.ayah === item.ayahNumber;
            return <polygon key={`${item.surahNumber}:${item.ayahNumber}`} points={item.polygon} className={`${focused ? styles.focusPolygon : ''} ${selected ? styles.selectedPolygon : ''}`} role={onAyahSelect ? 'button' : undefined} tabIndex={onAyahSelect ? 0 : undefined} aria-label={`${surahName(item.surahNumber)} آية ${item.ayahNumber}`} onClick={onAyahSelect ? () => select(item.surahNumber, item.ayahNumber, pageData.page) : undefined} onKeyDown={onAyahSelect ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(item.surahNumber, item.ayahNumber, pageData.page); } } : undefined} />;
          })}
        </svg>
      </div>
    </article>
  );

  const firstSurah = data?.ayahs[0]?.s;
  return (
    <div
      ref={rootRef}
      className={`${styles.viewer} ${compact ? styles.compact : ''} ${fullscreen ? styles.fullscreen : ''}`}
      onKeyDown={onKeyDown}
    >
      <div className={styles.toolbar}>
        <div className={styles.nav}>
          <button type="button" className={styles.iconBtn} onClick={() => goTo(current - 1)} disabled={current <= 1} aria-label="الصفحة السابقة">
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          <span className={styles.where} aria-live="polite">
            <strong>صفحة {arabicNumber(current)}</strong>
            <small>{firstSurah ? `${surahName(firstSurah)} · ` : ''}الجزء {arabicNumber(data?.juz || juzOf(current))}</small>
          </span>
          <button type="button" className={styles.iconBtn} onClick={() => goTo(current + 1)} disabled={current >= PAGE_COUNT} aria-label="الصفحة التالية">
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
        </div>
        <div className={styles.tools}>
          <button type="button" className={styles.iconBtn} onClick={() => zoom(-0.1)} disabled={scale <= MIN_SCALE} aria-label="تصغير الخط"><Minus size={18} aria-hidden="true" /></button>
          <button type="button" className={styles.iconBtn} onClick={() => zoom(0.1)} disabled={scale >= MAX_SCALE} aria-label="تكبير الخط"><Plus size={18} aria-hidden="true" /></button>
          <button type="button" className={styles.iconBtn} onClick={() => setSearchOpen((v) => !v)} aria-expanded={searchOpen} aria-label="بحث وانتقال">
            {searchOpen ? <X size={18} aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
          </button>
          <button type="button" className={styles.iconBtn} onClick={toggleFullscreen} aria-label={fullscreen ? 'الخروج من ملء الشاشة' : 'ملء الشاشة'}>
            {fullscreen ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {searchOpen && <SearchPanel current={current} onGo={goTo} />}

      <div
        ref={textRef}
        className={`${styles.pageSpread} ${pages.length > 1 ? styles.twoPages : ''}`}
        style={{ '--quran-scale': scale }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        lang="ar"
        dir="rtl"
      >
        {pages.map(renderPage)}
        {!data && !error && <p className={styles.state} role="status"><span className={styles.spinner} aria-hidden="true" />جاري تحميل الصفحة…</p>}
        {error && (
          <div className={styles.state} role="alert">
            <p>تعذر تحميل الصفحة. تأكد من اتصالك بالإنترنت.</p>
            <button type="button" className={styles.retry} onClick={() => setRetry((n) => n + 1)}><RefreshCw size={16} aria-hidden="true" />إعادة المحاولة</button>
          </div>
        )}
      </div>
      <p className={styles.attribution}>مصحف المدينة النبوية — رواية حفص، مجمع الملك فهد. إحداثيات الآيات: quran-svg (CC BY 4.0).</p>
    </div>
  );
}

function SearchPanel({ current, onGo }) {
  const [surah, setSurah] = useState('');
  const [ayah, setAyah] = useState('');
  const [page, setPage] = useState('');
  const [error, setError] = useState('');
  const max = surah ? ayahCount(Number(surah)) : 286;

  const goSurah = (event) => {
    event.preventDefault();
    if (!surah) { setError('اختر السورة.'); return; }
    const a = ayah === '' ? 1 : Number(ayah);
    if (!Number.isInteger(a) || a < 1 || a > max) { setError(`سورة ${surahName(Number(surah))} آياتها من 1 إلى ${max}.`); return; }
    setError('');
    onGo(pageOf(Number(surah), a));
  };
  const goPage = (event) => {
    event.preventDefault();
    const p = Number(page);
    if (!Number.isInteger(p) || p < 1 || p > PAGE_COUNT) { setError(`رقم الصفحة من 1 إلى ${PAGE_COUNT}.`); return; }
    setError('');
    onGo(p);
  };

  return (
    <div className={styles.search}>
      <form className={styles.searchRow} onSubmit={goSurah}>
        <label className={styles.field}>
          السورة
          <Select value={surah} onChange={(e) => { setSurah(e.target.value); setAyah(''); setError(''); }} aria-label="السورة">
            <option value="">اختر السورة</option>
            {SURAHS.map(([name], index) => <option key={name} value={index + 1}>{index + 1}. {name}</option>)}
          </Select>
        </label>
        <label className={`${styles.field} ${styles.narrow}`}>
          الآية
          <input type="number" inputMode="numeric" min={1} max={max} value={ayah} placeholder="1" onChange={(e) => setAyah(e.target.value)} />
        </label>
        <button type="submit" className={styles.go}>انتقال</button>
      </form>
      <div className={styles.searchRow}>
        <label className={styles.field}>
          الجزء
          <Select value={String(juzOf(current))} onChange={(e) => onGo(pageOfJuz(Number(e.target.value)))} aria-label="الجزء">
            {Array.from({ length: JUZ_COUNT }, (_, i) => <option key={i + 1} value={i + 1}>الجزء {i + 1}</option>)}
          </Select>
        </label>
        <form className={styles.pageForm} onSubmit={goPage}>
          <label className={`${styles.field} ${styles.narrow}`}>
            الصفحة
            <input type="number" inputMode="numeric" min={1} max={PAGE_COUNT} value={page} placeholder={String(current)} onChange={(e) => setPage(e.target.value)} />
          </label>
          <button type="submit" className={styles.go}>انتقال</button>
        </form>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
}
