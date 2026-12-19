import { Check } from 'lucide-react';
import { Input, Segmented, TextArea } from '../../../components/ui/Controls.jsx';
import { ar, sorted } from './eduUtils.js';
import f from './forms.module.css';

/*
 * عرض نموذج ديناميكي للتعبئة أو المعاينة بعناصر واعد.
 * answers: { [key]: { value, na } } — الإرسال بصيغة الخادم عبر toPayload.
 */
function Options({ field, value, onChange, multi, disabled }) {
  const list = (field.options || []).filter(Boolean);
  const current = multi ? (Array.isArray(value) ? value : []) : value;
  if (!list.length) return <p className={f.muted}>لم تُضف خيارات بعد.</p>;
  return (
    <div className={f.options} role={multi ? 'group' : 'radiogroup'} aria-label={field.label}>
      {list.map((opt, i) => {
        const on = multi ? current.includes(opt) : current === opt;
        return (
          <button
            key={`${opt}-${i}`}
            type="button"
            disabled={disabled}
            className={f.option}
            {...(multi ? { 'aria-pressed': on } : { role: 'radio', 'aria-checked': on })}
            onClick={() => onChange(multi ? (on ? current.filter((x) => x !== opt) : [...current, opt]) : opt)}
          >
            <span className={multi ? f.box : f.dot} aria-hidden="true">{on && <Check size={13} strokeWidth={3} />}</span>
            <span>{opt}</span>
          </button>
        );
      })}
    </div>
  );
}

function Rating({ field, value, onChange, disabled }) {
  const min = Number.isFinite(field.min) ? field.min : 1;
  const max = Number.isFinite(field.max) && field.max > min && field.max - min <= 10 ? field.max : min + 4;
  const steps = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div className={f.ratingWrap}>
      <div className={f.rating} role="radiogroup" aria-label={field.label}>
        {steps.map((n) => (
          <button key={n} type="button" role="radio" disabled={disabled} aria-checked={value === n} className={value != null && n <= value ? f.lit : ''} onClick={() => onChange(n)}>{ar(n)}</button>
        ))}
      </div>
      <span className={f.scale} aria-hidden="true"><small>يحتاج تحسين</small><small>متميز</small></span>
    </div>
  );
}

export function FieldInput({ field, answer = {}, onChange, error }) {
  const set = (value) => onChange({ value, na: false });
  const id = `fld-${field.key}`;
  const na = Boolean(answer.na);
  let control;
  if (field.type === 'text') control = <TextArea id={id} value={answer.value || ''} disabled={na} invalid={Boolean(error)} onChange={(e) => set(e.target.value)} maxLength={2000} placeholder="اكتب ملاحظتك..." />;
  else if (field.type === 'number') control = <Input id={id} type="number" inputMode="decimal" min={field.min ?? undefined} max={field.max ?? undefined} value={answer.value ?? ''} disabled={na} invalid={Boolean(error)} onChange={(e) => set(e.target.value)} className={f.num} />;
  else if (field.type === 'boolean') control = na ? <p className={f.muted}>—</p> : <Segmented label={field.label} value={answer.value} onChange={set} options={[{ value: true, label: 'نعم' }, { value: false, label: 'لا' }]} />;
  else if (field.type === 'rating') control = <Rating field={field} value={answer.value} onChange={set} disabled={na} />;
  else control = <Options field={field} value={answer.value} onChange={set} multi={field.type === 'checklist'} disabled={na} />;
  return (
    <div className={`${f.q} ${error ? f.qInvalid : ''} ${na ? f.qNa : ''}`} data-invalid={error ? 'true' : undefined}>
      <div className={f.qHead}>
        <label className={f.qLabel} htmlFor={['text', 'number'].includes(field.type) ? id : undefined}>
          {field.label || 'سؤال بدون عنوان'}{field.required && <span className={f.req} title="مطلوب"> *</span>}
        </label>
        {field.allowNA && (
          <label className={f.na}><input type="checkbox" checked={na} onChange={(e) => onChange({ value: undefined, na: e.target.checked })} />لا ينطبق</label>
        )}
      </div>
      {control}
      {error && <p className={f.err} role="alert">{error}</p>}
    </div>
  );
}

export default function FormRenderer({ sections, answers, onChange, errors = {} }) {
  return (
    <div className={f.render}>
      {sorted(sections).map((sec, i) => (
        <fieldset key={`${sec.title}-${i}`} className={f.rSection}>
          <legend><span>{ar(i + 1)}</span>{sec.title || 'قسم بدون عنوان'}</legend>
          {sorted(sec.fields).map((field) => (
            <FieldInput key={field.key} field={field} answer={answers[field.key]} error={errors[field.key]} onChange={(a) => onChange({ ...answers, [field.key]: a })} />
          ))}
          {!sec.fields?.length && <p className={f.muted}>لا توجد أسئلة في هذا القسم.</p>}
        </fieldset>
      ))}
    </div>
  );
}
