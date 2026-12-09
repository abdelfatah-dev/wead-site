import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Send } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import { useSelectedChild } from '../../../context/ChildContext.jsx';
import { createRequest } from '../../../services/api.js';
import { REQUEST_TYPES } from '../../../utils/labels.js';
import s from '../family/family.module.css';
import Select from '../../../components/ui/Select.jsx';

const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

// نموذج قصير: النوع، الابن (اختياري)، عنوان، تفاصيل. بيانات ولي الأمر معروفة من الحساب.
export default function NewRequestPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { kids, reload } = useSelectedChild();
  const preset = kids.some((kid) => String(kid.id) === params.get('student')) ? params.get('student') : '';
  const [form, setForm] = useState({ type: preset ? 'student_issue' : '', student: preset, subject: '', body: '' });
  // مفتاح ثابت لنفس النموذج يمنع إنشاء الطلب مرتين لو ضغط الزر مرتين أو أعاد الإرسال بعد خطأ شبكة
  const [clientKey] = useState(newKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const needsChild = form.type === 'student_issue';
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.type) return setError('اختر نوع الطلب.');
    if (needsChild && !form.student) return setError('اختر الابن المعني.');
    if (!form.subject.trim() || !form.body.trim()) return setError('اكتب عنوانًا مختصرًا وتفاصيل الطلب.');
    setBusy(true);
    setError('');
    try {
      const result = await createRequest({ ...form, student: form.student || undefined, clientKey });
      reload();
      navigate(`/dashboard/requests/${result.data.id}`, { replace: true, state: { created: result.message } });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className={s.page}>
      <Link to="/dashboard/requests" className={s.back}><ArrowRight size={16} aria-hidden="true" />العودة إلى طلباتي</Link>
      <Card title="طلب جديد للمركز">
        <form className={s.form} onSubmit={submit} noValidate>
          <fieldset className={s.field} style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ marginBottom: 7 }}>نوع الطلب</legend>
            <div className={s.typeGrid} role="radiogroup" aria-label="نوع الطلب">
              {REQUEST_TYPES.map((type) => (
                <button key={type.value} type="button" role="radio" aria-checked={form.type === type.value}
                  className={`${s.typeOption} ${form.type === type.value ? s.typeOn : ''}`} onClick={() => update({ type: type.value })}>
                  <strong>{type.label}</strong>
                  <small>{type.hint}</small>
                </button>
              ))}
            </div>
          </fieldset>

          {kids.length > 0 && (
            <label className={s.field}>
              {needsChild ? 'الابن المعني' : 'هل الطلب يخص أحد أبنائك؟'}
              <Select className={s.select} value={form.student} onChange={(e) => update({ student: e.target.value })}>
                <option value="">{needsChild ? 'اختر الابن' : 'لا، طلب عام'}</option>
                {kids.map((kid) => <option key={kid.id} value={kid.id}>{kid.name}</option>)}
              </Select>
            </label>
          )}

          <label className={s.field}>
            عنوان مختصر
            <input className={s.input} value={form.subject} maxLength={120} onChange={(e) => update({ subject: e.target.value })} placeholder="مثال: الاستفسار عن موعد الاختبار" />
          </label>

          <label className={s.field}>
            التفاصيل
            <textarea className={s.textarea} value={form.body} maxLength={2000} onChange={(e) => update({ body: e.target.value })} placeholder="اكتب ما تريد إبلاغ المركز به" />
            <small>{form.body.length}/2000</small>
          </label>

          {error && <p className={s.error} role="alert">{error}</p>}
          <div className={s.actions}>
            <button type="submit" className={s.btnPrimary} disabled={busy}><Send size={16} aria-hidden="true" />{busy ? 'جاري الإرسال...' : 'إرسال الطلب'}</button>
            <Link to="/dashboard/requests" className={s.btn}>إلغاء</Link>
          </div>
          <p className={s.note}>سيصلك إشعار عند رد المركز، ويمكنك متابعة الطلب من «طلباتي».</p>
        </form>
      </Card>
    </div>
  );
}
