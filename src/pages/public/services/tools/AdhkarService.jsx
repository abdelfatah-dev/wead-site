import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, RotateCcw, Type } from 'lucide-react';
import { Btn, IconButton, Segmented } from '../../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../../components/dashboard/DialogProvider.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { ADHKAR, read, write } from '../serviceData.js';
import { ar } from '../prayerUtils.js';
import { feedback, useFeedbackPrefs } from '../feedback.js';
import FeedbackToggles from '../FeedbackToggles.jsx';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const CATS = ['الكل', ...new Set(ADHKAR.map((x) => x.cat))];
const SIZES = [22, 26, 32];

export default function AdhkarService() {
  const { confirm } = useDialogs();
  const [counts, setCounts] = useState(() => read('adhkar-counts', {}));
  const [cat, setCat] = useState('الكل');
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState(() => read('adhkar-size', 1));
  const items = ADHKAR.map((x, i) => ({ ...x, i })).filter((x) => cat === 'الكل' || x.cat === cat);
  const cur = items[Math.min(index, items.length - 1)];
  const value = counts[cur.i] || 0;
  const done = ADHKAR.filter((x, i) => (counts[i] || 0) >= x.target).length;
  const complete = value >= cur.target;
  const prefs = useFeedbackPrefs();
  // احتفال الاكتمال للذكر الذي اكتمل بهذه اللمسة فقط (لا يتكرر مع لمسات لاحقة أو عند العودة إليه)
  const [celebrate, setCelebrate] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const save = (n) => { setCounts(n); write('adhkar-counts', n); };
  const tap = () => {
    if (complete) return;
    const v = value + 1;
    save({ ...counts, [cur.i]: v });
    const done = v === cur.target;
    feedback(done ? 'complete' : 'tap', prefs);
    if (done) {
      setCelebrate(cur.i);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCelebrate(null), 2200);
    }
  };
  const go = (d) => { setCelebrate(null); setIndex((x) => Math.min(items.length - 1, Math.max(0, x + d))); };
  const reset = async () => {
    if (await confirm({ title: 'بدء جلسة جديدة؟', description: 'سيُصفّر عداد كل الأذكار في هذه الجلسة.', confirmLabel: 'بدء من جديد' })) { save({}); setIndex(0); setCelebrate(null); }
  };
  const celebrating = celebrate === cur.i;

  return (
    <>
      <ServiceHead kind="adhkar">
        <IconButton icon={Type} label="حجم الخط" onClick={() => { const n = (size + 1) % SIZES.length; setSize(n); write('adhkar-size', n); }} />
        <Btn variant="outline" icon={RotateCcw} onClick={reset}>جلسة جديدة</Btn>
      </ServiceHead>
      <div className={`${h.container} ${t.reader}`}>
        <div className={t.sessionBar}>
          <div className={t.sessionText}><strong>تقدم الجلسة</strong><span>{ar(done)} من {ar(ADHKAR.length)} مكتملة</span></div>
          <div className={t.progress} role="progressbar" aria-valuemin={0} aria-valuemax={ADHKAR.length} aria-valuenow={done} aria-label="تقدم الجلسة"><i style={{ width: `${(done / ADHKAR.length) * 100}%` }} /></div>
        </div>
        <Segmented full label="تصنيف الأذكار" value={cat} onChange={(v) => { setCat(v); setIndex(0); setCelebrate(null); }} options={CATS.map((c) => ({ value: c, label: c }))} />

        <article className={`${t.dhikr} ${complete ? t.dhikrDone : ''}`} aria-live="polite">
          <header>
            <span className={t.catChip}>{cur.cat}</span>
            <span className={t.position}>{ar(items.indexOf(cur) + 1)} / {ar(items.length)}</span>
          </header>
          <p className={t.dhikrText} style={{ fontSize: SIZES[size] }}>{cur.text}</p>
          <footer className={t.source}>المصدر: {cur.ref}</footer>
        </article>

        <div className={t.counterRow}>
          <IconButton icon={ChevronRight} label="الذكر السابق" disabled={items.indexOf(cur) === 0} onClick={() => go(-1)} />
          <button type="button" className={`${t.counterBtn} ${complete ? t.counterDone : ''} ${celebrating ? t.celebrate : ''}`} onClick={tap} aria-label={complete ? 'اكتمل هذا الذكر' : `تسبيحة، العدد ${value} من ${cur.target}`}>
            {value > 0 && !complete && <span key={value} className={t.tapPulse} aria-hidden="true" />}
            {celebrating && <span className={t.burst} aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ '--a': `${i * 45}deg` }} />)}</span>}
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" /><circle cx="60" cy="60" r="54" style={{ strokeDashoffset: 339.3 * (1 - Math.min(1, value / cur.target)) }} /></svg>
            {complete ? <Check size={40} className={t.checkIcon} aria-hidden="true" /> : value ? <strong>{ar(value)}</strong> : <span className={t.tapHint}>اضغط</span>}
            <small>{complete ? 'اكتمل' : `من ${ar(cur.target)}`}</small>
          </button>
          <IconButton icon={ChevronLeft} label="الذكر التالي" disabled={items.indexOf(cur) === items.length - 1} onClick={() => go(1)} />
        </div>
        <p className={`${t.doneNote} ${celebrating ? t.doneNoteOn : ''}`} role="status">{celebrating ? 'أحسنت، اكتمل هذا الذكر' : ''}</p>
        <FeedbackToggles prefs={prefs} />
        {complete && items.indexOf(cur) < items.length - 1 && <Btn variant="soft" onClick={() => go(1)}>الذكر التالي<ChevronLeft size={18} aria-hidden="true" /></Btn>}
      </div>
    </>
  );
}
