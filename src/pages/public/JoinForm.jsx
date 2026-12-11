import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import Select from '../../components/ui/Select.jsx';
import { submitJoinRequest } from '../../services/siteApi.js';
import s from './PublicHome.module.css';

const EMPTY = { guardianName: '', phone: '', studentName: '', studentAge: '', gender: '', deliveryPreference: 'any', notes: '', website: '' };

function validate(values) {
  if (values.guardianName.trim().length < 3) return ['guardianName', 'اكتب اسم ولي الأمر (3 أحرف على الأقل).'];
  if (!/^[\d\s+٠-٩-]{10,16}$/.test(values.phone.trim())) return ['phone', 'اكتب رقم هاتف صحيحًا مثل 01012345678.'];
  if (values.studentName.trim().length < 3) return ['studentName', 'اكتب اسم الطالب (3 أحرف على الأقل).'];
  if (values.studentAge && !(Number(values.studentAge) >= 3 && Number(values.studentAge) <= 80)) return ['studentAge', 'العمر بين 3 و80 سنة.'];
  return null;
}

// نموذج طلب الانضمام: حقول قليلة، والمدخلات تبقى كما هي عند أي خطأ
export default function JoinForm({ programs, program, onProgramChange }) {
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null);

  const set = (name) => (event) => { setValues((v) => ({ ...v, [name]: event.target.value })); setError(null); };

  const submit = async (event) => {
    event.preventDefault();
    const invalid = validate(values);
    if (invalid) {
      setError({ field: invalid[0], text: invalid[1] });
      document.getElementById(`join-${invalid[0]}`)?.focus();
      return;
    }
    setSending(true);
    try {
      const result = await submitJoinRequest({
        ...values,
        studentAge: values.studentAge ? Number(values.studentAge) : undefined,
        gender: values.gender || undefined,
        program: program || undefined,
      });
      setDone(result.data?.number ?? true);
      setValues(EMPTY);
      onProgramChange('');
    } catch (err) {
      setError({ field: null, text: err.message });
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div className={`${s.joinCard} ${s.joinDone}`} role="status">
        <CheckCircle2 size={44} aria-hidden="true" />
        <h3>تم استلام طلبك</h3>
        {typeof done === 'number' && <p>رقم الطلب: <strong>#{done}</strong></p>}
        <p>سيتواصل معك فريق المركز قريبًا على رقم الهاتف الذي أرسلته.</p>
        <button type="button" className={s.btnGhostDark} onClick={() => setDone(null)}>إرسال طلب آخر</button>
      </div>
    );
  }

  const fieldError = (name) => (error?.field === name ? error.text : null);
  const field = (name, label, props = {}) => (
    <label className={s.field} htmlFor={`join-${name}`}>
      <span>{label}</span>
      <input id={`join-${name}`} name={name} value={values[name]} onChange={set(name)} aria-invalid={Boolean(fieldError(name))}
        aria-describedby={fieldError(name) ? `join-${name}-err` : undefined} {...props} />
      {fieldError(name) && <small id={`join-${name}-err`} className={s.fieldError}>{fieldError(name)}</small>}
    </label>
  );

  return (
    <form className={s.joinCard} onSubmit={submit} noValidate>
      <div className={s.formGrid}>
        {field('guardianName', 'اسم ولي الأمر', { autoComplete: 'name', maxLength: 80, required: true })}
        {field('phone', 'رقم الهاتف (واتساب إن أمكن)', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', dir: 'ltr', maxLength: 16, required: true })}
        {field('studentName', 'اسم الطالب', { maxLength: 80, required: true })}
        {field('studentAge', 'عمر الطالب', { type: 'number', inputMode: 'numeric', min: 3, max: 80 })}
        <label className={s.field} htmlFor="join-gender">
          <span>النوع</span>
          <Select id="join-gender" value={values.gender} onChange={set('gender')}>
            <option value="">—</option><option value="male">ذكر</option><option value="female">أنثى</option>
          </Select>
        </label>
        <label className={s.field} htmlFor="join-delivery">
          <span>طريقة الدراسة المفضلة</span>
          <Select id="join-delivery" value={values.deliveryPreference} onChange={set('deliveryPreference')}>
            <option value="any">لا يهم</option><option value="in_person">حضوري</option><option value="online">أونلاين</option>
          </Select>
        </label>
        {programs.length > 0 && (
          <label className={`${s.field} ${s.full}`} htmlFor="join-program">
            <span>البرنامج (اختياري)</span>
            <Select id="join-program" value={program} onChange={(e) => onProgramChange(e.target.value)}>
              <option value="">سيحدده المركز معي</option>
              {programs.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
            </Select>
          </label>
        )}
        <label className={`${s.field} ${s.full}`} htmlFor="join-notes">
          <span>ملاحظات (اختياري)</span>
          <textarea id="join-notes" rows={3} maxLength={500} value={values.notes} onChange={set('notes')} placeholder="مثل: مقدار الحفظ الحالي أو الأوقات المناسبة" />
        </label>
        {/* حقل فخ للبرامج الآلية — مخفي عن المستخدمين وقارئ الشاشة */}
        <div className={s.trap} aria-hidden="true">
          <label>Website<input tabIndex={-1} autoComplete="off" value={values.website} onChange={set('website')} /></label>
        </div>
      </div>
      {error && !error.field && <p className={s.formError} role="alert">{error.text}</p>}
      <button type="submit" className={s.btnSubmit} disabled={sending}>
        <Send size={18} aria-hidden="true" />{sending ? 'جاري الإرسال...' : 'إرسال الطلب'}
      </button>
      <p className={s.privacy}>نستخدم بياناتك للتواصل معك بخصوص الطلب فقط، ولا تُنشر.</p>
    </form>
  );
}
