import { useState } from 'react';
import { Pencil, RotateCcw, Undo2 } from 'lucide-react';
import { Btn, Field, IconButton, Segmented, Sheet } from '../../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../../components/dashboard/DialogProvider.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { read, write } from '../serviceData.js';
import { ar } from '../prayerUtils.js';
import { feedback, useFeedbackPrefs } from '../feedback.js';
import FeedbackToggles from '../FeedbackToggles.jsx';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const PRESETS = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله'];
const C = 2 * Math.PI * 92;

export default function TasbeehService() {
  const { confirm } = useDialogs();
  const [text, setText] = useState(() => read('tasbeeh-text', 'سبحان الله'));
  const [count, setCount] = useState(0);
  const [goal, setGoal] = useState(33);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState(text);
  const inRound = goal ? count % goal : count;
  const rounds = goal ? Math.floor(count / goal) : 0;
  const pct = goal ? (inRound === 0 && count > 0 ? 1 : inRound / goal) : 0;
  const prefs = useFeedbackPrefs();
  const [celebrate, setCelebrate] = useState(0);
  const add = () => {
    const n = count + 1;
    setCount(n);
    const done = goal > 0 && n % goal === 0;
    feedback(done ? 'complete' : 'tap', prefs);
    setCelebrate(done ? n : 0);
  };
  const reset = async () => {
    if (!count) return;
    if (await confirm({ title: 'تصفير العداد؟', description: `سيُمسح العدد الحالي (${ar(count)}).`, confirmLabel: 'تصفير' })) { setCount(0); setCelebrate(0); }
  };
  const choose = (v) => { setText(v); write('tasbeeh-text', v); };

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
          <Segmented full label="الهدف" value={goal} onChange={(g) => { setGoal(g); setCelebrate(0); }} options={[{ value: 33, label: 'هدف ٣٣' }, { value: 100, label: 'هدف ١٠٠' }, { value: 0, label: 'مفتوح' }]} />
          <div className={t.rowStack}>
            <Btn variant="outline" icon={Undo2} disabled={!count} onClick={() => { setCount(Math.max(0, count - 1)); setCelebrate(0); }}>تراجع</Btn>
            <Btn variant="danger" icon={RotateCcw} disabled={!count} onClick={reset}>تصفير</Btn>
          </div>
          <FeedbackToggles prefs={prefs} />
        </div>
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
