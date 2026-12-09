import { useState } from 'react';
import { Check, Copy, KeyRound } from 'lucide-react';
import styles from '../AdminDirectoryPage.module.css';
import { DAY_NAMES } from '../../../utils/education.js';
import Select from '../../../components/ui/Select.jsx';

/**
 * فورم عام: fields = [{ name, label, type, options, required, placeholder, step, min, max, hint, full }]
 * onSubmit(values) ترجع Promise؛ أي خطأ بيظهر تحت الفورم.
 */
export function FormFields({ fields, initialValues, onSubmit, onCancel, submitLabel = 'حفظ' }) {
  const [values, setValues] = useState(() => Object.fromEntries(
    fields.map((field) => [field.name, initialValues?.[field.name] ?? '']),
  ));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const missing = fields.find((field) => field.required && !String(values[field.name]).trim());
    if (missing) {
      setError(`حقل «${missing.label}» مطلوب.`);
      return;
    }
    try {
      setSaving(true);
      setError('');
      await onSubmit(values);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const set = (name) => (event) => setValues((previous) => ({ ...previous, [name]: event.target.value }));

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {fields.map((field) => (
        <label className={`${styles.field} ${field.full ? styles.full : ''}`} key={field.name}>
          <span>{field.label}{field.required && <b aria-hidden="true"> *</b>}</span>
          {field.type === 'days' ? (
            // أيام الأسبوع (اختيار متعدد)
            <span className={styles.chips} role="group" aria-label={field.label}>
              {DAY_NAMES.map((name, day) => {
                const selected = (values[field.name] || []).includes(day);
                return (
                  <button key={name} type="button" className={`${styles.dayChip} ${selected ? styles.dayChipOn : ''}`} aria-pressed={selected}
                    onClick={() => setValues((previous) => {
                      const list = previous[field.name] || [];
                      return { ...previous, [field.name]: selected ? list.filter((d) => d !== day) : [...list, day].sort() };
                    })}>
                    {name}
                  </button>
                );
              })}
            </span>
          ) : field.type === 'select' ? (
            <Select value={values[field.name]} onChange={set(field.name)} required={field.required}>
              {!field.required && <option value="">{field.placeholder || '— بدون —'}</option>}
              {field.required && values[field.name] === '' && <option value="" disabled>اختر...</option>}
              {field.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          ) : field.type === 'textarea' ? (
            <textarea value={values[field.name]} onChange={set(field.name)} rows={3} placeholder={field.placeholder} />
          ) : (
            <input
              type={field.type || 'text'}
              value={values[field.name]}
              onChange={set(field.name)}
              required={field.required}
              placeholder={field.placeholder}
              step={field.step}
              min={field.min}
              max={field.max}
              dir={field.dir}
              inputMode={field.inputMode}
            />
          )}
          {field.hint && <small className={styles.hintText}>{field.hint}</small>}
        </label>
      ))}
      {error && <p className={styles.formError} role="alert">{error}</p>}
      <div className={styles.formActions}>
        {onCancel && <button type="button" className={styles.secondaryButton} onClick={onCancel}>إلغاء</button>}
        <button type="submit" className={styles.primaryButton} disabled={saving}>
          {saving ? 'جاري الحفظ...' : submitLabel}
        </button>
      </div>
    </form>
  );
}

// بيانات الدخول المؤقتة (بتظهر مرة واحدة بعد إنشاء الحساب أو إعادة تعيين كلمة السر)
export function CredentialsNotice({ credentials, onDismiss }) {
  const [copied, setCopied] = useState(false);
  if (!credentials) return null;
  const text = `مركز واعد\nالاسم: ${credentials.name}\nرقم الدخول: ${credentials.phone}\nكلمة السر المؤقتة: ${credentials.temporaryPassword}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={styles.credentials} role="status">
      <div className={styles.credentialsHead}>
        <KeyRound size={18} aria-hidden="true" />
        <strong>بيانات الدخول المؤقتة — احفظها الآن، لن تظهر مرة أخرى</strong>
      </div>
      <dl>
        <div><dt>الاسم</dt><dd>{credentials.name}</dd></div>
        <div><dt>رقم الدخول</dt><dd dir="ltr">{credentials.phone}</dd></div>
        <div><dt>كلمة السر المؤقتة</dt><dd dir="ltr" className={styles.mono}>{credentials.temporaryPassword}</dd></div>
      </dl>
      <div className={styles.formActions}>
        <button type="button" className={styles.secondaryButton} onClick={copy}>
          {copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'تم النسخ' : 'نسخ البيانات'}
        </button>
        {onDismiss && <button type="button" className={styles.secondaryButton} onClick={onDismiss}>تم</button>}
      </div>
    </div>
  );
}
