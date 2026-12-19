import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Minus, RefreshCw } from 'lucide-react';
import { getResponse } from '../../../services/educationV2Api.js';
import { Btn, Sheet } from '../../../components/ui/Controls.jsx';
import { Skeleton, TypeIcon } from './shared.jsx';
import { PURPOSE, ar, day, sorted } from './eduUtils.js';
import s from './EducationV2Page.module.css';
import f from './forms.module.css';

const ROLE = { teacher: 'معلم', supervisor: 'مشرف', admin: 'إدارة' };

function AnswerValue({ field, answer }) {
  if (!answer) return <span className={f.ansEmpty}>لم يُجب</span>;
  if (answer.na) return <span className={f.ansEmpty}>لا ينطبق</span>;
  const v = answer.value;
  if (field.type === 'boolean') return <span className={v ? f.ansYes : f.ansNo}>{v ? <Check size={15} aria-hidden="true" /> : <Minus size={15} aria-hidden="true" />}{v ? 'نعم' : 'لا'}</span>;
  if (field.type === 'rating') {
    const max = Number.isFinite(field.max) ? field.max : 5;
    return <span className={f.ansRating} aria-label={`${ar(v)} من ${ar(max)}`}><b>{ar(v)}</b>/ {ar(max)}</span>;
  }
  if (field.type === 'checklist') return <span className={f.ansList}>{(Array.isArray(v) ? v : []).map((x) => <i key={x}>{x}</i>)}</span>;
  if (field.type === 'number') return <b>{ar(v)}</b>;
  return <span className={f.ansText}>{String(v)}</span>;
}

export function ScoreBadge({ score }) {
  if (score === null || score === undefined) return null;
  const tone = score >= 80 ? f.scoreHigh : score >= 50 ? f.scoreMid : f.scoreLow;
  return <span className={`${f.score} ${tone}`}>{ar(Math.round(score))}٪</span>;
}

// عرض تقييم مُرسل للقراءة فقط بنفس الإصدار الذي أُجيب عليه
export default function ResponseSheet({ id, onClose }) {
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    getResponse(id)
      .then((data) => alive && setState({ loading: false, error: '', data }))
      .catch((e) => alive && setState({ loading: false, error: e.message || 'تعذر تحميل التقييم', data: null }));
    return () => { alive = false; };
  }, [id, n]);
  const d = state.data;
  const answers = new Map((d?.answers || []).map((a) => [a.key, a]));
  return (
    <Sheet wide title={d?.template?.name || 'تقييم'} subtitle={d ? `${PURPOSE[d.template?.purpose] || ''} · الإصدار ${ar(d.version)} · ${day(d.submittedAt)}` : undefined} onClose={onClose}>
      {state.loading && <Skeleton rows={3} />}
      {state.error && (
        <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>تعذر تحميل التقييم</strong><p>{state.error}</p>
          <Btn icon={RefreshCw} onClick={() => { setState({ loading: true, error: '', data: null }); setN((x) => x + 1); }}>إعادة المحاولة</Btn></div>
      )}
      {d && (
        <>
          <div className={f.detailMeta}>
            {d.respondent && <span>{d.respondent.name} · {ROLE[d.respondent.role] || ''}</span>}
            {d.subject?.name && <span>عن: {d.subject.name}</span>}
            {d.score !== null && <span>الدرجة <ScoreBadge score={d.score} /></span>}
          </div>
          {sorted(d.sections).map((sec, i) => (
            <section key={`${sec.title}-${i}`} className={f.detailBlock}>
              <h3>{sec.title}</h3>
              <ul className={f.answers}>
                {sorted(sec.fields).map((field) => (
                  <li key={field.key}>
                    <span className={f.ansLabel}><TypeIcon type={field.type} />{field.label}</span>
                    <AnswerValue field={field} answer={answers.get(field.key)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </Sheet>
  );
}
