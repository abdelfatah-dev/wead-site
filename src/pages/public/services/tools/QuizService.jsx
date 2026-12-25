import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Eye, GraduationCap, Mic, RotateCcw, X } from 'lucide-react';
import Select from '../../../../components/ui/Select.jsx';
import Loader from '../../../../components/ui/Loader.jsx';
import { Btn, ChipToggle, Field, Segmented, Stepper } from '../../../../components/ui/Controls.jsx';
import { PAGE_COUNT, PAGE_STARTS, SURAHS, ayahCount, pageOf, surahName } from '../../../../components/quran/quranIndex.js';
import ServiceHead from '../ServiceHead.jsx';
import { buildQuiz, hint, loadScope, scopeLabel } from '../quizEngine.js';
import { read, write } from '../storage.js';
import { ar } from '../prayerUtils.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';
import z from './quiz.module.css';

const KINDS = [{ value: 'next', label: 'الآية التالية' }, { value: 'end', label: 'خاتمة الآية' }, { value: 'surah', label: 'اسم السورة' }];
const RANGES = [{ value: 'juz', label: 'جزء' }, { value: 'surah', label: 'سورة' }, { value: 'surahs', label: 'عدة سور' }, { value: 'pages', label: 'صفحات' }];
const ordered = (a, b) => [Math.min(a || 1, b || 1), Math.max(a || 1, b || 1)];
const surahCount = (n) => (n === 1 ? 'سورة واحدة' : n === 2 ? 'سورتان' : `${ar(n)} ${n <= 10 ? 'سور' : 'سورة'}`);
const pageCount = (n) => (n === 1 ? 'صفحة واحدة' : n === 2 ? 'صفحتان' : `${ar(n)} ${n <= 10 ? 'صفحات' : 'صفحة'}`);
const DEFAULT = { by: 'juz', juz: 30, surah: 67, from: 1, to: 30, firstSurah: 78, lastSurah: 82, firstPage: 582, lastPage: 591, kinds: ['next', 'end', 'surah'], count: 10 };
const praise = (p) => (p === 1 ? 'ما شاء الله، حفظ متقن' : p >= 0.8 ? 'أحسنت، راجع ما فاتك' : p >= 0.5 ? 'بداية طيبة، تحتاج مراجعة' : 'راجع المقطع ثم أعد الاختبار');

function Setup({ busy, error, onStart }) {
  const [v, setV] = useState(() => ({ ...DEFAULT, ...read('quiz-setup', {}) }));
  const [mode, setMode] = useState('quiz');
  const set = (p) => setV((x) => { const n = { ...x, ...p }; write('quiz-setup', n); return n; });
  const max = ayahCount(v.surah);
  const [ayahs, surahs, pages] = [ordered(v.from, v.to), ordered(v.firstSurah, v.lastSurah), ordered(v.firstPage, v.lastPage)];
  const scope = v.by === 'juz' ? { juz: v.juz } : v.by === 'surahs' ? { surahs } : v.by === 'pages' ? { pages } : { surah: v.surah, from: ayahs[0], to: ayahs[1] };
  const surahSelect = (key, label) => <Field label={label}><Select searchable aria-label={label} value={v[key]} onChange={(e) => set({ [key]: Number(e.target.value) })}>{SURAHS.map((x, i) => <option key={x[0]} value={i + 1}>{x[0]}</option>)}</Select></Field>;
  const best = read('quiz-best', {})[scopeLabel(scope)];
  return (
    <div className={t.split}>
      <section className={t.panel}>
        <h2 className={t.panelTitle}>ماذا تراجع؟</h2>
        <Segmented full label="نطاق الاختبار" value={v.by} onChange={(by) => set({ by })} options={RANGES} />
        {v.by === 'juz' ? (
          <Field label="الجزء"><Select aria-label="الجزء" value={v.juz} onChange={(e) => set({ juz: Number(e.target.value) })}>{Array.from({ length: 30 }, (_, i) => <option key={i} value={i + 1}>الجزء {ar(i + 1)}</option>)}</Select></Field>
        ) : v.by === 'surahs' ? (
          <>
            <div className={t.duo}>{surahSelect('firstSurah', 'من سورة')}{surahSelect('lastSurah', 'إلى سورة')}</div>
            <p className={t.hint}>{surahCount(surahs[1] - surahs[0] + 1)} بترتيب المصحف.</p>
          </>
        ) : v.by === 'pages' ? (
          <>
            <div className={t.duo}>
              <Field label="من صفحة"><Stepper label="من صفحة" min={1} max={PAGE_COUNT} value={v.firstPage} onChange={(firstPage) => set({ firstPage })} /></Field>
              <Field label="إلى صفحة"><Stepper label="إلى صفحة" min={1} max={PAGE_COUNT} value={v.lastPage} onChange={(lastPage) => set({ lastPage })} /></Field>
            </div>
            <p className={t.hint}>{pageCount(pages[1] - pages[0] + 1)}، تبدأ من سورة {surahName(PAGE_STARTS[Math.min(pages[0], PAGE_COUNT) - 1][0])}.</p>
          </>
        ) : (
          <>
            <Field label="السورة"><Select searchable aria-label="السورة" value={v.surah} onChange={(e) => { const surah = Number(e.target.value); set({ surah, from: 1, to: ayahCount(surah) }); }}>{SURAHS.map((x, i) => <option key={x[0]} value={i + 1}>{x[0]}</option>)}</Select></Field>
            <div className={t.duo}>
              <Field label="من الآية"><Stepper label="من الآية" min={1} max={max} value={v.from} onChange={(from) => set({ from })} /></Field>
              <Field label="إلى الآية"><Stepper label="إلى الآية" min={1} max={max} value={v.to} onChange={(to) => set({ to })} /></Field>
            </div>
          </>
        )}
      </section>
      <section className={t.panel}>
        <h2 className={t.panelTitle}>كيف؟</h2>
        <Segmented full label="نوع المراجعة" value={mode} onChange={setMode} options={[{ value: 'quiz', label: 'أسئلة', icon: GraduationCap }, { value: 'recite', label: 'تسميع ذاتي', icon: Mic }]} />
        {mode === 'quiz' ? (
          <>
            <Field label="أنواع الأسئلة"><ChipToggle label="أنواع الأسئلة" options={KINDS} value={v.kinds} onChange={(kinds) => kinds.length && set({ kinds })} /></Field>
            <Field label="عدد الأسئلة"><Segmented full label="عدد الأسئلة" value={v.count} onChange={(count) => set({ count })} options={[5, 10, 20].map((n) => ({ value: n, label: ar(n) }))} /></Field>
          </>
        ) : <p className={t.hint}>تظهر بداية الآية فقط. سمّعها من حفظك، ثم اكشفها وحدد: أتقنتها أم تحتاج مراجعة.</p>}
        {error && <p className={t.warn} role="alert">{error}</p>}
        {busy ? <Loader text="جاري تجهيز الأسئلة" /> : <Btn large icon={ArrowLeft} onClick={() => onStart(mode, scope, v)}>ابدأ</Btn>}
        {best != null && mode === 'quiz' && <p className={t.hint}>أفضل نتيجة لك هنا: {ar(best)}٪</p>}
      </section>
    </div>
  );
}

function Result({ score, total, missed, label, onAgain, onSetup }) {
  return (
    <section className={`${t.panel} ${z.result}`}>
      <strong className={z.score}>{ar(score)}<small> من {ar(total)}</small></strong>
      <h2>{praise(score / total)}</h2>
      <p>{label}</p>
      {missed.length > 0 && (
        <div className={z.review}><h3>للمراجعة</h3><ul>{missed.map((x) => <li key={`${x.s}:${x.a}`}><Link to={`/services/quran?page=${pageOf(x.s, x.a)}`}>سورة {surahName(x.s)}، الآية {ar(x.a)}</Link></li>)}</ul></div>
      )}
      <div className={t.rowStack}><Btn large icon={RotateCcw} onClick={onAgain}>اختبار جديد</Btn><Btn large variant="outline" onClick={onSetup}>تغيير المقطع</Btn></div>
    </section>
  );
}

function Quiz({ questions, onDone }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [log, setLog] = useState([]);
  const q = questions[i];
  const choose = (n) => { if (picked !== null) return; setPicked(n); setLog([...log, n === q.answer]); };
  const next = () => {
    if (i + 1 < questions.length) { setI(i + 1); setPicked(null); return; }
    onDone(log.filter(Boolean).length, questions.length, questions.filter((_, n) => !log[n]).map((x) => x.ref));
  };
  return (
    <section className={`${t.panel} ${z.play}`}>
      <div className={z.top}><span>السؤال {ar(i + 1)} من {ar(questions.length)}</span><div className={t.progress} aria-hidden="true"><i style={{ width: `${((i + (picked !== null ? 1 : 0)) / questions.length) * 100}%` }} /></div></div>
      <h2>{q.prompt}</h2>
      <p className={t.ayahText}>{q.text}</p>
      <div className={`${z.options} ${q.kind === 'next' ? z.long : ''}`}>
        {q.options.map((x, n) => {
          const state = picked === null ? '' : n === q.answer ? z.right : n === picked ? z.wrong : z.dim;
          return <button key={n} type="button" className={state} disabled={picked !== null} onClick={() => choose(n)}><span>{x}</span>{state === z.right && <Check size={20} aria-label="الإجابة الصحيحة" />}{state === z.wrong && <X size={20} aria-label="إجابتك" />}</button>;
        })}
      </div>
      {picked !== null && (
        <div className={z.after} role="status">
          <p><strong>{picked === q.answer ? 'إجابة صحيحة' : 'راجع هذا الموضع'}</strong> سورة {surahName(q.ref.s)}، الآية {ar(q.ref.a)}</p>
          <Btn large onClick={next}>{i + 1 < questions.length ? 'التالي' : 'النتيجة'}<ArrowLeft size={18} aria-hidden="true" /></Btn>
        </div>
      )}
    </section>
  );
}

function Recite({ rows, onDone }) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [missed, setMissed] = useState([]);
  const x = rows[i];
  const mark = (ok) => {
    const list = ok ? missed : [...missed, x];
    if (i + 1 < rows.length) { setMissed(list); setI(i + 1); setShown(false); } else onDone(rows.length - list.length, rows.length, list);
  };
  return (
    <section className={`${t.panel} ${z.play}`}>
      <div className={z.top}><span>الآية {ar(i + 1)} من {ar(rows.length)}</span><div className={t.progress} aria-hidden="true"><i style={{ width: `${(i / rows.length) * 100}%` }} /></div></div>
      <h2>سورة {surahName(x.s)}، الآية {ar(x.a)}</h2>
      <p className={t.ayahText} aria-live="polite">{shown ? x.t : hint(x.t)}</p>
      {shown ? <div className={t.rowStack}><Btn large icon={Check} onClick={() => mark(true)}>أتقنتها</Btn><Btn large variant="outline" icon={RotateCcw} onClick={() => mark(false)}>تحتاج مراجعة</Btn></div>
        : <Btn large icon={Eye} onClick={() => setShown(true)}>اكشف الآية</Btn>}
      {i > 0 && <Btn variant="ghost" onClick={() => onDone(i - missed.length, i, missed)}>إنهاء الآن</Btn>}
    </section>
  );
}

export default function QuizService() {
  const [run, setRun] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // بداية الأسئلة والنتيجة والرجوع للإعداد: من أول الصفحة، لا من مكان الزر الذي ضُغط
  const stage = `${run?.id || ''}${run?.result ? '-done' : ''}`;
  const shown = useRef(stage);
  useEffect(() => { if (shown.current !== stage) { shown.current = stage; window.scrollTo({ top: 0, behavior: 'instant' }); } }, [stage]);
  const start = async (mode, scope, v) => {
    setBusy(true); setError('');
    try {
      const rows = await loadScope(scope, mode === 'quiz');
      const questions = mode === 'quiz' ? buildQuiz(rows, v.kinds, v.count) : [];
      if (mode === 'quiz' && questions.length < 3) { setError('المقطع قصير على الأسئلة. زِد عدد الآيات أو جرّب التسميع الذاتي.'); setRun(null); return; }
      setRun({ mode, scope, v, rows, questions, result: null, id: Date.now() });
    } catch { setError('تعذر تحميل الآيات. راجع الاتصال وحاول مرة أخرى.'); setRun(null); } finally { setBusy(false); }
  };
  const done = (score, total, missed) => {
    if (run.mode === 'quiz') { const all = read('quiz-best', {}); const key = scopeLabel(run.scope); const pct = Math.round((score / total) * 100); if (!(all[key] >= pct)) write('quiz-best', { ...all, [key]: pct }); }
    setRun({ ...run, result: { score, total, missed } });
  };
  return (
    <>
      <ServiceHead kind="quiz" />
      <div className={h.container}>
        {!run ? <Setup busy={busy} error={error} onStart={start} /> : run.result
          ? <Result {...run.result} label={ar(scopeLabel(run.scope))} onAgain={() => start(run.mode, run.scope, run.v)} onSetup={() => setRun(null)} />
          : run.mode === 'quiz' ? <Quiz key={run.id} questions={run.questions} onDone={done} /> : <Recite key={run.id} rows={run.rows} onDone={done} />}
        {run && !run.result && <p className={z.quit}><Btn variant="ghost" onClick={() => setRun(null)}>الخروج من المراجعة</Btn></p>}
      </div>
    </>
  );
}
