import { useState } from 'react';
import { Pencil, RotateCcw, Undo2 } from 'lucide-react';
import { Btn, Field, IconButton, Segmented, Sheet } from '../../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../../components/dashboard/DialogProvider.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { read, today, write } from '../storage.js';
import { ar } from '../prayerUtils.js';
import { feedback, useFeedbackPrefs } from '../feedback.js';
import FeedbackToggles from '../FeedbackToggles.jsx';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const PRESETS = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'سبحان الله وبحمده', 'سبحان الله العظيم', 'لا حول ولا قوة إلا بالله', 'اللهم صل وسلم على نبينا محمد'];
const KEEP = 30; // أيام محفوظة في السجل
const DAY = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
const sum = (day) => Object.values(day || {}).reduce((a, b) => a + b, 0);
const C = 2 * Math.PI * 92;

export default function TasbeehService() {
  const { confirm } = useDialogs();
  const [text, setText] = useState(() => read('tasbeeh-text', 'سبحان الله'));
  const [log, setLog] = useState(() => read('tasbeeh-log', {}));
  const [count, setCount] = useState(0);
  const [goal, setGoal] = useState(() => read('tasbeeh-goal', 33));
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState(text);
  const inRound = goal ? count % goal : count;
  const rounds = goal ? Math.floor(count / goal) : 0;
  const pct = goal ? (inRound === 0 && count > 0 ? 1 : inRound / goal) : 0;
  const prefs = useFeedbackPrefs();
  const [celebrate, setCelebrate] = useState(0);
  const record = (delta) => setLog((old) => {
    const key = today();
    const day = { ...old[key], [text]: Math.max(0, (old[key]?.[text] || 0) + delta) };
    const next = Object.fromEntries(Object.entries({ ...old, [key]: day }).sort().slice(-KEEP));
    write('tasbeeh-log', next);
    return next;
  });
  const todayLog = Object.entries(log[today()] || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const history = Object.entries(log).filter(([k, v]) => k !== today() && sum(v)).sort().reverse().slice(0, 7);
  const add = () => {
    record(1);
    const n = count + 1;
    setCount(n);
    const done = goal > 0 && n % goal === 0;
    feedback(done ? 'complete' : 'tap', prefs);
    setCelebrate(done ? n : 0);
  };
  const reset = async () => {
    if (!count) return;
    if (await confirm({ title: 'تصفير العداد؟', description: `سيُمسح العدد الحالي (${ar(count)})، ويبقى سجل اليوم كما هو.`, confirmLabel: 'تصفير' })) { setCount(0); setCelebrate(0); }
  };
  const choose = (v) => { if (v !== text) { setCount(0); setCelebrate(0); } setText(v); write('tasbeeh-text', v); };

  return (
    <>
      <ServiceHead kind="tasbeeh" />
      <div className={`${h.container} ${t.tasbeeh}`}>
        <div className={t.dhikrPick}>
          <div className={t.chips} role="radiogroup" aria-label="الذكر">
            {[...new Set([text, ...PRESETS])].map((p) => (
              <button key={p} type="button" role="radio" aria-checked={p === text} onClick={() => choose(p)}>{p}</button>
            ))}
          </div>
          <IconButton icon={Pencil} label="كتابة ذكر آخر" onClick={() => { setDraft(text); setEdit(true); }} />
        </div>

        <button type="button" className={`${t.bead} ${celebrate ? t.celebrate : ''}`} onClick={add} aria-label={`${text}، العدد ${count}${goal ? ` من ${goal}` : ''}. اضغط للتسبيح`}>
          {count > 0 && !celebrate && <span key={count} className={t.tapPulse} aria-hidden="true" />}
          {celebrate > 0 && <span key={celebrate} className={t.burst} aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ '--a': `${i * 45}deg` }} />)}</span>}
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="92" className={t.ringBase} />
            {goal > 0 && <circle cx="100" cy="100" r="92" className={t.ringFill} style={{ strokeDasharray: C, strokeDashoffset: C * (1 - pct) }} />}
          </svg>
          <span className={t.beadInner}>
            {count ? <strong aria-live="polite">{ar(goal ? inRound || goal : count)}</strong> : <span className={t.tapHint}>اضغط للتسبيح</span>}
            <small>{goal ? `الهدف ${ar(goal)}` : 'وضع مفتوح'}</small>
            <em>{text}</em>
          </span>
        </button>

        <p className={t.total}>
          المجموع <strong>{count ? ar(count) : 'لا شيء بعد'}</strong>{goal > 0 && <> · الدورات المكتملة <strong>{ar(rounds)}</strong></>}
        </p>

        <p className={`${t.doneNote} ${celebrate ? t.doneNoteOn : ''}`} role="status">{celebrate ? `أتممت ${ar(goal)} — الدورة ${ar(rounds)}` : ''}</p>
        <div className={t.tasbeehTools}>
          <Segmented full label="الهدف" value={goal} onChange={(g) => { setGoal(g); write('tasbeeh-goal', g); setCelebrate(0); }} options={[{ value: 33, label: 'هدف ٣٣' }, { value: 100, label: 'هدف ١٠٠' }, { value: 1000, label: '١٠٠٠' }, { value: 0, label: 'مفتوح' }]} />
          <div className={t.rowStack}>
            <Btn variant="outline" icon={Undo2} disabled={!count} onClick={() => { setCount(Math.max(0, count - 1)); record(-1); setCelebrate(0); }}>تراجع</Btn>
            <Btn variant="danger" icon={RotateCcw} disabled={!count} onClick={reset}>تصفير</Btn>
          </div>
          <FeedbackToggles prefs={prefs} />
        </div>
        {(todayLog.length > 0 || history.length > 0) && (
          <section className={`${t.panel} ${t.log}`} aria-label="سجل التسبيح">
            <h2 className={t.panelTitle}>تسبيح اليوم: {ar(sum(log[today()]))}</h2>
            {todayLog.length > 0 && <ul>{todayLog.map(([name, n]) => <li key={name}><span>{name}</span><strong>{ar(n)}</strong></li>)}</ul>}
            {history.length > 0 && <details className={t.tune}><summary>الأيام السابقة</summary><ul>{history.map(([d, v]) => <li key={d}><span>{DAY.format(new Date(`${d}T12:00:00`))}</span><strong>{ar(sum(v))}</strong></li>)}</ul></details>}
          </section>
        )}
      </div>

      {edit && (
        <Sheet title="ذكر مخصص" onClose={() => setEdit(false)} footer={<Btn block large disabled={!draft.trim()} onClick={() => { choose(draft.trim()); setEdit(false); }}>حفظ</Btn>}>
          <Field label="نص الذكر" htmlFor="tasbeeh-text">
            <input id="tasbeeh-text" className={t.textInput} value={draft} maxLength={80} onChange={(e) => setDraft(e.target.value)} />
          </Field>
        </Sheet>
      )}
    </>
  );
}
