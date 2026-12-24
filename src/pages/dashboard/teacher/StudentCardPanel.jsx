import { useRef, useState } from 'react';
import { Camera, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import ChoiceGroup from '../../../components/edu/ChoiceGroup.jsx';
import StudentPhoto from '../../../components/edu/StudentPhoto.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import {
  addStudentIncident, deleteStudentIncident, deleteStudentPhoto, getStudentCard, uploadStudentPhoto,
} from '../../../services/api.js';
import { formatDay, todayDay } from '../../../utils/education.js';
import edu from '../../../components/edu/edu.module.css';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';

// كارت الطالب: للطاقم فقط — ولي الأمر لا يرى المشاكل والشكاوى
const KINDS = [['behavior', 'سلوك'], ['parent_complaint', 'شكوى ولي أمر'], ['center_complaint', 'شكوى من المركز'], ['other', 'أخرى']];
const KIND_LABEL = Object.fromEntries(KINDS);
const KIND_TONE = { behavior: 'warning', parent_complaint: 'danger', center_complaint: 'danger', other: 'neutral' };
const SOURCE_LABEL = { daily_evaluation: 'من تقييم الجلسة', import: 'من محادثات قديمة' };

function IncidentForm({ studentId, onAdded, onCancel }) {
  const [form, setForm] = useState({ kind: 'behavior', day: todayDay(), description: '', action: '' });
  const [state, setState] = useState({ saving: false, error: '' });
  const submit = async () => {
    if (!form.description.trim()) return setState({ saving: false, error: 'اكتب وصف المشكلة.' });
    try {
      setState({ saving: true, error: '' });
      const item = await addStudentIncident(studentId, { ...form, action: form.action.trim() || undefined });
      return onAdded(item);
    } catch (err) {
      return setState({ saving: false, error: err.message });
    }
  };
  return (
    <div className={edu.section}>
      <ChoiceGroup label="نوع المشكلة" options={KINDS} value={form.kind} onChange={(kind) => kind && setForm({ ...form, kind })} compact />
      <label className={edu.fieldLabel}>
        التاريخ
        <input className={edu.input} type="date" max={todayDay()} value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} />
      </label>
      <label className={edu.fieldLabel}>
        الوصف
        <textarea className={edu.textarea} rows={3} maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </label>
      <label className={edu.fieldLabel}>
        الإجراء اللي اتاخد (اختياري)
        <input className={edu.input} maxLength={500} value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })} />
      </label>
      {state.error && <p className={admin.formError} role="alert">{state.error}</p>}
      <div className={s.editorActions}>
        <button type="button" className={admin.secondaryButton} onClick={onCancel} disabled={state.saving}>إلغاء</button>
        <button type="button" className={admin.primaryButton} onClick={submit} disabled={state.saving}>{state.saving ? 'جاري الحفظ...' : 'إضافة للكارت'}</button>
      </div>
    </div>
  );
}

export default function StudentCardPanel({ studentId }) {
  const { confirm, toast } = useDialogs();
  const { data, loading, error, setData } = useLoader(() => getStudentCard(studentId), [studentId]);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  if (loading && !data) return <Card title="كارت الطالب"><EmptyState>جاري التحميل...</EmptyState></Card>;
  if (error || !data) return null;
  const { student, attendance, incidents } = data;

  const pickPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const result = await uploadStudentPhoto(studentId, file);
      setData({ ...data, student: { ...student, photoVersion: result.photoVersion } });
      toast('تم رفع الصورة');
    } catch (err) {
      toast(err.message, 'error');
    }
    setBusy(false);
  };
  const removePhoto = async () => {
    if (!(await confirm({ title: 'حذف الصورة؟', description: 'هتتشال صورة الطالب من المنصة.', confirmLabel: 'حذف' }))) return;
    try {
      await deleteStudentPhoto(studentId);
      setData({ ...data, student: { ...student, photoVersion: null } });
    } catch (err) {
      toast(err.message, 'error');
    }
  };
  const remove = async (item) => {
    if (!(await confirm({ title: 'حذف السجل؟', description: 'السجل هيتشال من كارت الطالب.', confirmLabel: 'حذف' }))) return;
    try {
      await deleteStudentIncident(studentId, item.id);
      setData({ ...data, incidents: incidents.filter((i) => i.id !== item.id) });
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <Card title="كارت الطالب" action={<Badge tone="neutral">للطاقم فقط</Badge>}>
      <div className={s.cardHead}>
        <StudentPhoto id={student.id} version={student.photoVersion} name={student.fullName} size={88} />
        <div>
          <dl className={admin.details}>
            <div><dt>حضر</dt><dd>{attendance.present + attendance.late}</dd></div>
            <div><dt>غاب</dt><dd>{attendance.absent}</dd></div>
            <div><dt>بعذر</dt><dd>{attendance.excused}</dd></div>
          </dl>
          {data.canUploadPhoto && (
            <div className={admin.rowActions}>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pickPhoto} />
              <button type="button" className={admin.secondaryButton} onClick={() => fileRef.current?.click()} disabled={busy}>
                <Camera size={16} aria-hidden="true" />{busy ? 'جاري الرفع...' : student.photoVersion ? 'تغيير الصورة' : 'رفع صورة'}
              </button>
              {student.photoVersion && <button type="button" className={s.toggleLink} onClick={removePhoto}>حذف الصورة</button>}
            </div>
          )}
        </div>
      </div>

      <div className={edu.sectionHead}>
        <span><ShieldAlert size={16} aria-hidden="true" /> المشاكل والشكاوى ({incidents.length})</span>
        {!adding && <button type="button" className={s.toggleLink} onClick={() => setAdding(true)}><Plus size={15} aria-hidden="true" />إضافة</button>}
      </div>
      {adding && (
        <IncidentForm studentId={studentId} onCancel={() => setAdding(false)}
          onAdded={(item) => { setData({ ...data, incidents: [item, ...incidents] }); setAdding(false); }} />
      )}
      {incidents.length ? (
        <ul className={s.history}>
          {incidents.map((item) => (
            <li key={item.id} className={s.incident}>
              <div className={s.incidentHead}>
                <Badge tone={KIND_TONE[item.kind]}>{KIND_LABEL[item.kind]}</Badge>
                <small>{formatDay(item.day, { year: true })}{SOURCE_LABEL[item.source] ? ` · ${SOURCE_LABEL[item.source]}` : ''}{item.createdByName ? ` · ${item.createdByName}` : ''}</small>
                {item.canDelete && (
                  <button type="button" className={s.toggleLink} aria-label="حذف السجل" onClick={() => remove(item)}><Trash2 size={15} aria-hidden="true" /></button>
                )}
              </div>
              <p>{item.description}</p>
              {item.action && <p className={s.muted}>الإجراء: {item.action}</p>}
            </li>
          ))}
        </ul>
      ) : !adding && <EmptyState>مفيش مشاكل مسجلة للطالب ده.</EmptyState>}
    </Card>
  );
}
