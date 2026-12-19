import { useMemo, useState } from 'react';
import {
  Archive, ArrowDown, ArrowRight, ArrowUp, ChevronDown, ClipboardList, Copy, Eye, GripVertical, History, Layers, Pencil, Plus, Save, Send, Trash2, X,
} from 'lucide-react';
import { createForm, updateForm } from '../../../services/educationV2Api.js';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Select from '../../../components/ui/Select.jsx';
import { Btn, ChipToggle, Field, IconButton, Input, Segmented, Sheet, Stepper, Switch } from '../../../components/ui/Controls.jsx';
import FormRenderer from './FormRenderer.jsx';
import { Empty, TypeIcon } from './shared.jsx';
import { AUDIENCE, FIELD_TYPES, FORM_STATUS, PURPOSE, ar, countFields, day, progressOf, sectionsOf, validateAnswers } from './eduUtils.js';
import s from './EducationV2Page.module.css';
import f from './forms.module.css';

const newKey = () => `q_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const blankField = (type) => ({
  key: newKey(), label: '', type, required: false, allowNA: false, weight: 0,
  options: ['choice', 'checklist'].includes(type) ? ['', ''] : [],
  min: type === 'rating' ? 1 : null, max: type === 'rating' ? 5 : null,
});
const blankSection = (n) => ({ title: n === 1 ? 'المعايير الأساسية' : `قسم ${ar(n)}`, fields: [] });
const clone = (x) => JSON.parse(JSON.stringify(x));
const normalize = (sections) => sections.map((sec, i) => ({
  title: sec.title.trim(), order: i,
  fields: sec.fields.map((fl, j) => ({
    key: fl.key, label: fl.label.trim(), type: fl.type, required: Boolean(fl.required), allowNA: Boolean(fl.allowNA),
    weight: Number(fl.weight) || 0, order: j,
    options: ['choice', 'checklist'].includes(fl.type) ? fl.options.map((o) => o.trim()).filter(Boolean) : [],
    ...(['number', 'rating'].includes(fl.type) ? { min: fl.min ?? undefined, max: fl.max ?? undefined } : {}),
  })),
}));

function checkDraft(draft) {
  if (!draft.name.trim()) return 'اكتب اسم النموذج';
  for (const sec of draft.sections) {
    if (!sec.title.trim()) return 'لكل قسم عنوان مطلوب';
    for (const fl of sec.fields) {
      if (!fl.label.trim()) return `أكمل نص السؤال في قسم «${sec.title}»`;
      if (['choice', 'checklist'].includes(fl.type) && fl.options.filter((o) => o.trim()).length < 2) return `السؤال «${fl.label}» يحتاج خيارين على الأقل`;
      if (fl.min != null && fl.max != null && fl.min >= fl.max) return `الحد الأدنى يجب أن يكون أقل من الأقصى في «${fl.label}»`;
    }
  }
  return '';
}

// ===== صف سؤال داخل المحرر =====
function FieldRow({ field, index, total, open, onToggle, onChange, onRemove, onDuplicate, onMove, drag }) {
  const set = (k, v) => onChange({ ...field, [k]: v });
  const hasOptions = ['choice', 'checklist'].includes(field.type);
  return (
    <li
      className={`${f.fieldRow} ${open ? f.fieldOpen : ''} ${drag.over ? f.dropOver : ''} ${drag.dragging ? f.dragging : ''}`}
      onDragOver={drag.onDragOver}
      onDrop={drag.onDrop}
      onDragLeave={drag.onDragLeave}
    >
      <div className={f.fieldHead}>
        <span
          className={f.handle}
          draggable
          onDragStart={drag.onDragStart}
          onDragEnd={drag.onDragEnd}
          tabIndex={0}
          role="button"
          aria-label={`نقل السؤال ${ar(index + 1)} — استخدم الأسهم لأعلى ولأسفل`}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') { e.preventDefault(); onMove(-1); }
            if (e.key === 'ArrowDown') { e.preventDefault(); onMove(1); }
          }}
        ><GripVertical size={18} aria-hidden="true" /></span>
        <span className={f.typeChip} title={FIELD_TYPES[field.type]?.label}><TypeIcon type={field.type} /></span>
        <Input value={field.label} onChange={(e) => set('label', e.target.value)} placeholder="اكتب نص السؤال أو المعيار" aria-label={`نص السؤال ${ar(index + 1)}`} maxLength={200} className={f.labelInput} />
        {field.required && <span className={f.reqTag}>مطلوب</span>}
        <IconButton small variant="ghost" icon={ChevronDown} label={open ? 'إخفاء إعدادات السؤال' : 'إعدادات السؤال'} aria-expanded={open} onClick={onToggle} className={f.chev} />
      </div>
      {open && (
        <div className={f.fieldBody}>
          <div className={f.fieldGrid}>
            <Field label="نوع السؤال">
              <Select value={field.type} onChange={(e) => onChange({ ...blankField(e.target.value), key: field.key, label: field.label, required: field.required, weight: field.weight, options: field.options.length ? field.options : blankField(e.target.value).options })} aria-label="نوع السؤال">
                {Object.entries(FIELD_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
              </Select>
            </Field>
            <Field label="الوزن في الدرجة" help="٠ = لا يدخل في الدرجة">
              <Stepper label="الوزن" value={field.weight ?? 0} min={0} max={100} onChange={(v) => set('weight', v)} />
            </Field>
            {['number', 'rating'].includes(field.type) && (
              <>
                <Field label="الحد الأدنى"><Stepper label="الحد الأدنى" value={field.min ?? (field.type === 'rating' ? 1 : 0)} min={0} max={field.type === 'rating' ? 9 : 9999} onChange={(v) => set('min', v)} /></Field>
                <Field label="الحد الأقصى"><Stepper label="الحد الأقصى" value={field.max ?? (field.type === 'rating' ? 5 : 10)} min={1} max={field.type === 'rating' ? 10 : 9999} onChange={(v) => set('max', v)} /></Field>
              </>
            )}
          </div>
          {hasOptions && (
            <Field label="الخيارات">
              <ol className={f.optEditor}>
                {field.options.map((o, i) => (
                  <li key={i}>
                    <span aria-hidden="true">{ar(i + 1)}</span>
                    <Input value={o} placeholder={`الخيار ${ar(i + 1)}`} aria-label={`الخيار ${ar(i + 1)}`} maxLength={120} onChange={(e) => set('options', field.options.map((x, j) => (j === i ? e.target.value : x)))} />
                    <IconButton small variant="ghost" icon={X} label={`حذف الخيار ${ar(i + 1)}`} disabled={field.options.length <= 2} onClick={() => set('options', field.options.filter((_, j) => j !== i))} />
                  </li>
                ))}
              </ol>
              {field.options.length < 12 && <Btn variant="soft" icon={Plus} onClick={() => set('options', [...field.options, ''])} className={f.addOpt}>إضافة خيار</Btn>}
            </Field>
          )}
          <div className={f.switches}>
            <Switch checked={Boolean(field.required)} onChange={(v) => set('required', v)}>إجابة مطلوبة</Switch>
            <Switch checked={Boolean(field.allowNA)} onChange={(v) => set('allowNA', v)}>السماح بـ«لا ينطبق»</Switch>
          </div>
          <div className={f.fieldTools}>
            <IconButton small icon={ArrowUp} label="تحريك لأعلى" disabled={index === 0} onClick={() => onMove(-1)} />
            <IconButton small icon={ArrowDown} label="تحريك لأسفل" disabled={index === total - 1} onClick={() => onMove(1)} />
            <span className={f.grow} />
            <Btn variant="outline" icon={Copy} onClick={onDuplicate}>تكرار</Btn>
            <Btn variant="danger" icon={Trash2} onClick={onRemove}>حذف</Btn>
          </div>
        </div>
      )}
    </li>
  );
}

// ===== لوحة اختيار نوع السؤال =====
function TypePalette({ onPick, onClose }) {
  return (
    <div className={f.palette} role="group" aria-label="اختر نوع السؤال">
      {Object.entries(FIELD_TYPES).map(([k, t]) => (
        <button key={k} type="button" onClick={() => onPick(k)}>
          <t.icon size={20} aria-hidden="true" />
          <strong>{t.label}</strong>
          <small>{t.hint}</small>
        </button>
      ))}
      <IconButton small variant="ghost" icon={X} label="إغلاق" onClick={onClose} className={f.paletteClose} />
    </div>
  );
}

// ===== المحرر =====
function Builder({ form, onClose, onSaved }) {
  const { confirm, toast } = useDialogs();
  const initial = useMemo(() => ({
    name: form?.name || '',
    purpose: form?.purpose || 'pre_session',
    audience: form?.audience?.length ? form.audience : ['teacher'],
    mandatory: Boolean(form?.mandatory),
    sections: form ? clone(sectionsOf(form)).map((sec) => ({ ...sec, fields: (sec.fields || []).map((fl) => ({ ...fl, options: fl.options?.length ? fl.options : ['choice', 'checklist'].includes(fl.type) ? ['', ''] : [] })) })) : [blankSection(1)],
  }), [form]);
  const [draft, setDraft] = useState(initial);
  const [open, setOpen] = useState('');
  const [palette, setPalette] = useState(form ? -1 : 0);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragFrom, setDragFrom] = useState(null);
  const [over, setOver] = useState(null);

  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const sectionsChanged = JSON.stringify(normalize(draft.sections)) !== JSON.stringify(normalize(initial.sections));
  const total = countFields(draft.sections);
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const setSection = (i, fn) => setDraft((d) => ({ ...d, sections: d.sections.map((sec, j) => (j === i ? fn(sec) : sec)) }));
  const moveField = (from, to) => setDraft((d) => {
    const sections = clone(d.sections);
    const [item] = sections[from.s].fields.splice(from.i, 1);
    sections[to.s].fields.splice(Math.max(0, Math.min(to.i, sections[to.s].fields.length)), 0, item);
    return { ...d, sections };
  });
  const moveSection = (i, dir) => setDraft((d) => {
    const sections = [...d.sections];
    [sections[i], sections[i + dir]] = [sections[i + dir], sections[i]];
    return { ...d, sections };
  });
  const addField = (si, type) => {
    const fl = blankField(type);
    setSection(si, (sec) => ({ ...sec, fields: [...sec.fields, fl] }));
    setOpen(fl.key);
    setPalette(-1);
    requestAnimationFrame(() => document.querySelector(`[aria-label="نص السؤال ${ar(draft.sections[si].fields.length + 1)}"]`)?.focus());
  };

  const back = async () => {
    if (dirty && !(await confirm({ title: 'الخروج دون حفظ؟', description: 'ستفقد التعديلات غير المحفوظة على هذا النموذج.', confirmLabel: 'خروج دون حفظ' }))) return;
    onClose();
  };

  const save = async (publish = false) => {
    const problem = checkDraft(draft);
    if (problem) { setError(problem); toast(problem, 'error'); return; }
    if (publish && !total) { setError('أضف سؤالًا واحدًا على الأقل قبل النشر'); return; }
    if (form && sectionsChanged && form.status !== 'draft' && !(await confirm({
      title: `حفظ الإصدار ${ar(form.currentVersion + 1)}؟`,
      description: 'تعديل الأسئلة ينشئ إصدارًا جديدًا. الاستجابات السابقة تبقى مرتبطة بإصدارها الأصلي.',
      confirmLabel: 'حفظ الإصدار', tone: 'primary',
    }))) return;
    setBusy(true); setError('');
    try {
      const sections = normalize(draft.sections);
      let saved;
      if (!form) {
        saved = await createForm({ name: draft.name.trim(), purpose: draft.purpose, audience: draft.audience, sections });
        const extra = { ...(draft.mandatory ? { mandatory: true } : {}), ...(publish ? { status: 'published' } : {}) };
        if (Object.keys(extra).length) saved = await updateForm(saved._id, extra);
      } else {
        const body = { name: draft.name.trim(), purpose: draft.purpose, mandatory: draft.mandatory, ...(sectionsChanged ? { sections } : {}), ...(publish ? { status: 'published' } : {}) };
        saved = await updateForm(form._id, body);
      }
      toast(publish ? 'نُشر النموذج وأصبح متاحًا للتعبئة' : form && sectionsChanged ? `حُفظ الإصدار ${ar(saved.currentVersion)}` : 'حُفظ النموذج');
      onSaved(saved);
    } catch (e) { setError(e.message || 'تعذر حفظ النموذج'); }
    setBusy(false);
  };

  const dragProps = (si, i) => ({
    dragging: dragFrom?.s === si && dragFrom?.i === i,
    over: over?.s === si && over?.i === i,
    onDragStart: (e) => { setDragFrom({ s: si, i }); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); },
    onDragEnd: () => { setDragFrom(null); setOver(null); },
    onDragOver: (e) => { if (!dragFrom) return; e.preventDefault(); if (over?.s !== si || over?.i !== i) setOver({ s: si, i }); },
    onDragLeave: () => {},
    onDrop: (e) => { e.preventDefault(); if (dragFrom) moveField(dragFrom, { s: si, i }); setDragFrom(null); setOver(null); },
  });

  return (
    <div className={f.builder}>
      <div className={f.builderBar}>
        <IconButton icon={ArrowRight} label="رجوع إلى النماذج" onClick={back} />
        <div className={f.builderTitle}>
          <strong>{form ? form.name : 'نموذج جديد'}</strong>
          <span>{form ? <>الإصدار الحالي {ar(form.currentVersion)} · <Badge tone={FORM_STATUS[form.status]?.[1]}>{FORM_STATUS[form.status]?.[0]}</Badge></> : 'يُحفظ كمسودة حتى تنشره'}{dirty && <em className={f.unsaved}> · تعديلات غير محفوظة</em>}</span>
        </div>
      </div>

      <div className={f.builderGrid}>
        <aside className={`${s.card} ${f.settings}`} aria-label="إعدادات النموذج">
          <Field label="اسم النموذج" htmlFor="form-name">
            <Input id="form-name" value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="مثال: معايير جاهزية المعلم" maxLength={120} />
          </Field>
          <Field label="الغرض">
            <Select value={draft.purpose} onChange={(e) => set('purpose', e.target.value)} aria-label="غرض النموذج">
              {Object.entries(PURPOSE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </Select>
          </Field>
          <Field label="الفئة المستهدفة" help={form ? 'تُحدد الفئة عند إنشاء النموذج فقط.' : undefined}>
            <ChipToggle label="الفئة المستهدفة" disabled={Boolean(form)} value={draft.audience} onChange={(v) => v.length && set('audience', v)} options={Object.entries(AUDIENCE).map(([value, label]) => ({ value, label }))} />
          </Field>
          <Switch checked={draft.mandatory} onChange={(v) => set('mandatory', v)}>نموذج إلزامي</Switch>
          <div className={f.summary}>
            <span><Layers size={16} aria-hidden="true" />{ar(draft.sections.length)} قسم</span>
            <span><ClipboardList size={16} aria-hidden="true" />{ar(total)} سؤال</span>
          </div>
        </aside>

        <div className={f.canvas}>
          {draft.sections.map((sec, si) => (
            <section key={si} className={f.section} aria-label={sec.title || `قسم ${ar(si + 1)}`}>
              <header className={f.sectionHead}>
                <span className={f.sectionNo}>{ar(si + 1)}</span>
                <Input value={sec.title} onChange={(e) => setSection(si, (x) => ({ ...x, title: e.target.value }))} aria-label={`عنوان القسم ${ar(si + 1)}`} placeholder="عنوان القسم" maxLength={100} className={f.sectionInput} />
                <div className={f.sectionTools}>
                  <IconButton small variant="ghost" icon={ArrowUp} label="تحريك القسم لأعلى" disabled={si === 0} onClick={() => moveSection(si, -1)} />
                  <IconButton small variant="ghost" icon={ArrowDown} label="تحريك القسم لأسفل" disabled={si === draft.sections.length - 1} onClick={() => moveSection(si, 1)} />
                  <IconButton small variant="ghost" icon={Trash2} label="حذف القسم" disabled={draft.sections.length === 1} onClick={async () => {
                    if (sec.fields.length && !(await confirm({ title: 'حذف القسم؟', description: `سيُحذف «${sec.title}» وأسئلته (${ar(sec.fields.length)}) من المسودة.`, confirmLabel: 'حذف' }))) return;
                    setDraft((d) => ({ ...d, sections: d.sections.filter((_, j) => j !== si) }));
                  }} />
                </div>
              </header>
              <ol className={f.fieldList} onDragOver={(e) => { if (dragFrom && !sec.fields.length) e.preventDefault(); }} onDrop={(e) => { if (dragFrom && !sec.fields.length) { e.preventDefault(); moveField(dragFrom, { s: si, i: 0 }); setDragFrom(null); setOver(null); } }}>
                {sec.fields.map((fl, i) => (
                  <FieldRow
                    key={fl.key}
                    field={fl}
                    index={i}
                    total={sec.fields.length}
                    open={open === fl.key}
                    onToggle={() => setOpen(open === fl.key ? '' : fl.key)}
                    onChange={(next) => setSection(si, (x) => ({ ...x, fields: x.fields.map((y) => (y.key === fl.key ? next : y)) }))}
                    onRemove={() => setSection(si, (x) => ({ ...x, fields: x.fields.filter((y) => y.key !== fl.key) }))}
                    onDuplicate={() => { const copy = { ...clone(fl), key: newKey(), label: `${fl.label} (نسخة)` }; setSection(si, (x) => { const fields = [...x.fields]; fields.splice(i + 1, 0, copy); return { ...x, fields }; }); setOpen(copy.key); }}
                    onMove={(dir) => { if (i + dir >= 0 && i + dir < sec.fields.length) moveField({ s: si, i }, { s: si, i: i + dir }); }}
                    drag={dragProps(si, i)}
                  />
                ))}
                {!sec.fields.length && <li className={f.dropHint}>اسحب سؤالًا إلى هنا أو أضف سؤالًا جديدًا</li>}
              </ol>
              {palette === si
                ? <TypePalette onPick={(t) => addField(si, t)} onClose={() => setPalette(-1)} />
                : <button type="button" className={f.addField} onClick={() => setPalette(si)}><Plus size={18} aria-hidden="true" />إضافة سؤال</button>}
            </section>
          ))}
          <Btn variant="outline" icon={Layers} onClick={() => setDraft((d) => ({ ...d, sections: [...d.sections, blankSection(d.sections.length + 1)] }))}>إضافة قسم</Btn>
        </div>
      </div>

      <div className={f.actionBar}>
        {error && <p className={f.barError} role="alert">{error}</p>}
        <Btn variant="outline" icon={Eye} onClick={() => setPreview(true)} disabled={!total}>معاينة</Btn>
        <span className={f.grow} />
        <Btn variant="soft" icon={Save} onClick={() => save(false)} disabled={busy || (form && !dirty)}>{busy ? 'جاري الحفظ…' : form && sectionsChanged && form.status !== 'draft' ? 'حفظ إصدار جديد' : 'حفظ'}</Btn>
        {(!form || form.status === 'draft') && <Btn icon={Send} onClick={() => save(true)} disabled={busy || !total}>نشر</Btn>}
      </div>

      {preview && <PreviewSheet title={draft.name || 'نموذج بدون اسم'} subtitle={`${PURPOSE[draft.purpose]} · معاينة قبل النشر`} sections={normalize(draft.sections)} onClose={() => setPreview(false)} />}
    </div>
  );
}

// ===== معاينة تفاعلية =====
export function PreviewSheet({ title, subtitle, sections, onClose }) {
  const { toast } = useDialogs();
  const [answers, setAnswers] = useState({});
  const [errors, setErrors] = useState({});
  const p = progressOf(sections, answers);
  return (
    <Sheet wide title={title} subtitle={subtitle} onClose={onClose} footer={(
      <>
        <Btn variant="outline" onClick={() => { setAnswers({}); setErrors({}); }}>مسح الإجابات</Btn>
        <Btn onClick={() => { const e = validateAnswers(sections, answers); setErrors(e); toast(Object.keys(e).length ? `${ar(Object.keys(e).length)} حقل يحتاج مراجعة` : 'النموذج صالح للإرسال', Object.keys(e).length ? 'error' : 'success'); }}>تجربة الإرسال</Btn>
      </>
    )}>
      <div className={f.previewBanner}><Eye size={16} aria-hidden="true" />معاينة فقط — لا تُحفظ الإجابات.<span className={f.grow} />{ar(p.done)} / {ar(p.total)}</div>
      <FormRenderer sections={sections} answers={answers} onChange={setAnswers} errors={errors} />
    </Sheet>
  );
}

// ===== الإصدارات =====
function VersionsSheet({ form, onClose }) {
  const [view, setView] = useState(null);
  const versions = [...(form.versions || [])].sort((a, b) => b.version - a.version);
  return (
    <>
      <Sheet title="سجل الإصدارات" subtitle={form.name} onClose={onClose}>
        <ol className={f.versions}>
          {versions.map((v) => {
            const n = countFields(v.sections || []);
            return (
              <li key={v.version} className={v.version === form.currentVersion ? f.vCurrent : ''}>
                <span className={f.vNo}>{ar(v.version)}</span>
                <div>
                  <strong>الإصدار {ar(v.version)}{v.version === form.currentVersion && <Badge tone="success">الحالي</Badge>}</strong>
                  <small>{ar((v.sections || []).length)} قسم · {ar(n)} سؤال{v.publishedAt ? ` · نُشر ${day(v.publishedAt)}` : ''}</small>
                </div>
                <Btn variant="soft" icon={Eye} disabled={!n} onClick={() => setView(v)}>عرض</Btn>
              </li>
            );
          })}
        </ol>
      </Sheet>
      {view && <PreviewSheet title={`${form.name} · الإصدار ${ar(view.version)}`} subtitle="عرض إصدار سابق" sections={view.sections || []} onClose={() => setView(null)} />}
    </>
  );
}

// ===== تبويب النماذج (الإدارة) =====
export default function FormsTab({ items, onChange }) {
  const { confirm, toast } = useDialogs();
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState(null);
  const [preview, setPreview] = useState(null);
  const [versions, setVersions] = useState(null);
  const [busy, setBusy] = useState('');
  const shown = items.filter((x) => status === 'all' || x.status === status);

  const replace = (saved) => onChange(items.some((x) => x._id === saved._id) ? items.map((x) => (x._id === saved._id ? saved : x)) : [saved, ...items]);
  const setFormStatus = async (form, next) => {
    if (next === 'archived' && !(await confirm({ title: 'أرشفة النموذج؟', description: `لن يظهر «${form.name}» للتعبئة بعد الأرشفة، وتبقى الاستجابات السابقة محفوظة.`, confirmLabel: 'أرشفة' }))) return;
    if (next === 'published' && !countFields(sectionsOf(form))) { toast('أضف أسئلة للنموذج قبل نشره', 'error'); return; }
    setBusy(form._id);
    try {
      replace(await updateForm(form._id, { status: next }));
      toast(next === 'published' ? 'نُشر النموذج' : next === 'archived' ? 'أُرشف النموذج' : 'أُعيد النموذج إلى المسودات');
    } catch (e) { toast(e.message || 'تعذر تحديث النموذج', 'error'); }
    setBusy('');
  };

  if (editing) return <Builder key={editing === 'new' ? 'new' : editing._id} form={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={(saved) => { replace(saved); setEditing(saved); }} />;

  return (
    <div className={s.stack}>
      <div className={f.listBar}>
        <Segmented label="حالة النموذج" value={status} onChange={setStatus} options={[
          { value: 'all', label: 'الكل', count: ar(items.length) },
          ...Object.entries(FORM_STATUS).map(([k, [l]]) => ({ value: k, label: l, count: ar(items.filter((x) => x.status === k).length) })),
        ]} />
        <Btn icon={Plus} onClick={() => setEditing('new')}>نموذج جديد</Btn>
      </div>
      {!items.length ? (
        <Empty icon={ClipboardList} title="ابدأ بأول نموذج تقييم" action={<Btn icon={Plus} onClick={() => setEditing('new')}>إنشاء نموذج</Btn>}>
          صمم معايير ما قبل الحلقة أو التقييم الذاتي أو التقييم الإشرافي، وعاينه قبل النشر. كل تعديل على الأسئلة يُحفظ كإصدار جديد.
        </Empty>
      ) : shown.length ? (
        <ul className={s.grid}>
          {shown.map((form) => {
            const [label, tone] = FORM_STATUS[form.status] || ['—', 'neutral'];
            const sections = sectionsOf(form);
            const n = countFields(sections);
            return (
              <li key={form._id} className={`${s.formCard} ${f.formCard}`}>
                <div className={f.formTop}>
                  <span className={f.formIcon}><ClipboardList size={20} aria-hidden="true" /></span>
                  <Badge tone={tone}>{label}</Badge>
                </div>
                <strong className={f.formName}>{form.name}</strong>
                <p className={s.meta}>{PURPOSE[form.purpose] || PURPOSE.general} · الإصدار {ar(form.currentVersion)} · {ar(n)} سؤال</p>
                <div className={s.chips}>
                  {form.mandatory && <span className={s.chipStrong}>إلزامي</span>}
                  {(form.audience || []).map((a) => <span key={a}>{AUDIENCE[a] || a}</span>)}
                  <span>{day(form.updatedAt)}</span>
                </div>
                <div className={f.cardTools}>
                  <Btn variant="soft" icon={Pencil} onClick={() => setEditing(form)}>تعديل</Btn>
                  <IconButton small icon={Eye} label="معاينة" disabled={!n} onClick={() => setPreview(form)} />
                  <IconButton small icon={History} label="سجل الإصدارات" onClick={() => setVersions(form)} />
                  <span className={f.grow} />
                  {form.status === 'draft' && <Btn variant="primary" icon={Send} disabled={busy === form._id} onClick={() => setFormStatus(form, 'published')}>نشر</Btn>}
                  {form.status === 'published' && <IconButton small icon={Archive} label="أرشفة" disabled={busy === form._id} onClick={() => setFormStatus(form, 'archived')} />}
                  {form.status === 'archived' && <Btn variant="outline" icon={History} disabled={busy === form._id} onClick={() => setFormStatus(form, 'draft')}>استعادة</Btn>}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <Empty icon={ClipboardList} title="لا توجد نماذج بهذه الحالة" />}
      {preview && <PreviewSheet title={preview.name} subtitle={`${PURPOSE[preview.purpose]} · الإصدار ${ar(preview.currentVersion)}`} sections={sectionsOf(preview)} onClose={() => setPreview(null)} />}
      {versions && <VersionsSheet form={versions} onClose={() => setVersions(null)} />}
    </div>
  );
}
