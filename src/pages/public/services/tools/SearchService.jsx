import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, ScrollText, Search, X } from 'lucide-react';
import Select from '../../../../components/ui/Select.jsx';
import Loader from '../../../../components/ui/Loader.jsx';
import { Btn, IconButton } from '../../../../components/ui/Controls.jsx';
import { SURAHS, pageOf, surahName } from '../../../../components/quran/quranIndex.js';
import { glue, loadIndex, loadAyahs, marked, searchQuran } from '../quranSearch.js';
import ServiceHead from '../ServiceHead.jsx';
import { ar } from '../prayerUtils.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const SUGGEST = ['الصبر', 'الرحمة', 'الدعاء', 'الشكر', 'التوبة', 'الوالدين', 'يا أيها الذين آمنوا'];
const STEP = 15;

function Result({ hit, query }) {
  const [text, setText] = useState(null);
  useEffect(() => {
    let alive = true;
    loadAyahs([[hit.surah, hit.ayah]]).then(([x]) => { if (alive) setText(x); }).catch(() => {});
    return () => { alive = false; };
  }, [hit.surah, hit.ayah]);
  return (
    <li className={t.hit}>
      <header><strong>سورة {surahName(hit.surah)}</strong><span>الآية {ar(hit.ayah)} · صفحة {ar(pageOf(hit.surah, hit.ayah))}</span></header>
      {text ? <p className={t.ayahText}>{marked(glue(text), hit, query).map(([part, on], i) => (on ? <mark key={i}>{part}</mark> : <span key={i}>{part}</span>))}</p> : <Loader inline text="جاري تحميل الآية" />}
      <footer>
        <Btn as={Link} variant="soft" icon={BookOpen} to={`/services/quran?page=${pageOf(hit.surah, hit.ayah)}`}>المصحف</Btn>
        <Btn as={Link} variant="outline" icon={ScrollText} to={`/services/tafsir?surah=${hit.surah}&ayah=${hit.ayah}`}>التفسير</Btn>
      </footer>
    </li>
  );
}

// بحث نصي في القرآن كله داخل المتصفح: بلا تشكيل، ويقبل اختلاف الهمزات والتاء والياء
export default function SearchService() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(() => params.get('q') || '');
  const [surah, setSurah] = useState('');
  const [index, setIndex] = useState(null);
  const [failed, setFailed] = useState(false);
  const [limit, setLimit] = useState(STEP);
  const query = useDeferredValue(q);
  const open = () => { setFailed(false); loadIndex().then(setIndex).catch(() => setFailed(true)); };
  useEffect(() => { loadIndex().then(setIndex).catch(() => setFailed(true)); }, []);
  const hits = useMemo(() => (index ? searchQuran(index, query, Number(surah) || 0) : null), [index, query, surah]);
  const change = (v) => { setQ(v); setLimit(STEP); setParams(v.trim() ? { q: v } : {}, { replace: true, preventScrollReset: true }); };

  return (
    <>
      <ServiceHead kind="search" />
      <div className={`${h.container} ${t.stack}`}>
        <div className={t.searchRow}>
          <label className={t.searchBox}><Search size={20} aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => change(e.target.value)} placeholder="اكتب كلمة أو جزءًا من آية" aria-label="البحث في القرآن" autoComplete="off" />
            {q && <IconButton icon={X} label="مسح البحث" variant="ghost" small onClick={() => change('')} />}
          </label>
          <Select searchable aria-label="السورة" value={surah} onChange={(e) => { setSurah(e.target.value); setLimit(STEP); }}>
            <option value="">كل القرآن</option>{SURAHS.map((x, i) => <option key={x[0]} value={i + 1}>{x[0]}</option>)}
          </Select>
        </div>
        {!q.trim() && <div className={`${t.chips} ${t.wrap}`}>{SUGGEST.map((x) => <button key={x} type="button" onClick={() => change(x)}>{x}</button>)}</div>}
        {failed ? <div className={t.empty}><p>تعذر تحميل نص البحث.</p><Btn variant="outline" onClick={open}>إعادة المحاولة</Btn></div> : !index ? <Loader text="جاري تجهيز البحث" /> : hits === null || !query.trim() ? (
          <div className={t.empty}><Search size={30} aria-hidden="true" /><p>اكتب بدون تشكيل، ولا يهم شكل الهمزة أو التاء المربوطة.</p></div>
        ) : hits.length ? (
          <>
            <p className={t.count} role="status">{hits.length === 1 ? 'آية واحدة' : hits.length === 2 ? 'آيتان' : `${ar(hits.length)} ${hits.length <= 10 ? 'آيات' : 'آية'}`}</p>
            <ul className={t.hits}>{hits.slice(0, limit).map((x) => <Result key={`${x.surah}:${x.ayah}`} hit={x} query={query} />)}</ul>
            {hits.length > limit && <Btn variant="soft" large onClick={() => setLimit((n) => n + STEP)}>عرض المزيد</Btn>}
          </>
        ) : <div className={t.empty}><Search size={30} aria-hidden="true" /><p>لا توجد نتائج لهذا النص. جرّب كلمة واحدة أو احذف حرفًا.</p></div>}
        <p className={t.note}>نص البحث من <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer">مشروع تنزيل</a>. العدد هو عدد الآيات التي ورد فيها النص.</p>
      </div>
    </>
  );
}
