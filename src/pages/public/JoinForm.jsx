import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, Layers, Monitor, Search, Send, UserPlus, Users } from 'lucide-react';
import Select from '../../components/ui/Select.jsx';
import Loader from '../../components/ui/Loader.jsx';
import { submitJoinRequest, trackJoinRequest } from '../../services/siteApi.js';
import { ageText } from './publicFormat.js';
import s from './JoinForm.module.css';

const EMPTY = { path: '', deliveryPreference: '', applicant: 'child', studentName: '', studentAge: '', gender: '', memorized: '', preferredTime: 'any', guardianName: '', phone: '', notes: '', website: '' };
const STEPS = ['ماذا تريد؟', 'بيانات الطالب', 'التواصل والإرسال'];
const MODES = [['in_person', 'حضوري', 'في مقر المركز', Users], ['online', 'أونلاين', 'من البيت', Monitor], ['any', 'لا يهم', 'المناسب منهما', Check]];
const MODE_TEXT = { in_person: 'حضوري', online: 'أونلاين', any: 'حضوري أو أونلاين' };
const LEVELS = ['لم يبدأ الحفظ بعد', 'أقل من جزء', 'من جزء إلى ٥ أجزاء', 'من ٦ إلى ١٥ جزءًا', 'أكثر من ١٥ جزءًا', 'أتم حفظ القرآن'];
const TIMES = [['any', 'أي وقت'], ['morning', 'صباحًا'], ['afternoon', 'بعد الظهر والعصر'], ['evening', 'المغرب والعشاء']];
const STATUS = {
  new: [1, 'وصلنا طلبك وسنتواصل معك قريبًا.'], contacted: [2, 'تواصلنا معك، ونكمل التفاصيل.'], under_review: [2, 'نراجع الطلب ونختار الحلقة المناسبة.'],
  accepted: [3, 'تم القبول بحمد الله.'], rejected: [0, 'لم نتمكن من قبول الطلب حاليًا. تواصل مع المركز لمعرفة التفاصيل.'],
};
const fixedMode = (program) => (['in_person', 'online'].includes(program?.deliveryMode) ? program.deliveryMode : null);

function check(step, v, program) {
  if (step === 0) {
    if (!v.path) return ['path', 'اختر حلقة تحفيظ أو برنامجًا.'];
    if (v.path === 'program' && !program) return ['program', 'اختر البرنامج.'];
    if (!fixedMode(program) && !v.deliveryPreference) return ['delivery', 'اختر طريقة الدراسة.'];
  }
  if (step === 1) {
    if (v.studentName.trim().length < 3) return ['studentName', 'اكتب الاسم (3 أحرف على الأقل).'];
    if (!(Number(v.studentAge) >= 3 && Number(v.studentAge) <= 80)) return ['studentAge', 'اكتب العمر بين 3 و80 سنة.'];
    if (!v.gender) return ['gender', 'اختر النوع.'];
  }
  if (step === 2) {
    if (v.applicant === 'child' && v.guardianName.trim().length < 3) return ['guardianName', 'اكتب اسم ولي الأمر (3 أحرف على الأقل).'];
    if (!/^[\d\s+٠-٩-]{10,16}$/.test(v.phone.trim())) return ['phone', 'اكتب رقم هاتف صحيحًا مثل 01012345678.'];
  }
  return null;
}

function Choice({ name, value, current, onPick, icon: Icon, title, text }) {
  return (
    <label className={`${s.choice} ${current === value ? s.choiceOn : ''}`}>
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => onPick(value)} />
      {Icon && <span className={s.choiceIcon}><Icon size={20} aria-hidden="true" /></span>}
      <span><strong>{title}</strong>{text && <small>{text}</small>}</span>
    </label>
  );
}

// متابعة طلب سابق برقمه ورقم الهاتف (الحالة فقط، بلا أي أسماء)
function Track({ initial, onBack }) {
  const [form, setForm] = useState({ number: initial || '', phone: '' });
  const [state, setState] = useState({ busy: false, error: '', data: null });
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', data: null });
    try { setState({ busy: false, error: '', data: await trackJoinRequest({ number: Number(form.number), phone: form.phone }) }); } catch (err) { setState({ busy: false, error: err.message, data: null }); }
  };
  const [stage, text] = STATUS[state.data?.status] || [];
  return (
    <form className={s.card} onSubmit={submit}>
      <h3 className={s.title}>متابعة طلب سابق</h3>
      <div className={s.grid}>
        <label className={s.field}><span>رقم الطلب</span><input inputMode="numeric" dir="ltr" required value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value.replace(/\D/g, '') })} /></label>
        <label className={s.field}><span>رقم الهاتف المسجل في الطلب</span><input type="tel" inputMode="tel" dir="ltr" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
      </div>
      {state.busy && <Loader text="جاري البحث عن الطلب" />}
      {state.error && <p className={s.error} role="alert">{state.error}</p>}
      {state.data && (
        <div className={s.track} role="status">
          {stage > 0 && <ol className={s.timeline}>{['استلمنا الطلب', 'التواصل والمراجعة', 'القبول'].map((label, i) => <li key={label} className={i < stage ? s.reached : ''}>{label}</li>)}</ol>}
          <p>{text}{state.data.status === 'accepted' && (state.data.placed ? ' حُددت الحلقة، وبيانات الدخول تصلك من المركز.' : ' سنحدد الحلقة ونخبرك.')}</p>
        </div>
      )}
      <div className={s.actions}>
        <button type="button" className={s.back} onClick={onBack}><ArrowRight size={18} aria-hidden="true" />طلب جديد</button>
        <button type="submit" className={s.next} disabled={state.busy}><Search size={18} aria-hidden="true" />اعرف الحالة</button>
      </div>
    </form>
  );
}

// نموذج طلب الانضمام في ثلاث خطوات قصيرة، والمدخلات تبقى كما هي عند أي خطأ
export default function JoinForm({ programs, program, onProgramChange }) {
  const [values, setValues] = useState(EMPTY);
  const [step, setStep] = useState(0);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null);
  const [tracking, setTracking] = useState(null);
  const card = useRef(null);

  // اختيار برنامج من بطاقته يحدد المسار مباشرة
  const path = program ? 'program' : values.path;
  const current = { ...values, path };
  const selected = path === 'program' ? programs.find((p) => String(p.id) === program) : null;
  const mode = fixedMode(selected) || values.deliveryPreference;

  const put = (patch) => { setValues((v) => ({ ...v, ...patch })); setError(null); };
  const set = (name) => (event) => put({ [name]: event.target.value });
  const show = (n) => { setStep(n); setError(null); };
  // بداية البطاقة تظهر مع كل خطوة وبعد الإرسال (على الهاتف تكون الأزرار أسفل الشاشة)
  const seen = useRef(false);
  useEffect(() => { if (seen.current) card.current?.scrollIntoView({ block: 'start' }); seen.current = true; }, [step, done]);
  const fail = ([field, text]) => { setError({ field, text }); document.getElementById(`join-${field}`)?.focus(); };

  const submit = async (event) => {
    event.preventDefault();
    const invalid = check(step, current, selected);
    if (invalid) { fail(invalid); return; }
    if (step < 2) { show(step + 1); return; }
    setSending(true);
    try {
      const self = values.applicant === 'self';
      const result = await submitJoinRequest({
        guardianName: self ? values.studentName : values.guardianName, phone: values.phone, studentName: values.studentName, studentAge: Number(values.studentAge),
        gender: values.gender, deliveryPreference: mode, program: selected ? program : undefined, applicant: values.applicant,
        memorized: values.memorized || undefined, preferredTime: values.preferredTime, notes: values.notes, website: values.website,
      });
      setDone({ number: result.data?.number });
    } catch (err) {
      setError({ field: null, text: err.message });
    } finally {
      setSending(false);
    }
  };
  const again = (sibling) => {
    setValues(sibling ? { ...EMPTY, guardianName: values.guardianName, phone: values.phone, path: values.path, deliveryPreference: values.deliveryPreference } : EMPTY);
    if (!sibling) onProgramChange('');
    setDone(null);
    show(sibling ? 1 : 0);
  };

  if (tracking !== null) return <Track initial={tracking} onBack={() => setTracking(null)} />;
  if (done) {
    return (
      <div className={`${s.card} ${s.done}`} role="status" ref={card}>
        <CheckCircle2 size={48} aria-hidden="true" />
        <h3>تم استلام طلبك</h3>
        {done.number && <p className={s.number}>رقم الطلب <strong>{done.number}</strong></p>}
        <p>احتفظ بالرقم لمتابعة الحالة. سنتواصل معك على الهاتف لتحديد الحلقة والموعد، وعند القبول تصلك بيانات الدخول من المركز.</p>
        <div className={s.doneActions}>
          {values.applicant === 'child' && <button type="button" className={s.next} onClick={() => again(true)}><UserPlus size={18} aria-hidden="true" />إضافة أخ أو أخت</button>}
          <button type="button" className={s.back} onClick={() => setTracking(done.number ? String(done.number) : '')}>متابعة الطلب</button>
          <button type="button" className={s.back} onClick={() => again(false)}>طلب جديد</button>
        </div>
      </div>
    );
  }

  const bad = (name) => (error?.field === name ? <small id={`join-${name}-err`} className={s.error} role="alert">{error.text}</small> : null);
  const field = (name, label, props = {}) => (
    <label className={s.field} htmlFor={`join-${name}`}>
      <span>{label}</span>
      <input id={`join-${name}`} name={name} value={values[name]} onChange={set(name)} aria-invalid={error?.field === name} aria-describedby={error?.field === name ? `join-${name}-err` : undefined} {...props} />
      {bad(name)}
    </label>
  );
  const self = values.applicant === 'self';

  return (
    <form className={s.card} onSubmit={submit} noValidate ref={card}>
      <ol className={s.steps} aria-label="خطوات الطلب">
        {STEPS.map((label, i) => (
          <li key={label} className={`${i === step ? s.stepNow : ''} ${i < step ? s.stepDone : ''}`} aria-current={i === step ? 'step' : undefined}>
            <button type="button" disabled={i >= step} onClick={() => show(i)}><i>{i < step ? <Check size={14} aria-hidden="true" /> : i + 1}</i><span>{label}</span></button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          <fieldset className={s.group} id="join-path" tabIndex={-1}>
            <legend>نوع الالتحاق</legend>
            <div className={s.two}>
              <Choice name="path" value="regular" current={path} onPick={() => { onProgramChange(''); put({ path: 'regular' }); }} icon={BookOpen} title="حلقة تحفيظ" text="حفظ ومراجعة منتظمة مع معلم" />
              {programs.length > 0 && <Choice name="path" value="program" current={path} onPick={() => put({ path: 'program' })} icon={Layers} title="برنامج محدد" text="من برامج المركز المتاحة" />}
            </div>
            {bad('path')}
          </fieldset>
          {path === 'program' && (
            <label className={s.field} htmlFor="join-program">
              <span>البرنامج</span>
              <Select id="join-program" value={program} onChange={(e) => { onProgramChange(e.target.value); put({ path: 'program' }); }}>
                <option value="">اختر البرنامج</option>
                {programs.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
              </Select>
              {bad('program')}
            </label>
          )}
          {fixedMode(selected) ? <p className={s.fixed}>الدراسة في هذا البرنامج <strong>{MODE_TEXT[mode]}</strong>.</p> : (
            <fieldset className={s.group} id="join-delivery" tabIndex={-1}>
              <legend>طريقة الدراسة</legend>
              <div className={s.three}>{MODES.map(([value, title, text, icon]) => <Choice key={value} name="delivery" value={value} current={values.deliveryPreference} onPick={(v) => put({ deliveryPreference: v })} icon={icon} title={title} text={text} />)}</div>
              {bad('delivery')}
            </fieldset>
          )}
        </>
      )}

      {step === 1 && (
        <>
          <fieldset className={s.group}>
            <legend>الطلب لمن؟</legend>
            <div className={s.two}>
              <Choice name="applicant" value="child" current={values.applicant} onPick={(v) => put({ applicant: v })} title="لابني أو ابنتي" />
              <Choice name="applicant" value="self" current={values.applicant} onPick={(v) => put({ applicant: v })} title="لي أنا" />
            </div>
          </fieldset>
          <div className={s.grid}>
            {field('studentName', self ? 'اسمك الكامل' : 'اسم الطالب', { maxLength: 80, autoComplete: self ? 'name' : 'off', required: true })}
            {field('studentAge', 'العمر', { type: 'number', inputMode: 'numeric', min: 3, max: 80, required: true })}
            <label className={s.field} htmlFor="join-gender"><span>النوع</span>
              <Select id="join-gender" value={values.gender} onChange={set('gender')}><option value="">اختر</option><option value="male">ذكر</option><option value="female">أنثى</option></Select>
              {bad('gender')}
            </label>
            <label className={s.field} htmlFor="join-memorized"><span>مقدار الحفظ الحالي</span>
              <Select id="join-memorized" value={values.memorized} onChange={set('memorized')}><option value="">اختياري</option>{LEVELS.map((x) => <option key={x} value={x}>{x}</option>)}</Select>
            </label>
            <label className={`${s.field} ${s.full}`} htmlFor="join-time"><span>الوقت المناسب</span>
              <Select id="join-time" value={values.preferredTime} onChange={set('preferredTime')}>{TIMES.map(([v, x]) => <option key={v} value={v}>{x}</option>)}</Select>
            </label>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <div className={s.grid}>
            {!self && field('guardianName', 'اسم ولي الأمر', { autoComplete: 'name', maxLength: 80, required: true })}
            <div className={self ? s.full : ''}>{field('phone', 'رقم الهاتف (واتساب إن أمكن)', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', dir: 'ltr', maxLength: 16, required: true })}</div>
            <label className={`${s.field} ${s.full}`} htmlFor="join-notes"><span>ملاحظات (اختياري)</span><textarea id="join-notes" rows={3} maxLength={500} value={values.notes} onChange={set('notes')} placeholder="أي شيء تحب أن نعرفه قبل التواصل" /></label>
          </div>
          <dl className={s.review}>
            <div><dt>الالتحاق</dt><dd>{selected ? selected.name : 'حلقة تحفيظ'}</dd></div>
            <div><dt>الدراسة</dt><dd>{MODE_TEXT[mode]}</dd></div>
            <div><dt>الطالب</dt><dd>{values.studentName}، {ageText(values.studentAge)}</dd></div>
          </dl>
        </>
      )}

      {/* حقل فخ للبرامج الآلية — مخفي عن المستخدمين وقارئ الشاشة */}
      <div className={s.trap} aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={values.website} onChange={set('website')} /></label></div>
      {error && !error.field && <p className={s.error} role="alert">{error.text}</p>}
      <div className={s.actions}>
        {step > 0 && <button type="button" className={s.back} onClick={() => show(step - 1)} disabled={sending}><ArrowRight size={18} aria-hidden="true" />السابق</button>}
        <button type="submit" className={s.next} disabled={sending}>
          {step < 2 ? <>التالي<ArrowLeft size={18} aria-hidden="true" /></> : <><Send size={18} aria-hidden="true" />{sending ? 'جاري الإرسال...' : 'إرسال الطلب'}</>}
        </button>
      </div>
      <p className={s.foot}>نستخدم بياناتك للتواصل بخصوص الطلب فقط. <button type="button" onClick={() => setTracking('')}>عندي طلب سابق</button></p>
    </form>
  );
}
