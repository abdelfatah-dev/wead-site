import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import Select from '../../../../components/ui/Select.jsx';
import { CalendarCheck2, ChevronLeft, ChevronRight, Settings2 } from 'lucide-react';
import { Btn, Field, IconButton, Sheet, Stepper } from '../../../../components/ui/Controls.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { hijriText, read, write } from '../serviceData.js';
import { ar } from '../prayerUtils.js';
import { MONTHS, hijriParts, toGregorian, upcoming } from '../hijri.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

// تقويم ميلادي بأيام هجرية (أم القرى في المتصفح + تصحيح محلي اختياري) — نفس hijriText المعتمدة
const HIJRI = 'ar-SA-u-ca-islamic-umalqura';
const hDay = new Intl.DateTimeFormat(`${HIJRI}-nu-arab`, { day: 'numeric' });
const hMonth = new Intl.DateTimeFormat(HIJRI, { month: 'long', year: 'numeric' });
const hMonthOnly = new Intl.DateTimeFormat(HIJRI, { month: 'long' });
const gMonth = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' });
const gFull = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'full' });
const WEEK = [['السبت', 'سبت'], ['الأحد', 'أحد'], ['الاثنين', 'اثنين'], ['الثلاثاء', 'ثلاثاء'], ['الأربعاء', 'أربعاء'], ['الخميس', 'خميس'], ['الجمعة', 'جمعة']];
const shift = (d, offset) => { const x = new Date(d); x.setDate(x.getDate() + offset); return x; };
const same = (a, b) => a.toDateString() === b.toDateString();

const dayWord = (n) => (n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : n === 2 ? 'بعد يومين' : `بعد ${ar(n)} ${n <= 10 ? 'أيام' : 'يومًا'}`);
const gShort = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function Converter({ offset, onPick }) {
  const [h1, setH1] = useState(() => hijriParts(new Date(), offset));
  const result = toGregorian(h1, offset);
  return (
    <section className={t.panel} aria-labelledby="hijri-convert">
      <h2 id="hijri-convert" className={t.panelTitle}><ArrowLeftRight size={18} aria-hidden="true" /> من هجري إلى ميلادي</h2>
      <div className={t.trio}>
        <Field label="اليوم"><Select aria-label="اليوم الهجري" value={h1.d} onChange={(e) => setH1({ ...h1, d: Number(e.target.value) })}>{Array.from({ length: 30 }, (_, i) => <option key={i} value={i + 1}>{ar(i + 1)}</option>)}</Select></Field>
        <Field label="الشهر"><Select aria-label="الشهر الهجري" value={h1.m} onChange={(e) => setH1({ ...h1, m: Number(e.target.value) })}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select></Field>
        <Field label="السنة"><Stepper label="السنة الهجرية" min={1356} max={1500} value={h1.y} onChange={(y) => setH1({ ...h1, y: Number(y) })} /></Field>
      </div>
      {result ? <p className={t.convertResult}><strong>{gShort.format(result)}</strong><Btn variant="soft" onClick={() => onPick(result)}>عرضه في التقويم</Btn></p> : <p className={t.warn}>هذا الشهر ٢٩ يومًا في تقويم أم القرى.</p>}
    </section>
  );
}

export default function HijriService() {
  const [offset, setOffset] = useState(() => read('hijri-offset', 0));
  const today = useMemo(() => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; }, []);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1, 12));
  const [picked, setPicked] = useState(today);
  const [settings, setSettings] = useState(false);

  const cells = useMemo(() => {
    const first = new Date(month);
    const lead = (first.getDay() + 1) % 7; // الأسبوع يبدأ السبت
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1, 12))];
  }, [month]);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0, 12);
  const hFirst = shift(month, offset), hLast = shift(last, offset);
  const hijriSpan = hMonthOnly.format(hFirst) === hMonthOnly.format(hLast) ? hMonth.format(hLast) : `${hMonthOnly.format(hFirst)} – ${hMonth.format(hLast)}`;
  const events = useMemo(() => upcoming(today, offset, 7), [today, offset]);
  const jump = (d) => { setPicked(d); setMonth(new Date(d.getFullYear(), d.getMonth(), 1, 12)); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const move = (d) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + d, 1, 12));

  return (
    <>
      <ServiceHead kind="hijri">
        <Btn variant="outline" icon={Settings2} onClick={() => setSettings(true)}>تصحيح التاريخ</Btn>
      </ServiceHead>
      <div className={`${h.container} ${t.split} ${t.splitCal}`}>
        <section className={t.dateCard} aria-live="polite">
          <p className={t.kickerLight}>{same(picked, today) ? 'اليوم' : 'التاريخ المحدد'}</p>
          <h2>{hijriText(picked, offset)}</h2>
          <p className={t.dateG}>{gFull.format(picked)}</p>
          {!same(picked, today) && <Btn variant="accent" icon={CalendarCheck2} onClick={() => { setPicked(today); setMonth(new Date(today.getFullYear(), today.getMonth(), 1, 12)); }}>العودة لليوم</Btn>}
          <p className={t.dateNote}>اختر أي يوم من التقويم لتحويله. التحويل وفق تقويم أم القرى الحسابي{offset ? ` مع تصحيح ${ar(Math.abs(offset))} يوم ${offset > 0 ? 'للأمام' : 'للخلف'}` : ''}، وبداية الشهر والمناسبات تتبع الرؤية والإعلان المحلي.</p>
        </section>

        <section className={`${t.panel} ${t.calendar}`} aria-label="التقويم">
          <header className={t.calHead}>
            <IconButton icon={ChevronRight} label="الشهر السابق" onClick={() => move(-1)} />
            <div>
              <h2>{gMonth.format(month)}</h2>
              <p>{hijriSpan}</p>
            </div>
            <IconButton icon={ChevronLeft} label="الشهر التالي" onClick={() => move(1)} />
          </header>
          <div className={t.calGrid} role="grid" aria-label={gMonth.format(month)}>
            {WEEK.map(([full, short]) => <span key={full} className={t.calWeek} role="columnheader" aria-label={full}>{short}</span>)}
            {cells.map((d, i) => d ? (
              <button
                key={i}
                type="button"
                role="gridcell"
                className={`${same(d, today) ? t.calToday : ''} ${same(d, picked) ? t.calPicked : ''} ${d.getDay() === 5 ? t.calFriday : ''}`}
                aria-selected={same(d, picked)}
                aria-label={`${gFull.format(d)} — ${hijriText(d, offset)}`}
                onClick={() => setPicked(d)}
              >
                <strong>{ar(d.getDate())}</strong>
                <small>{hDay.format(shift(d, offset))}</small>
              </button>
            ) : <span key={i} aria-hidden="true" />)}
          </div>
        </section>
      </div>

      <div className={`${h.container} ${t.split} ${t.after}`}>
        <section className={t.panel} aria-labelledby="hijri-events">
          <h2 id="hijri-events" className={t.panelTitle}>المناسبات القادمة</h2>
          <ul className={t.events}>
            {events.map((e) => (
              <li key={e.name}><button type="button" onClick={() => jump(e.date)}>
                <span><strong>{e.name}</strong><small>{ar(e.hijri)} · {gShort.format(e.date)}</small>{e.note && <small>{e.note}</small>}</span><b>{dayWord(e.days)}</b>
              </button></li>
            ))}
          </ul>
        </section>
        <Converter key={offset} offset={offset} onPick={jump} />
      </div>

      {settings && (
        <Sheet title="تصحيح التاريخ الهجري" subtitle="لمطابقة الإعلان المحلي لبداية الشهر" onClose={() => setSettings(false)} footer={<Btn block large onClick={() => setSettings(false)}>تم</Btn>}>
          <Field label="عدد الأيام" help="من −٢ إلى +٢، ويُحفظ على هذا الجهاز.">
            <Stepper label="تصحيح الأيام" min={-2} max={2} value={offset} onChange={(v) => { const n = Number(v) || 0; setOffset(n); write('hijri-offset', n); }} />
          </Field>
          <p className={t.hint}>النتيجة الآن: {hijriText(today, offset)}</p>
        </Sheet>
      )}
    </>
  );
}
