import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Headphones, Maximize2, Minimize2, Minus, Plus, RefreshCw, Search, X } from 'lucide-react';
import Select from '../ui/Select.jsx';
import { loadPage } from './mushafStore.js';
import MushafSave from './MushafSave.jsx';
import {
  JUZ_COUNT, PAGE_COUNT, SURAHS, clampPage, juzOf, pageOfJuz, surahName,
} from './quranIndex.js';
import { pageOf } from './riwayatIndex.js';
import { ayahCountIn, riwayahInfo, riwayahOf } from '../../utils/riwayat.js';
import styles from './MushafViewer.module.css';

/*
 * عارض صفحات مصحف المدينة الرسمية (مجمع الملك فهد) مع مضلعات آيات موثقة.
 *   <MushafViewer page={n} focus={{ surah, fromAyah, toAyah }} selectedAyah={{ surah, ayah }}
 *     playing={{ surah, ayah, session, edition }} riwayah="hafs|shubah|warsh|qalon|douri"
 *     onAyahSelect={({ surah, ayah, page }) => …} onPageChange={(page, firstAyah) => …} compact />
 * - page: الصفحة الابتدائية/المطلوبة (تغييرها من الخارج ينقل العارض إليها).
 * - focus: مقطع يُميَّز بصريًا؛ تغييره ينقل تلقائيًا لصفحة بدايته.
 * - playing: الآية المتلوّة الآن؛ تُظلل ويقلب المصحف صفحاته معها. تقليب المستخدم بنفسه يوقف المتابعة حتى يضغط «تابع التلاوة» أو يبدأ تشغيلًا جديدًا.
 * - riwayah: ترقيم الآيات في كل الخصائص بترقيم هذه الرواية؛ تلاوة برواية أخرى لا تُظلل هنا.
 * - SVG ومضلعات الآيات تُحمّل صفحةً صفحة من خادم WAED بعد تحقق SHA-256، ثم تُحفظ على الجهاز (mushafStore).
 * - fill: يملأ ارتفاع الحاوية (لوحة البث) بدون زر ملء شاشة أو تذييل.
 */
const SCALE_KEY = 'waed:quran:scale';
const MIN_SCALE = 0.8;
const MAX_SCALE = 1.8;
const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arabicNumber = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
const readScale = () => {
  const value = Number(localStorage.getItem(SCALE_KEY));
  return value >= MIN_SCALE && value <= MAX_SCALE ? value : 1;
};

const focusKey = (focus) => (focus?.surah ? `${focus.surah}:${focus.fromAyah || 1}:${focus.toAyah || focus.fromAyah || 1}` : '');
const inFocus = (focus, s, a) => Boolean(focus?.surah) && s === Number(focus.surah)
  && a >= Number(focus.fromAyah || 1) && a <= Number(focus.toAyah || focus.fromAyah || Infinity);

export default function MushafViewer({ page = 1, focus = null, selectedAyah = null, playing: track = null, riwayah = 'hafs', onAyahSelect, onPageChange, compact = false, fill = false }) {
  const playing = track && riwayahOf(track.edition) === riwayah ? track : null;
  const initial = focus?.surah ? pageOf(focus.surah, focus.fromAyah || 1, riwayah) : clampPage(page);
  const [current, setCurrent] = useState(initial);
  // تغيّر page أو focus من الخارج ← انتقال (تعديل الحالة أثناء العرض بدل effect)
  const [external, setExternal] = useState({ page: clampPage(page), focus: focusKey(focus) });
  const nextFocus = focusKey(focus);
  if (external.focus !== nextFocus || external.page !== clampPage(page)) {
    if (nextFocus && external.focus !== nextFocus) setCurrent(pageOf(focus.surah, focus.fromAyah || 1, riwayah));
    else if (external.page !== clampPage(page)) setCurrent(clampPage(page));
    setExternal({ page: clampPage(page), focus: nextFocus });
  }

  const [wide, setWide] = useState(() => !compact && window.matchMedia?.('(min-width: 1100px)').matches);

  // متابعة التلاوة: كل آية جديدة تنقل العارض لصفحتها ما دامت المتابعة مفعلة
  const playingKey = playing ? `${playing.surah}:${playing.ayah}` : '';
  const playingPage = playing ? pageOf(playing.surah, playing.ayah, riwayah) : 0;
  const pageShown = (p) => p === current || (wide && p === current + 1);
  const [follow, setFollow] = useState({ session: null, key: '', on: !focusKey(focus) });
  if (playing && (follow.key !== playingKey || follow.session !== playing.session)) {
    const on = follow.session !== null && follow.session !== playing.session ? true : follow.on;
    setFollow({ session: playing.session, key: playingKey, on });
    if (on && !pageShown(playingPage)) setCurrent(playingPage);
  }

  const [state, setState] = useState({ key: '', pages: [], error: false });
  const [retry, setRetry] = useState(0);
  const [scale, setScale] = useState(readScale);
  const [fullscreen, setFullscreen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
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
    const key = [riwayah, ...requested].join(':');
    Promise.all(requested.map((p) => loadPage(p, riwayah))).then(
      (pages) => { if (alive) setState({ key, pages, error: false }); },
      () => { if (alive) setState({ key, pages: [], error: true }); },
    );
    // تحميل مسبق للصفحتين المجاورتين
    [current + 1, current - 1, current + 2].filter((p) => p >= 1 && p <= PAGE_COUNT).forEach((p) => loadPage(p, riwayah).catch(() => {}));
    return () => { alive = false; };
  }, [current, retry, wide, riwayah]);

  const expectedKey = [riwayah, current, ...(wide && current < PAGE_COUNT ? [current + 1] : [])].join(':');
  const pages = state.key === expectedKey ? state.pages : [];
  const data = pages[0] || null;
  const error = state.key === expectedKey && state.error;

  const goTo = (target) => {
    const p = clampPage(target);
    setCurrent(p);
    setSearchOpen(false);
    // المستخدم يتصفح بنفسه: لا نسحبه لصفحة التلاوة إلا لو رجع إليها
    setFollow((f) => ({ ...f, on: !playingPage || p === playingPage }));
  };

  // الآية المتلوّة تبقى ظاهرة على الشاشات القصيرة (فقط لو المصحف نفسه معروض أمام المستخدم)
  useEffect(() => {
    const box = textRef.current;
    const shape = follow.on && data ? box?.querySelector('[data-playing]') : null;
    if (!shape) return;
    const view = box.getBoundingClientRect(); const r = shape.getBoundingClientRect();
    if (view.bottom < 80 || view.top > window.innerHeight - 80) return;
    if (r.top < 70 || r.bottom > window.innerHeight - 130) {
      shape.scrollIntoView({ block: r.height > window.innerHeight - 220 ? 'start' : 'center', inline: 'nearest', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }, [playingKey, data, follow.on]);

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
    if (scale > 1) { touch.current = null; return; } // الصفحة مكبرة: السحب للتحريك لا للتقليب
    const dx = event.changedTouches[0].clientX - touch.current.x;
    const dy = event.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) goTo(current + (dx > 0 ? 1 : -1));
  };

  const select = (s, a, shownPage) => onAyahSelect?.({ surah: s, ayah: a, page: shownPage });

  // حدود الآيات في بيانات المصدر بصيغتين: نقاط polygon (صفحتا الفاتحة وأول البقرة) أو مسار SVG «M … Z» بإحداثيات الصفحة نفسها
  const isPath = (item) => /^\s*M/i.test(item?.polygon || '');
  const renderPage = (pageData) => (
    <article className={styles.page} key={pageData.page} aria-label={`صفحة ${pageData.page}`}>
      <div className={styles.sheet}>
        <img src={pageData.image} alt={`صفحة ${pageData.page} من مصحف المدينة برواية ${riwayahInfo(riwayah).short}`} decoding="async" draggable="false" />
        <svg className={styles.ayahLayer} viewBox={pageData.viewBox || (isPath(pageData.polygons?.[0]) ? '0 0 345 550' : '-53.3109 -198.4777 345 550')} aria-label="حدود الآيات التفاعلية">
          {(pageData.polygons || []).map((item) => {
            const focused = inFocus(focus, item.surahNumber, item.ayahNumber);
            const selected = selectedAyah?.surah === item.surahNumber && selectedAyah?.ayah === item.ayahNumber;
            const isPlaying = playing?.surah === item.surahNumber && playing?.ayah === item.ayahNumber;
            const Shape = isPath(item) ? 'path' : 'polygon';
            return <Shape key={`${item.surahNumber}:${item.ayahNumber}`} {...(Shape === 'path' ? { d: item.polygon } : { points: item.polygon })} className={`${focused ? styles.focusPolygon : ''} ${selected ? styles.selectedPolygon : ''} ${isPlaying ? styles.playingPolygon : ''}`} data-playing={isPlaying ? '' : undefined} aria-current={isPlaying ? 'true' : undefined} role={onAyahSelect ? 'button' : undefined} tabIndex={onAyahSelect ? 0 : undefined} aria-label={`${surahName(item.surahNumber)} آية ${item.ayahNumber}`} onClick={onAyahSelect ? () => select(item.surahNumber, item.ayahNumber, pageData.page) : undefined} onKeyDown={onAyahSelect ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(item.surahNumber, item.ayahNumber, pageData.page); } } : undefined} />;
          })}
        </svg>
      </div>
    </article>
  );

  const firstSurah = data?.ayahs[0]?.s;
  return (
    <div
      ref={rootRef}
      className={`${styles.viewer} ${compact ? styles.compact : ''} ${fill ? styles.fill : ''} ${fullscreen ? styles.fullscreen : ''}`}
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
          <button type="button" className={styles.iconBtn} onClick={() => zoom(-0.1)} disabled={scale <= MIN_SCALE} aria-label="تصغير الصفحة"><Minus size={18} aria-hidden="true" /></button>
          <button type="button" className={styles.iconBtn} onClick={() => zoom(0.1)} disabled={scale >= MAX_SCALE} aria-label="تكبير الصفحة"><Plus size={18} aria-hidden="true" /></button>
          <button type="button" className={styles.iconBtn} onClick={() => { setSearchOpen((v) => !v); setSaveOpen(false); }} aria-expanded={searchOpen} aria-label="بحث وانتقال">
            {searchOpen ? <X size={18} aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
          </button>
          <button type="button" className={styles.iconBtn} onClick={() => { setSaveOpen((v) => !v); setSearchOpen(false); }} aria-expanded={saveOpen} aria-label="حفظ المصحف على الجهاز">
            {saveOpen ? <X size={18} aria-hidden="true" /> : <Download size={18} aria-hidden="true" />}
          </button>
          {!fill && <button type="button" className={styles.iconBtn} onClick={toggleFullscreen} aria-label={fullscreen ? 'الخروج من ملء الشاشة' : 'ملء الشاشة'}>
            {fullscreen ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
          </button>}
        </div>
      </div>

      {playing && !follow.on && !pageShown(playingPage) && (
        <button type="button" className={styles.followBtn} onClick={() => goTo(playingPage)}>
          <Headphones size={17} aria-hidden="true" /> تابع التلاوة في صفحة {arabicNumber(playingPage)}
        </button>
      )}
      {saveOpen && <MushafSave page={current} riwayah={riwayah} />}
      {searchOpen && <SearchPanel key={riwayah} current={current} riwayah={riwayah} onGo={goTo} />}

      <div
        ref={textRef}
        className={`${styles.pageSpread} ${pages.length > 1 ? styles.twoPages : ''} ${scale > 1 ? styles.zoomed : ''}`}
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
      <p className={styles.attribution} hidden={fill}>مصحف المدينة النبوية — رواية {riwayahInfo(riwayah).label}، مجمع الملك فهد. إحداثيات الآيات: quran-svg (CC BY 4.0).</p>
    </div>
  );
}

function SearchPanel({ current, riwayah, onGo }) {
  const [surah, setSurah] = useState('');
  const [ayah, setAyah] = useState('');
  const [page, setPage] = useState('');
  const [error, setError] = useState('');
  const max = surah ? ayahCountIn(riwayah, Number(surah)) : 286;

  const goSurah = (event) => {
    event.preventDefault();
    if (!surah) { setError('اختر السورة.'); return; }
    const a = ayah === '' ? 1 : Number(ayah);
    if (!Number.isInteger(a) || a < 1 || a > max) { setError(`سورة ${surahName(Number(surah))} آياتها من 1 إلى ${max}.`); return; }
    setError('');
    onGo(pageOf(Number(surah), a, riwayah));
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
