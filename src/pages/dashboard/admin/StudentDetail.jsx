import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, FileText, Pencil, Users } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getStudent, listHalaqas, updateStudent } from '../../../services/api.js';
import { formatAge, formatJuz } from '../../../utils/format.js';
import { CredentialsNotice, FormFields } from './shared.jsx';
import { ACTIVE_OPTIONS, GENDER_LABELS, GENDER_OPTIONS, useLoader } from './helpers.js';
import SubscriptionPanel from './SubscriptionPanel.jsx';
import ParentPanel from './ParentPanel.jsx';
import StudentAccountPanel from './StudentAccountPanel.jsx';
import styles from '../AdminDirectoryPage.module.css';
import ReportExportPanel from '../../../components/report/ReportExportPanel.jsx';

function EditStudentForm({ student, onSaved, onCancel }) {
  const halaqas = useLoader(() => listHalaqas(), []);
  const fields = [
    { name: 'fullName', label: 'اسم الطالب', required: true },
    { name: 'age', label: 'العمر', type: 'number', required: true, min: 3, max: 100 },
    { name: 'gender', label: 'النوع', type: 'select', required: true, options: GENDER_OPTIONS },
    { name: 'halaqa', label: 'الحلقة', type: 'select', placeholder: 'بدون حلقة', options: (halaqas.data ?? []).map((h) => [h._id, `${h.name} — ${h.teacher?.name ?? ''}`]) },
    { name: 'memorizedJuz', label: 'إجمالي المحفوظ (بالأجزاء)', type: 'number', min: 0, max: 30, step: 0.5, inputMode: 'decimal' },
    { name: 'level', label: 'المستوى الحالي', placeholder: 'مثال: متوسط' },
    { name: 'active', label: 'الحالة', type: 'select', required: true, options: ACTIVE_OPTIONS },
  ];
  return (
    <FormFields
      fields={fields}
      initialValues={{
        fullName: student.fullName,
        age: student.age,
        gender: student.gender,
        halaqa: student.halaqa?._id ?? '',
        memorizedJuz: student.memorizedJuz ?? 0,
        level: student.level ?? '',
        active: String(student.active),
      }}
      onCancel={onCancel}
      onSubmit={async (values) => {
        onSaved(await updateStudent(student._id, {
          ...values,
          age: Number(values.age),
          memorizedJuz: Number(values.memorizedJuz) || 0,
          halaqa: values.halaqa || null,
          active: values.active === 'true',
        }));
      }}
    />
  );
}

export default function StudentDetail({ id }) {
  const navigate = useNavigate();
  const { data: student, loading, error, setData } = useLoader(() => getStudent(id), [id]);
  const [parentCredentials, setParentCredentials] = useState(null);
  const [editing, setEditing] = useState(false);

  const back = (
    <button type="button" className={styles.backButton} onClick={() => navigate('/dashboard/admin/students')}>
      <ArrowRight size={17} />العودة إلى إدارة الطلاب
    </button>
  );

  if (loading) return <div className={styles.detailPage}>{back}<Card><EmptyState>جاري التحميل...</EmptyState></Card></div>;
  if (error || !student) return <div className={styles.detailPage}>{back}<Card><EmptyState icon={Users}>{error || 'الطالب غير موجود.'}</EmptyState></Card></div>;

  return (
    <div className={styles.detailPage}>
      {back}
      <Card>
        <div className={styles.detailHead}>
          <span className={styles.icon}><Users size={23} /></span>
          <div><p className={styles.eyebrow}>ملف الطالب</p><h2>{student.fullName}</h2></div>
          <Badge tone={student.active ? 'success' : 'neutral'}>{student.active ? 'نشط' : 'متوقف'}</Badge>
        </div>

        {editing ? (
          <div style={{ marginTop: 16 }}>
            <EditStudentForm student={student} onCancel={() => setEditing(false)} onSaved={(next) => { setData(next); setEditing(false); }} />
          </div>
        ) : (
          <>
            <dl className={styles.details}>
              <div><dt>العمر</dt><dd>{formatAge(student.age)}</dd></div>
              <div><dt>النوع</dt><dd>{GENDER_LABELS[student.gender] ?? '—'}</dd></div>
              <div>
                <dt>الحلقة</dt>
                <dd>{student.halaqa ? <Link to={`/dashboard/admin/circles/${student.halaqa._id}`}>{student.halaqa.name}</Link> : 'بدون حلقة'}</dd>
              </div>
              <div><dt>المعلم</dt><dd>{student.halaqa?.teacher?.name ?? '—'}</dd></div>
              <div><dt>إجمالي المحفوظ</dt><dd>{formatJuz(student.memorizedJuz)}</dd></div>
              <div><dt>المستوى الحالي</dt><dd>{student.level || 'غير محدد'}</dd></div>
            </dl>
            <div className={styles.rowActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setEditing(true)}><Pencil size={16} />تعديل البيانات</button>
              <Link className={styles.secondaryButton} to={`/dashboard/students/${student._id}`}><FileText size={16} />الملف الشامل (الحفظ والحضور والتكريمات)</Link>
            </div>
          </>
        )}
      </Card>

      <CredentialsNotice credentials={parentCredentials} onDismiss={() => setParentCredentials(null)} />
      {student.parent?._id && (
        <ParentPanel key={student.parent._id} parentId={student.parent._id} currentStudentId={student._id}
          onParentChanged={(updated, credentials) => { setData(updated); setParentCredentials(credentials); }} />
      )}
      <StudentAccountPanel student={student} />
      <SubscriptionPanel studentId={student._id} />
      <ReportExportPanel studentId={student._id} />
    </div>
  );
}
