import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { createProgram, listProgramTypes, listUsers, updateProgram } from '../../../services/api.js';
import { DELIVERY, PROGRAM_STATUS } from './programLabels.js';
import s from '../family/family.module.css';
import p from './programs.module.css';
import Select from '../../../components/ui/Select.jsx';
import ImagePicker from '../site/ImagePicker.jsx';
import { ChipToggle } from '../../../components/ui/Controls.jsx';

const AUDIENCES = [
  { value: 'student', label: 'الطلاب' }, { value: 'parent', label: 'أولياء الأمور' }, { value: 'teacher', label: 'المعلمون' },
  { value: 'supervisor', label: 'المشرفون' }, { value: 'admin', label: 'الإدارة' }, { value: 'all', label: 'الجميع' },
];

const idOf = (item) => item?._id ?? item;

// نموذج البرنامج: إنشاء (بدون program) أو تعديل
export function ProgramForm({ program, onSaved, onCancel }) {
  const types = useLoader(() => listProgramTypes(), []);
  const teachers = useLoader(() => listUsers({ role: 'teacher', active: 'true' }), []);
  const supervisors = useLoader(() => listUsers({ role: 'supervisor', active: 'true' }), []);
  const [form, setForm] = useState(() => ({
    name: program?.name || '',
    type: idOf(program?.type) || '',
    description: program?.description || '',
    imageId: program?.imageId || null,
    audience: program?.audience || '',
    goal: program?.goal || '',
    deliveryMode: program?.deliveryMode || 'in_person',
    status: program?.status || 'draft',
    startDate: program?.startDate || '',
    endDate: program?.endDate || '',
    capacity: program?.capacity ?? '',
    requirements: program?.requirements || '',
    parentRegistration: program?.parentRegistration ?? false,
    teachers: (program?.teachers || []).map(idOf),
    supervisors: (program?.supervisors || []).map(idOf),
    audiences: program?.audiences || [],
  }));
  const [state, setState] = useState({ busy: false, error: '' });
  const [uploading, setUploading] = useState(false);
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));
  const toggle = (key, id) => setForm((current) => ({
    ...current, [key]: current[key].includes(id) ? current[key].filter((item) => item !== id) : [...current[key], id],
  }));

  const submit = async (event) => {
    event.preventDefault();
    setState({ busy: true, error: '' });
    const { audiences, ...rest } = form;
    const body = { ...rest, ...(audiences.length ? { audiences } : {}), capacity: form.capacity === '' ? null : Number(form.capacity), startDate: form.startDate || null, endDate: form.endDate || null };
    try {
      const saved = program ? await updateProgram(program._id, body) : await createProgram(body);
      onSaved(saved);
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  const people = (key, loader) => (
    <div className={p.checks}>
      {(loader.data || []).map((user) => (
        <label key={user._id} className={s.check}><input type="checkbox" checked={form[key].includes(user._id)} onChange={() => toggle(key, user._id)} />{user.name}</label>
      ))}
      {loader.data && !loader.data.length && <span className={s.note}>لا يوجد</span>}
    </div>
  );

  return (
    <form className={s.form} onSubmit={submit}>
      <div className={p.formGrid}>
        <label className={`${s.field} ${p.wide}`}>اسم البرنامج
          <input className={s.input} value={form.name} onChange={set('name')} required maxLength={120} />
        </label>
        <div className={p.wide}>
          <ImagePicker label="صورة البرنامج (اختيارية)" value={form.imageId} onChange={(imageId) => setForm((current) => ({ ...current, imageId }))} onBusy={setUploading} />
        </div>
        <label className={s.field}>نوع البرنامج
          <Select className={s.select} value={form.type} onChange={set('type')} required>
            <option value="">اختر النوع</option>
            {(types.data || []).map((type) => <option key={type._id} value={type._id}>{type.name}</option>)}
            {program?.type && !(types.data || []).some((type) => type._id === idOf(program.type)) && <option value={idOf(program.type)}>{program.type.name}</option>}
          </Select>
        </label>
        <label className={s.field}>طريقة التقديم
          <Select className={s.select} value={form.deliveryMode} onChange={set('deliveryMode')}>
            {Object.entries(DELIVERY).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
        </label>
        <label className={s.field}>الحالة
          <Select className={s.select} value={form.status} onChange={set('status')}>
            {Object.entries(PROGRAM_STATUS).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
          </Select>
        </label>
        <label className={s.field}>السعة <small>(اختياري) أقصى عدد للمقبولين</small>
          <input className={s.input} type="number" min={1} max={5000} value={form.capacity} onChange={set('capacity')} />
        </label>
        <label className={s.field}>تاريخ البداية
          <input className={s.input} type="date" value={form.startDate} onChange={set('startDate')} />
        </label>
        <label className={s.field}>تاريخ النهاية
          <input className={s.input} type="date" value={form.endDate} min={form.startDate || undefined} onChange={set('endDate')} />
        </label>
        <label className={`${s.field} ${p.wide}`}>الوصف
          <textarea className={s.textarea} style={{ minHeight: 80 }} value={form.description} onChange={set('description')} maxLength={1000} />
        </label>
        <div className={`${s.field} ${p.wide}`}>الفئات المستهدفة <small>تحدد من يُوجَّه إليه البرنامج؛ البرامج الموجهة للمعلمين تظهر في «تطوير المعلمين»</small>
          <ChipToggle label="الفئات المستهدفة" value={form.audiences} onChange={(audiences) => setForm((current) => ({ ...current, audiences }))} options={AUDIENCES} />
        </div>
        <label className={s.field}>وصف الفئة
          <input className={s.input} value={form.audience} onChange={set('audience')} maxLength={200} placeholder="مثال: من 8 إلى 12 سنة" />
        </label>
        <label className={s.field}>الهدف
          <input className={s.input} value={form.goal} onChange={set('goal')} maxLength={500} />
        </label>
        <label className={`${s.field} ${p.wide}`}>شروط الالتحاق
          <input className={s.input} value={form.requirements} onChange={set('requirements')} maxLength={500} />
        </label>
        <div className={`${s.field} ${p.wide}`}>معلمو البرنامج <small>يرون كل مجموعات البرنامج ويحدّثون الخطة</small>{people('teachers', teachers)}</div>
        <div className={`${s.field} ${p.wide}`}>مشرفو البرنامج <small>يتابعون كل مجموعات البرنامج</small>{people('supervisors', supervisors)}</div>
        <label className={`${s.check} ${p.wide}`}>
          <input type="checkbox" checked={form.parentRegistration} onChange={set('parentRegistration')} />
          يظهر لأولياء الأمور ويقبل طلبات التسجيل عندما تكون الحالة "مفتوح للتسجيل"
        </label>
      </div>
      {state.error && <p className={s.error} role="alert">{state.error}</p>}
      <div className={s.actions}>
        <button type="submit" className={s.btnPrimary} disabled={state.busy || uploading}>{uploading ? 'انتظر رفع الصورة...' : state.busy ? 'جاري الحفظ...' : program ? 'حفظ التعديلات' : 'إنشاء البرنامج'}</button>
        {onCancel && <button type="button" className={s.btn} onClick={onCancel}>إلغاء</button>}
      </div>
    </form>
  );
}

export default function NewProgramPage() {
  const navigate = useNavigate();
  return (
    <div className={s.page}>
      <Link to="/dashboard/programs" className={s.back}><ArrowRight size={16} aria-hidden="true" />البرامج</Link>
      <Card title="برنامج جديد">
        <ProgramForm onSaved={(program) => navigate(`/dashboard/programs/${program._id}?tab=groups`)} />
      </Card>
    </div>
  );
}
