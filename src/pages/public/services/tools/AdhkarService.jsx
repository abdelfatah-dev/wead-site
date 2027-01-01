import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight, BookOpen, Check, ChevronLeft, Copy, HandHeart, Heart, HeartPulse, House, List, MoonStar, Mountain, Plane, RotateCcw, Search, Sparkles, Sun, Sunrise, Sunset, Target, Type, Umbrella, Users, Utensils, Waves, X,
} from 'lucide-react';
import Loader from '../../../../components/ui/Loader.jsx';
import { Btn, IconButton, Segmented } from '../../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../../components/dashboard/DialogProvider.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { read, today, write } from '../storage.js';
import { ar } from '../prayerUtils.js';
import { feedback, useFeedbackPrefs } from '../feedback.js';
import FeedbackToggles from '../FeedbackToggles.jsx';
import { normalize } from '../quranSearch.js';
import { suggestedGroup } from '../adhkarTime.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';
import a from './adhkar.module.css';

const SIZES = [19, 22, 26, 31];
const ICONS = {
  morning: Sunrise, evening: Sunset, 'after-prayer': HandHeart, sleep: MoonStar, 'quran-duas': BookOpen, salah: Sun, istikhara: Sparkles, home: House, relief: Waves,
  sick: HeartPulse, food: Utensils, family: Heart, travel: Plane, weather: Umbrella, hajj: Mountain, people: Users, istighfar: RotateCcw,
};
const DAILY = ['morning', 'evening', 'after-prayer', 'sleep'];

// الملف كبير نسبيًا، فيُحمَّل عند فتح الخدمة فقط
let source = null;
const load = () => (source ||= import('../data/adhkar.json').then((m) => m.default.map((g) => ({
  ...g,
  items: g.chapters.flatMap((c, ci) => c.items.map((x, i) => ({ ...x, id: `${g.id}:${ci}:${i}`, group: g.id, chapter: c.t, plain: normalize(`${c.t} ${x.x}`) }))),
}))).catch((error) => { source = null; throw error; }));

const countText = (n) => (n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتان' : `${ar(n)} ${n <= 10 ? 'مرات' : 'مرة'}`);

// الآية داخل الذكر بخط المصحف
const Dhikr = ({ text }) => text.split(/(﴿[^﴾]*﴾)/).map((part, i) => (part.startsWith('﴿') ? <span key={i} className={a.ayah}>{part}</span> : part));

function DhikrCard({ item, value, onTap, size, fav, onFav, celebrate, focus }) {
  const { toast } = useDialogs();
  const complete = value >= item.n;
  const copy = () => navigator.clipboard?.writeText(`${item.x}\n(${item.r})`).then(() => toast('نُسخ الذكر')).catch(() => {});
  return (
    <article className={`${a.card} ${complete ? a.done : ''} ${focus ? a.focus : ''}`}>
      <p className={`${a.text} ${item.q || (!item.x.includes('﴿') && item.x.includes('ٱ')) ? a.quran : ''}`} style={{ '--dhikr-size': `${SIZES[size] + (focus ? 3 : 0)}px` }}><Dhikr text={item.x} /></p>
      {item.f && <p className={a.virtue}>{item.f}</p>}
      <p className={a.source}>{item.r}</p>
      <div className={a.bar}>
        <button type="button" className={`${a.count} ${celebrate ? a.pop : ''}`} onClick={onTap} disabled={complete} aria-label={complete ? 'اكتمل هذا الذكر' : `عدّ الذكر، ${value} من ${item.n}`}>
          <i style={{ width: `${Math.min(1, value / item.n) * 100}%` }} aria-hidden="true" />
          {complete ? <><Check size={20} aria-hidden="true" /><span>تم</span></> : <span>{value ? `${ar(value)} من ${ar(item.n)}` : countText(item.n)}</span>}
        </button>
        <IconButton icon={Heart} label={fav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'} aria-pressed={fav} className={fav ? a.faved : ''} onClick={onFav} />
        <IconButton icon={Copy} label="نسخ الذكر" onClick={copy} />
      </div>
    </article>
  );
}

export default function AdhkarService() {
  const { confirm } = useDialogs();
  const [params, setParams] = useSearchParams();
  const [groups, setGroups] = useState(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  // العدّ يومي: يبدأ من جديد مع كل يوم
  const [counts, setCounts] = useState(() => { const s = read('adhkar-day', null); return s?.day === today() ? s.counts : {}; });
  const [favs, setFavs] = useState(() => read('adhkar-favs', []));
  const [size, setSize] = useState(() => read('adhkar-text', 1));
  const [mode, setMode] = useState(() => read('adhkar-mode', 'list'));
  const [index, setIndex] = useState(0);
  const [celebrate, setCelebrate] = useState(null);
  const prefs = useFeedbackPrefs();
  const timer = useRef(null);
  const start = () => { setFailed(false); load().then(setGroups).catch(() => setFailed(true)); };
  useEffect(() => { load().then(setGroups).catch(() => setFailed(true)); return () => clearTimeout(timer.current); }, []);

  const gid = params.get('g');
  const all = useMemo(() => (groups || []).flatMap((g) => g.items), [groups]);
  const group = groups?.find((g) => g.id === gid) || (gid === 'favs' && groups ? { id: 'favs', title: 'المفضلة', items: all.filter((x) => favs.includes(x.id)) } : null);
  const needle = normalize(q);
  const found = needle.length > 1 ? all.filter((x) => x.plain.includes(needle)).slice(0, 40) : null;
  const suggested = groups?.find((g) => g.id === suggestedGroup(new Date().getHours()));
  const doneIn = (items) => items.filter((x) => (counts[x.id] || 0) >= x.n).length;

  const go = (id) => { setIndex(0); setQ(''); setParams(id ? { g: id } : {}); window.scrollTo({ top: 0 }); };
  const save = (next) => { setCounts(next); write('adhkar-day', { day: today(), counts: next }); };
  const tap = (item) => {
    const v = (counts[item.id] || 0) + 1;
    if (v > item.n) return;
    save({ ...counts, [item.id]: v });
    feedback(v === item.n ? 'complete' : 'tap', prefs);
    if (v === item.n) {
      setCelebrate(item.id);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setCelebrate(null);
        // في وضع التركيز ننتقل وحدنا للذكر التالي
        if (mode === 'focus' && group) setIndex((i) => Math.min(group.items.length - 1, i + 1));
      }, 700);
    }
  };
  const toggleFav = (id) => { const next = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id]; setFavs(next); write('adhkar-favs', next); };
  const reset = async () => {
    if (await confirm({ title: 'بدء من جديد؟', description: `سيُصفّر عداد «${group.title}» لليوم.`, confirmLabel: 'تصفير' })) {
      const ids = new Set(group.items.map((x) => x.id));
      save(Object.fromEntries(Object.entries(counts).filter(([k]) => !ids.has(k)))); setIndex(0);
    }
  };
  const card = (x, focus) => <DhikrCard key={x.id} item={x} focus={focus} value={counts[x.id] || 0} size={size} fav={favs.includes(x.id)} celebrate={celebrate === x.id} onTap={() => tap(x)} onFav={() => toggleFav(x.id)} />;
  const tile = (g) => {
    const Icon = ICONS[g.id] || List;
    const done = doneIn(g.items);
    return (
      <li key={g.id}><button type="button" onClick={() => go(g.id)}>
        <span className={a.tileIcon}><Icon size={22} aria-hidden="true" /></span>
        <span><strong>{g.title}</strong><small>{done ? `${ar(done)} من ${ar(g.items.length)}` : `${ar(g.items.length)} ${g.items.length > 2 && g.items.length < 11 ? 'أذكار' : 'ذكرًا'}`}</small></span>
        {done > 0 && done === g.items.length && <Check size={20} className={a.tileDone} aria-label="مكتملة اليوم" />}
      </button></li>
    );
  };

  return (
    <>
      <ServiceHead kind="adhkar"><IconButton icon={Type} label="حجم الخط" onClick={() => { const n = (size + 1) % SIZES.length; setSize(n); write('adhkar-text', n); }} /></ServiceHead>
      <div className={`${h.container} ${t.stack}`}>
        {failed && <div className={t.empty}><p>تعذر تحميل الأذكار.</p><Btn variant="outline" onClick={start}>إعادة المحاولة</Btn></div>}
        {!groups && !failed && <Loader text="جاري تحميل الأذكار" />}

        {groups && !group && (
          <>
            <label className={t.searchBox}><Search size={20} aria-hidden="true" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن ذكر أو دعاء أو موقف" aria-label="البحث في الأذكار" autoComplete="off" />
              {q && <IconButton icon={X} label="مسح البحث" variant="ghost" small onClick={() => setQ('')} />}
            </label>
            {found ? (found.length ? <div className={a.list}>{found.map((x) => <div key={x.id}><p className={a.chapter}>{x.chapter}</p>{card(x)}</div>)}</div> : <div className={t.empty}><Search size={30} aria-hidden="true" /><p>لا توجد نتائج. جرّب كلمة أخرى مثل: سفر، مريض، استخارة.</p></div>) : (
              <>
                {suggested && (
                  <button type="button" className={a.now} onClick={() => go(suggested.id)}>
                    {(() => { const Icon = ICONS[suggested.id]; return <Icon size={30} aria-hidden="true" />; })()}
                    <span><small>المناسب الآن</small><strong>{suggested.title}</strong><span>{doneIn(suggested.items) ? `أتممت ${ar(doneIn(suggested.items))} من ${ar(suggested.items.length)}` : `${ar(suggested.items.length)} ذكرًا`}</span></span>
                    <ChevronLeft size={22} aria-hidden="true" />
                  </button>
                )}
                <section><h2 className={a.head}>أذكار اليوم والليلة</h2><ul className={a.tiles}>{groups.filter((g) => DAILY.includes(g.id)).map(tile)}</ul></section>
                <section><h2 className={a.head}>أدعية وأذكار المواقف</h2><ul className={a.tiles}>{favs.length > 0 && tile({ id: 'favs', title: 'المفضلة', items: all.filter((x) => favs.includes(x.id)) })}{groups.filter((g) => !DAILY.includes(g.id)).map(tile)}</ul></section>
              </>
            )}
          </>
        )}

        {group && (
          <>
            <div className={a.toolbar}>
              <Btn variant="outline" icon={ArrowRight} onClick={() => go(null)}>كل الأذكار</Btn>
              <Segmented label="طريقة العرض" value={mode} onChange={(v) => { setMode(v); write('adhkar-mode', v); setIndex(0); }} options={[{ value: 'list', label: 'قائمة', icon: List }, { value: 'focus', label: 'واحد واحد', icon: Target }]} />
            </div>
            <div className={a.progressHead}>
              <h2>{group.title}</h2>
              <span>{ar(doneIn(group.items))} من {ar(group.items.length)}</span>
              <div className={t.progress} role="progressbar" aria-valuemin={0} aria-valuemax={group.items.length} aria-valuenow={doneIn(group.items)} aria-label="تقدم اليوم"><i style={{ width: `${(doneIn(group.items) / Math.max(1, group.items.length)) * 100}%` }} /></div>
            </div>
            {!group.items.length && <div className={t.empty}><Heart size={28} aria-hidden="true" /><p>اضغط القلب عند أي ذكر ليظهر هنا.</p></div>}
            {mode === 'focus' && group.items.length > 0 ? (
              <>
                {group.chapters?.length > 1 && <p className={a.chapter}>{group.items[Math.min(index, group.items.length - 1)].chapter}</p>}
                {card(group.items[Math.min(index, group.items.length - 1)], true)}
                <div className={a.pager}>
                  <Btn variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>السابق</Btn>
                  <span>{ar(Math.min(index, group.items.length - 1) + 1)} / {ar(group.items.length)}</span>
                  <Btn variant="outline" disabled={index >= group.items.length - 1} onClick={() => setIndex(index + 1)}>التالي</Btn>
                </div>
              </>
            ) : (
              <div className={a.list}>
                {group.items.map((x, i) => (
                  <div key={x.id}>
                    {(group.id === 'favs' || group.chapters?.length > 1) && x.chapter !== group.items[i - 1]?.chapter && <h3 className={a.chapter}>{x.chapter}</h3>}
                    {card(x)}
                  </div>
                ))}
              </div>
            )}
            <FeedbackToggles prefs={prefs} />
            {doneIn(group.items) > 0 && <div className={a.center}><Btn variant="ghost" icon={RotateCcw} onClick={reset}>تصفير عداد اليوم</Btn></div>}
          </>
        )}
        <p className={t.note}>النصوص والتخريج من «حصن المسلم» للشيخ سعيد بن علي بن وهف القحطاني، وآيات الأدعية من نص المصحف. العداد يبدأ من جديد كل يوم.</p>
      </div>
    </>
  );
}
