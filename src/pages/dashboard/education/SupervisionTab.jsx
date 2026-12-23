import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, Check, ChevronLeft, ClipboardCheck, Eye, Lock, MonitorSmartphone, Plus, ShieldCheck, Trash2, Users,
} from 'lucide-react';
import { createSupervision, getVisit, submitFormResponse, updateImprovement } from '../../../services/educationV2Api.js';
import ResponseSheet, { ScoreBadge } from './ResponseSheet.jsx';
import { MoreButton } from './ListeningCard.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import Avatar from '../../../components/dashboard/Avatar.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Select from '../../../components/ui/Select.jsx';
import { Btn, Field, IconButton, Input, Segmented, Sheet, TextArea } from '../../../components/ui/Controls.jsx';
import FormRenderer from './FormRenderer.jsx';
import { Empty } from './shared.jsx';
import { ar, countFields, day, progressOf, sectionsOf, toPayload, validateAnswers, visitNames, idOf } from './eduUtils.js';
import s from './EducationV2Page.module.css';
import f from './forms.module.css';

const MODES = { field: ['زيارة ميدانية', ShieldCheck], online: ['متابعة أونلاين', MonitorSmartphone] };
const STEPS = ['الحلقة والمعلم', 'نموذج التقييم', 'الملاحظات والخطة'];
const todayIso = () => new Date().toISOString().slice(0, 10);

// ===== إنشاء زيارة (المشرف) =====
function NewVisit({ halaqas, forms, onClose, onCreated }) {
  const { confirm, toast } = useDialogs();
  const [step, setStep] = useState(0);
  const [v, setV] = useState({ halaqa: '', mode: 'field', form: '', observations: '', recommendations: '', visibleToTeacher: '', internalNotes: '' });
  const [improvement, setImprovement] = useState([]);
  const [answers, setAnswers] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const halaqa = halaqas.find((h) => h._id === v.halaqa);
  const form = forms.find((x) => x._id === v.form);
  const sections = form ? sectionsOf(form) : [];
  const p = progressOf(sections, answers);
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));

  const next = () => {
    if (step === 0 && !halaqa) { toast('اختر الحلقة أولًا', 'error'); return; }
    if (step === 1 && form) {
      const e = validateAnswers(sections, answers);
      setErrors(e);
      if (Object.keys(e).length) { toast(`${ar(Object.keys(e).length)} معيار يحتاج إكمال`, 'error'); return; }
    }
    setStep((n) => n + 1);
  };

  const close = async () => {
    if ((v.halaqa || v.observations || improvement.length) && !(await confirm({ title: 'إلغاء الزيارة؟', description: 'لن تُحفظ بيانات هذه الزيارة.', confirmLabel: 'إلغاء الزيارة' }))) return;
    onClose();
  };

  const submit = async () => {
    if (!v.observations.trim() && !v.recommendations.trim() && !form) { toast('اكتب ملاحظة أو توصية، أو أرفق نموذج تقييم', 'error'); return; }
    if (improvement.some((i) => !i.action.trim())) { toast('أكمل نص كل إجراء في خطة التحسين أو احذفه', 'error'); return; }
    setBusy(true);
    try {
      const teacher = halaqa.teacher?._id || halaqa.teacher;
      let formResponse;
      if (form) formResponse = (await submitFormResponse(form._id, { answers: toPayload(sections, answers), subject: { kind: 'user', id: teacher } }))?._id;
      const body = {
        teacher, halaqa: halaqa._id, mode: v.mode,
        ...(formResponse ? { formResponse } : {}),
        ...Object.fromEntries(['observations', 'recommendations', 'visibleToTeacher', 'internalNotes'].map((k) => [k, v[k].trim()]).filter(([, x]) => x)),
        ...(improvement.length ? { improvement: improvement.map((i) => ({ action: i.action.trim(), ...(i.dueAt ? { dueAt: i.dueAt } : {}), owner: teacher })) } : {}),
      };
      const created = await createSupervision(body);
      toast('حُفظت الزيارة الإشرافية');
      onCreated(created);
    } catch (e) { toast(e.message || 'تعذر حفظ الزيارة', 'error'); setBusy(false); }
  };

  const supervisionForms = forms.filter((x) => x.status === 'published' && x.purpose === 'supervision' && countFields(sectionsOf(x)));

  return (
    <Sheet wide title="زيارة إشرافية جديدة" subtitle={halaqa ? `${halaqa.name} · ${halaqa.teacher?.name || ''}` : 'سجّل متابعة ميدانية أو أونلاين'} onClose={close} footer={(
      <>
        {step > 0 ? <Btn variant="outline" onClick={() => setStep((n) => n - 1)}>السابق</Btn> : <Btn variant="outline" onClick={close}>إلغاء</Btn>}
        {step < 2 ? <Btn onClick={next}>التالي</Btn> : <Btn icon={Check} onClick={submit} disabled={busy}>{busy ? 'جاري الحفظ…' : 'حفظ الزيارة'}</Btn>}
      </>
    )}>
      <ol className={f.steps} aria-label="خطوات إنشاء الزيارة">
        {STEPS.map((label, i) => (
          <li key={label} className={i === step ? f.stepOn : i < step ? f.stepDone : ''} aria-current={i === step ? 'step' : undefined}>
            <span>{i < step ? <Check size={14} aria-hidden="true" /> : ar(i + 1)}</span>{label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className={f.stepBody}>
          <Field label="الحلقة">
            <Select value={v.halaqa} onChange={set('halaqa')} aria-label="الحلقة" searchable={halaqas.length > 6}>
              <option value="">اختر الحلقة</option>
              {halaqas.map((h) => <option key={h._id} value={h._id}>{h.name}{h.teacher?.name ? ` — ${h.teacher.name}` : ''}</option>)}
            </Select>
          </Field>
          {halaqa && (
            <div className={f.teacherCard}>
              <Avatar name={halaqa.teacher?.name || 'م'} size={48} />
              <div><small>المعلم</small><strong>{halaqa.teacher?.name || '—'}</strong><span>{ar(halaqa.studentsCount ?? 0)} طالب</span></div>
            </div>
          )}
          <Field label="نوع المتابعة">
            <div className={f.modeCards} role="radiogroup" aria-label="نوع المتابعة">
              {Object.entries(MODES).map(([k, [label, Icon]]) => (
                <button key={k} type="button" role="radio" aria-checked={v.mode === k} onClick={() => set('mode')(k)}>
                  <Icon size={22} aria-hidden="true" /><strong>{label}</strong>
                  <small>{k === 'field' ? 'حضور داخل الحلقة' : 'متابعة عن بعد أو تسجيل'}</small>
                </button>
              ))}
            </div>
          </Field>
        </div>
      )}

      {step === 1 && (
        <div className={f.stepBody}>
          <div className={f.modeCards} role="radiogroup" aria-label="نموذج التقييم">
            <button type="button" role="radio" aria-checked={!v.form} onClick={() => set('form')('')}>
              <Eye size={22} aria-hidden="true" /><strong>بدون نموذج</strong><small>ملاحظات حرة فقط</small>
            </button>
            {supervisionForms.map((x) => (
              <button key={x._id} type="button" role="radio" aria-checked={v.form === x._id} onClick={() => { set('form')(x._id); setAnswers({}); setErrors({}); }}>
                <ClipboardCheck size={22} aria-hidden="true" /><strong>{x.name}</strong><small>{ar(countFields(sectionsOf(x)))} معيار · الإصدار {ar(x.currentVersion)}</small>
              </button>
            ))}
          </div>
          {!supervisionForms.length && <p className={f.muted}>لا توجد نماذج تقييم إشرافي منشورة؛ يمكن للإدارة إنشاؤها من تبويب النماذج.</p>}
          {form && (
            <>
              <div className={f.fillProgress}><span>أُجيب {ar(p.done)} من {ar(p.total)}</span><div className={s.bar}><i style={{ width: `${p.total ? (p.done / p.total) * 100 : 0}%` }} /></div></div>
              <FormRenderer sections={sections} answers={answers} onChange={setAnswers} errors={errors} />
            </>
          )}
        </div>
      )}

      {step === 2 && (
        <div className={f.stepBody}>
          <Field label="الملاحظات" htmlFor="v-obs"><TextArea id="v-obs" value={v.observations} onChange={set('observations')} maxLength={3000} placeholder="ما لاحظته أثناء الحلقة" /></Field>
          <Field label="التوصيات" htmlFor="v-rec"><TextArea id="v-rec" value={v.recommendations} onChange={set('recommendations')} maxLength={3000} /></Field>
          <Field label="رسالة للمعلم" htmlFor="v-vis" help="هذا ما يُشارك مع المعلم من الزيارة."><TextArea id="v-vis" value={v.visibleToTeacher} onChange={set('visibleToTeacher')} maxLength={2000} /></Field>
          <Field label="ملاحظات داخلية" htmlFor="v-int" help="للإدارة والمشرف فقط — لا تظهر للمعلم."><TextArea id="v-int" className={f.internalInput} value={v.internalNotes} onChange={set('internalNotes')} maxLength={2000} /></Field>
          <div className={f.planEditor}>
            <div className={f.planHead}><strong>خطة التحسين</strong><small>إجراءات محددة بموعد يتابعها المعلم</small></div>
            {improvement.map((i, idx) => (
              <div key={idx} className={f.planRow}>
                <Input value={i.action} onChange={(e) => setImprovement((list) => list.map((x, j) => (j === idx ? { ...x, action: e.target.value } : x)))} placeholder="مثال: تطبيق التصحيح الفوري للتجويد" aria-label={`الإجراء ${ar(idx + 1)}`} maxLength={300} />
                <input type="date" min={todayIso()} value={i.dueAt} onChange={(e) => setImprovement((list) => list.map((x, j) => (j === idx ? { ...x, dueAt: e.target.value } : x)))} aria-label={`موعد الإجراء ${ar(idx + 1)}`} />
                <IconButton small variant="ghost" icon={Trash2} label={`حذف الإجراء ${ar(idx + 1)}`} onClick={() => setImprovement((list) => list.filter((_, j) => j !== idx))} />
              </div>
            ))}
            {improvement.length < 10 && <Btn variant="soft" icon={Plus} onClick={() => setImprovement((list) => [...list, { action: '', dueAt: '' }])}>إضافة إجراء</Btn>}
          </div>
        </div>
      )}
    </Sheet>
  );
}

// ===== تفاصيل زيارة =====
// زر إنجاز إجراء في خطة التحسين (المعلم صاحب الزيارة أو المشرف أو الإدارة — الخادم يتحقق)
export function ActionToggle({ visit, action, onVisit }) {
  const { toast } = useDialogs();
  const [busy, setBusy] = useState(false);
  const done = action.status === 'done';
  const late = !done && action.dueAt && new Date(action.dueAt).getTime() < Date.parse(new Date().toDateString());
  const toggle = async () => {
    setBusy(true);
    try {
      const fresh = await updateImprovement(visit._id, action._id, { status: done ? 'open' : 'done' });
      onVisit?.(fresh);
      toast(done ? 'أُعيد فتح الإجراء' : 'أُنجز الإجراء');
    } catch (e) { toast(e.message || 'تعذر تحديث الإجراء', 'error'); }
    setBusy(false);
  };
  return (
    <button type="button" className={`${f.actionToggle} ${done ? f.actionDone : late ? f.actionLate : ''}`} aria-pressed={done} disabled={busy || !action._id} onClick={toggle}>
      <span className={f.box} aria-hidden="true">{done && <Check size={13} strokeWidth={3} />}</span>
      <span className={f.actionText}>{action.action}</span>
      {action.dueAt && <small><CalendarDays size={13} aria-hidden="true" />{day(action.dueAt)}</small>}
    </button>
  );
}

// ===== تفاصيل زيارة (تُحدّث من الخادم عند الفتح) =====
export function VisitDetail({ visit: initial, halaqas, onClose, onVisit }) {
  const [visit, setVisit] = useState(initial);
  const [response, setResponse] = useState(null);
  useEffect(() => {
    let alive = true;
    getVisit(initial._id).then((v) => alive && setVisit(v)).catch(() => {});
    return () => { alive = false; };
  }, [initial._id]);
  const update = (v) => { setVisit(v); onVisit?.(v); };
  const names = visitNames(visit, halaqas);
  const [modeLabel, ModeIcon] = MODES[visit.mode] || MODES.field;
  const actions = visit.improvement || [];
  const done = actions.filter((a) => a.status === 'done').length;
  const linked = visit.formResponse && typeof visit.formResponse === 'object' ? visit.formResponse : null;
  return (
    <>
      <Sheet wide title={names.teacher} subtitle={`${modeLabel}${names.halaqa ? ` · ${names.halaqa}` : ''} · ${day(visit.createdAt)}`} onClose={onClose}>
        <div className={f.detailMeta}>
          <span><ModeIcon size={16} aria-hidden="true" />{modeLabel}</span>
          <span><CalendarDays size={16} aria-hidden="true" />{day(visit.createdAt)}</span>
          {names.supervisor && <span><Eye size={16} aria-hidden="true" />{names.supervisor}</span>}
        </div>
        {visit.hasEvaluation && <p className={f.muted}><ClipboardCheck size={15} aria-hidden="true" /> مرفق بهذه الزيارة تقييم إشرافي تتابعه الإدارة.</p>}
        {visit.formResponse && (
          <button type="button" className={f.linkedEval} onClick={() => setResponse(idOf(visit.formResponse))}>
            <ClipboardCheck size={20} aria-hidden="true" />
            <span><strong>{linked?.template?.name || 'نموذج التقييم الإشرافي'}</strong><small>عرض الإجابات</small></span>
            <ScoreBadge score={linked?.score} />
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
        )}
        {[['الملاحظات', visit.observations], ['التوصيات', visit.recommendations], ['رسالة للمعلم', visit.visibleToTeacher]].filter(([, x]) => x).map(([k, x]) => (
          <section key={k} className={f.detailBlock}><h3>{k}</h3><p>{x}</p></section>
        ))}
        {visit.internalNotes && <section className={`${f.detailBlock} ${f.internalBlock}`}><h3><Lock size={14} aria-hidden="true" />ملاحظات داخلية · لا تظهر للمعلم</h3><p>{visit.internalNotes}</p></section>}
        {actions.length > 0 && (
          <section className={f.detailBlock}>
            <h3>خطة التحسين · {ar(done)} من {ar(actions.length)}</h3>
            <div className={s.bar} role="progressbar" aria-valuemin={0} aria-valuemax={actions.length} aria-valuenow={done} aria-label="إنجاز خطة التحسين"><i style={{ width: `${(done / actions.length) * 100}%` }} /></div>
            <ul className={f.actionList}>{actions.map((a, i) => <li key={a._id || i}><ActionToggle visit={visit} action={a} onVisit={update} /></li>)}</ul>
          </section>
        )}
        {!visit.observations && !visit.recommendations && !visit.visibleToTeacher && !actions.length && <p className={f.muted}>لا توجد ملاحظات مكتوبة لهذه الزيارة.</p>}
      </Sheet>
      {response && <ResponseSheet id={response} onClose={() => setResponse(null)} />}
    </>
  );
}

export default function SupervisionTab({ role, items, halaqas, forms, onAdd, onVisit, more }) {
  const [filter, setFilter] = useState('all');
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState(null);
  const canCreate = role === 'supervisor';
  const withOpen = (v) => (v.improvement || []).some((i) => i.status !== 'done');
  const shown = useMemo(() => items.filter((v) => filter === 'all' || (filter === 'open' ? withOpen(v) : v.mode === filter)), [items, filter]);
  const teachers = new Set(items.map((v) => idOf(v.teacher))).size;

  return (
    <div className={s.stack}>
      <div className={f.supHero}>
        <div className={f.supStats}>
          <span><strong>{ar(items.length)}</strong>زيارة</span>
          {role === 'teacher'
            ? <span><strong>{ar(items.reduce((n, v) => n + (v.improvement || []).filter((i) => i.status !== 'done').length, 0))}</strong>إجراء مفتوح</span>
            : <span><strong>{ar(teachers)}</strong>معلم تمت متابعته</span>}
          <span><strong>{ar(items.filter(withOpen).length)}</strong>بخطة مفتوحة</span>
        </div>
        {canCreate && <Btn icon={Plus} onClick={() => setCreating(true)} disabled={!halaqas.length}>زيارة جديدة</Btn>}
      </div>
      {items.length > 0 && (
        <Segmented label="تصفية الزيارات" value={filter} onChange={setFilter} options={[
          { value: 'all', label: 'الكل', count: ar(items.length) },
          { value: 'field', label: 'ميدانية' },
          { value: 'online', label: 'أونلاين' },
          { value: 'open', label: 'خطة مفتوحة' },
        ]} />
      )}
      {!items.length ? (
        <Empty icon={Users} title="لا توجد زيارات إشرافية بعد" action={canCreate && halaqas.length ? <Btn icon={Plus} onClick={() => setCreating(true)}>تسجيل أول زيارة</Btn> : null}>
          {role === 'teacher' ? 'ستظهر هنا زيارات المشرف لحلقاتك وملاحظاته الموجهة لك وخطة التحسين.' : canCreate && !halaqas.length ? 'لا توجد حلقات مسندة إليك للإشراف عليها.' : 'يسجل المشرف الزيارات الميدانية أو المتابعة أونلاين مع نموذج تقييم وخطة تحسين للمعلم.'}
        </Empty>
      ) : shown.length ? (
        <ul className={s.list}>
          {shown.map((v) => {
            const names = visitNames(v, halaqas);
            const who = role === 'teacher' ? names.supervisor || 'المشرف' : names.teacher;
            const actions = v.improvement || [];
            const openN = actions.filter((i) => i.status !== 'done').length;
            const [modeLabel, ModeIcon] = MODES[v.mode] || MODES.field;
            return (
              <li key={v._id}>
                <button type="button" className={`${s.row} ${f.visitRow}`} onClick={() => setOpen(v)}>
                  <Avatar name={who} size={44} />
                  <span className={s.rowMain}>
                    <span className={s.rowTitle}><strong>{who}</strong>{actions.length > 0 && <Badge tone={openN ? 'warning' : 'success'}>{openN ? `${ar(openN)} إجراء مفتوح` : 'الخطة مكتملة'}</Badge>}</span>
                    <span className={`${s.meta} ${f.visitMeta}`}><ModeIcon size={14} aria-hidden="true" />{modeLabel}{names.halaqa && ` · ${names.halaqa}`} · {day(v.createdAt)}{(v.formResponse || v.hasEvaluation) && <> · <ClipboardCheck size={14} aria-label="مرفق نموذج تقييم" /></>}</span>
                  </span>
                  <ChevronLeft size={18} className={f.go} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : <Empty icon={Eye} title="لا توجد زيارات بهذا التصنيف" />}
      {more && <MoreButton list={more} />}
      {creating && <NewVisit halaqas={halaqas} forms={forms} onClose={() => setCreating(false)} onCreated={(v) => { setCreating(false); onAdd(v); setOpen(v); }} />}
      {open && <VisitDetail visit={open} halaqas={halaqas} onClose={() => setOpen(null)} onVisit={onVisit} />}
    </div>
  );
}
