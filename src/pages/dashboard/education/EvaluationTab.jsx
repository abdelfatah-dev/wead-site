import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ClipboardCheck, History as HistoryIcon, ListChecks, MoonStar, RefreshCw, Sunrise } from 'lucide-react';
import ResponseSheet, { ScoreBadge } from './ResponseSheet.jsx';
import { listResponses, submitFormResponse } from '../../../services/educationV2Api.js';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Select from '../../../components/ui/Select.jsx';
import { Btn, Field, Segmented, Sheet } from '../../../components/ui/Controls.jsx';
import FormRenderer from './FormRenderer.jsx';
import { PreviewSheet } from './FormBuilder.jsx';
import { Empty, Skeleton, TypeIcon } from './shared.jsx';
import { FIELD_TYPES, PURPOSE, ar, countFields, day, progressOf, sectionsOf, toPayload, validateAnswers } from './eduUtils.js';
import s from './EducationV2Page.module.css';
import f from './forms.module.css';

const KINDS = {
  pre_session: { label: 'قبل الحلقة', icon: Sunrise, empty: 'لم تُنشر معايير ما قبل الحلقة بعد.', lead: 'تحقق من جاهزيتك قبل بدء الحلقة: التحضير، المكان، الأدوات.' },
  post_session: { label: 'التقييم الذاتي', icon: MoonStar, empty: 'لم يُنشر نموذج التقييم الذاتي بعد.', lead: 'قيّم أداءك بعد انتهاء الحلقة لتتابع تطورك مع المشرف.' },
};

// ===== تعبئة نموذج وإرساله =====
export function FillSheet({ form, halaqas, onClose, onDone }) {
  const { toast } = useDialogs();
  const sections = sectionsOf(form);
  const [halaqa, setHalaqa] = useState(halaqas.length === 1 ? halaqas[0]._id : '');
  const [answers, setAnswers] = useState({});
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle');
  const p = progressOf(sections, answers);
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;

  const submit = async () => {
    const e = validateAnswers(sections, answers);
    setErrors(e);
    if (Object.keys(e).length) {
      toast(`${ar(Object.keys(e).length)} حقل يحتاج إكمال`, 'error');
      requestAnimationFrame(() => document.querySelector('[data-invalid="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }
    setState('busy');
    try {
      await submitFormResponse(form._id, { answers: toPayload(sections, answers), ...(halaqa ? { subject: { kind: 'halaqa', id: halaqa } } : {}) });
      setState('done');
      onDone?.(form);
    } catch (err) { setState('idle'); toast(err.message || 'تعذر إرسال التقييم', 'error'); }
  };

  if (state === 'done') {
    return (
      <Sheet title={form.name} onClose={onClose} footer={<Btn onClick={onClose}>تم</Btn>}>
        <div className={f.success}>
          <span><CheckCircle2 size={34} aria-hidden="true" /></span>
          <strong>أُرسل التقييم بنجاح</strong>
          <p>شكرًا لك. يصل تقييمك للإدارة والمشرف ضمن متابعة الأداء.</p>
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet wide title={form.name} subtitle={`${PURPOSE[form.purpose]} · الإصدار ${ar(form.currentVersion)}`} onClose={onClose} footer={(
      <>
        <Btn variant="outline" onClick={onClose}>إلغاء</Btn>
        <Btn icon={ClipboardCheck} onClick={submit} disabled={state === 'busy'}>{state === 'busy' ? 'جاري الإرسال…' : 'إرسال التقييم'}</Btn>
      </>
    )}>
      <div className={f.fillTop}>
        {halaqas.length > 0 && (
          <Field label="الحلقة">
            <Select value={halaqa} onChange={(e) => setHalaqa(e.target.value)} aria-label="الحلقة">
              <option value="">بدون تحديد حلقة</option>
              {halaqas.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
            </Select>
          </Field>
        )}
        <div className={f.fillProgress} aria-live="polite">
          <span>أُجيب {ar(p.done)} من {ar(p.total)}</span>
          <div className={s.bar} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="تقدم التعبئة"><i style={{ width: `${pct}%` }} /></div>
        </div>
      </div>
      <FormRenderer sections={sections} answers={answers} onChange={setAnswers} errors={errors} />
    </Sheet>
  );
}

function FormTile({ form, done, onOpen, actionLabel }) {
  const n = countFields(sectionsOf(form));
  const Kind = KINDS[form.purpose]?.icon || ClipboardCheck;
  return (
    <li className={`${s.formCard} ${f.evalCard}`}>
      <div className={f.formTop}>
        <span className={f.formIcon}><Kind size={20} aria-hidden="true" /></span>
        {done ? <Badge tone="success">تم الإرسال</Badge> : form.mandatory ? <Badge tone="warning">إلزامي</Badge> : null}
      </div>
      <strong className={f.formName}>{form.name}</strong>
      <p className={s.meta}>{ar(n)} سؤال · {ar(sectionsOf(form).length)} قسم</p>
      <Btn variant={done ? 'outline' : 'primary'} icon={ClipboardCheck} onClick={onOpen} disabled={!n} block>{done ? 'تعبئة مرة أخرى' : actionLabel}</Btn>
    </li>
  );
}

// ===== معايير التقييم (عرض المعايير المنشورة ووزنها) =====
function Criteria({ forms }) {
  const [preview, setPreview] = useState(null);
  const groups = ['pre_session', 'post_session', 'supervision'].map((k) => ({ k, items: forms.filter((x) => x.purpose === k) })).filter((g) => g.items.length);
  if (!groups.length) return <Empty icon={ListChecks} title="لا توجد معايير منشورة">تظهر هنا معايير تقييم المعلم بعد نشر نماذجها من تبويب النماذج.</Empty>;
  return (
    <div className={s.stack}>
      {groups.map((g) => (
        <section key={g.k} className={s.card} aria-label={PURPOSE[g.k]}>
          <h2 className={s.cardTitle}>{PURPOSE[g.k]}</h2>
          {g.items.map((form) => {
            const fields = sectionsOf(form).flatMap((x) => x.fields || []);
            const weight = fields.reduce((n, x) => n + (x.weight || 0), 0);
            return (
              <div key={form._id} className={f.criteria}>
                <div className={f.criteriaHead}>
                  <strong>{form.name}</strong>
                  <Btn variant="soft" onClick={() => setPreview(form)}>معاينة</Btn>
                </div>
                <ul>
                  {fields.map((x) => {
                    return (
                      <li key={x.key}>
                        <TypeIcon type={x.type} />
                        <span>{x.label}</span>
                        <small>{FIELD_TYPES[x.type]?.label}</small>
                        {weight > 0 && x.weight > 0 && <em>{ar(Math.round((x.weight / weight) * 100))}٪</em>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>
      ))}
      {preview && <PreviewSheet title={preview.name} subtitle={PURPOSE[preview.purpose]} sections={sectionsOf(preview)} onClose={() => setPreview(null)} />}
    </div>
  );
}

// ===== سجل التقييمات المرسلة (حسب صلاحية الدور من الخادم) =====
function History({ role }) {
  const [purpose, setPurpose] = useState('all');
  const [state, setState] = useState({ loading: true, error: '', list: [] });
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    let alive = true;
    listResponses(purpose === 'all' ? {} : { purpose })
      .then((list) => alive && setState({ loading: false, error: '', list: list || [] }))
      .catch((e) => alive && setState({ loading: false, error: e.message || 'تعذر تحميل السجل', list: [] }));
    return () => { alive = false; };
  }, [purpose, n]);
  const retry = () => { setState({ loading: true, error: '', list: [] }); setN((x) => x + 1); };
  return (
    <div className={s.stack}>
      <Segmented label="نوع التقييم في السجل" value={purpose} onChange={(v) => { setState((x) => ({ ...x, loading: true })); setPurpose(v); }} options={[
        { value: 'all', label: 'الكل' }, { value: 'pre_session', label: 'قبل الحلقة' }, { value: 'post_session', label: 'ذاتي' }, { value: 'supervision', label: 'إشرافي' },
      ]} />
      {state.loading ? <Skeleton rows={3} /> : state.error ? (
        <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>تعذر تحميل سجل التقييمات</strong><p>{state.error}</p><Btn icon={RefreshCw} onClick={retry}>إعادة المحاولة</Btn></div>
      ) : state.list.length ? (
        <ul className={s.list}>
          {state.list.map((r) => (
            <li key={r._id}>
              <button type="button" className={`${s.row} ${f.visitRow}`} onClick={() => setOpen(r._id)}>
                <span className={s.rowIcon}><ClipboardCheck size={20} aria-hidden="true" /></span>
                <span className={s.rowMain}>
                  <span className={s.rowTitle}><strong>{r.template?.name || 'نموذج'}</strong>{r.visit && <Badge tone="info">مرتبط بزيارة</Badge>}</span>
                  <span className={s.meta}>{role !== 'teacher' && r.respondent ? `${r.respondent.name} · ` : ''}{r.subject?.name ? `عن ${r.subject.name} · ` : ''}{day(r.submittedAt)} · الإصدار {ar(r.version)}</span>
                </span>
                <ScoreBadge score={r.score} />
                <ChevronLeft size={18} className={f.go} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : <Empty icon={HistoryIcon} title="لا توجد تقييمات في السجل">{role === 'teacher' ? 'تظهر هنا التقييمات التي أرسلتها.' : 'تظهر هنا التقييمات المرسلة ضمن صلاحيتك.'}</Empty>}
      {open && <ResponseSheet id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function EvaluationTab({ role, forms, halaqas }) {
  const fills = role !== 'admin';
  const [kind, setKind] = useState(fills ? 'pre_session' : 'criteria');
  const [open, setOpen] = useState(null);
  const [sent, setSent] = useState([]);
  const published = forms.filter((x) => x.status === 'published');
  const options = [
    ...(fills ? Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label, icon: k.icon, count: ar(published.filter((x) => x.purpose === value).length) })) : []),
    { value: 'criteria', label: 'معايير التقييم', icon: ListChecks },
    { value: 'history', label: 'السجل', icon: HistoryIcon },
  ];
  const list = published.filter((x) => x.purpose === kind);
  return (
    <div className={s.stack}>
      <Segmented label="نوع التقييم" value={kind} onChange={setKind} options={options} />
      {KINDS[kind] && (
        <>
          <p className={f.lead}>{KINDS[kind].lead}</p>
          {list.length ? (
            <ul className={s.grid}>
              {list.map((form) => <FormTile key={form._id} form={form} done={sent.includes(form._id)} actionLabel={kind === 'pre_session' ? 'ابدأ التحقق' : 'ابدأ التقييم'} onOpen={() => setOpen(form)} />)}
            </ul>
          ) : <Empty icon={KINDS[kind].icon} title={KINDS[kind].empty}>تنشر الإدارة النماذج من تبويب النماذج، وتظهر هنا فور نشرها.</Empty>}
        </>
      )}
      {kind === 'criteria' && <Criteria forms={published} />}
      {kind === 'history' && <History key={sent.length} role={role} />}
      {open && <FillSheet form={open} halaqas={halaqas} onClose={() => setOpen(null)} onDone={(form) => setSent((x) => [...x, form._id])} />}
    </div>
  );
}
