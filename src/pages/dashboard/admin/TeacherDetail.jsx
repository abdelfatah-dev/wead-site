import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, GraduationCap, KeyRound, Pencil } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getUser, resetUserPassword, updateUser } from '../../../services/api.js';
import { CredentialsNotice, FormFields } from './shared.jsx';
import { ACTIVE_OPTIONS, GENDER_LABELS, GENDER_OPTIONS, useLoader } from './helpers.js';
import styles from '../AdminDirectoryPage.module.css';

// ملف المعلم أو المشرف (role)
export default function TeacherDetail({ id, role = 'teacher' }) {
  const isSupervisor = role === 'supervisor';
  const section = isSupervisor ? 'supervisors' : 'teachers';
  const navigate = useNavigate();
  const { data: teacher, loading, error, setData, reload } = useLoader(() => getUser(id), [id]);
  const [editing, setEditing] = useState(false);
  const [credentials, setCredentials] = useState(null);
  const [actionError, setActionError] = useState('');

  const back = (
    <button type="button" className={styles.backButton} onClick={() => navigate(`/dashboard/admin/${section}`)}>
      <ArrowRight size={17} />{isSupervisor ? 'العودة إلى إدارة المشرفين' : 'العودة إلى إدارة المعلمين'}
    </button>
  );

  if (loading && !teacher) return <div className={styles.detailPage}>{back}<Card><EmptyState>جاري التحميل...</EmptyState></Card></div>;
  if (error || !teacher || teacher.role !== role) {
    return <div className={styles.detailPage}>{back}<Card><EmptyState icon={GraduationCap}>{error || (isSupervisor ? 'المشرف غير موجود.' : 'المعلم غير موجود.')}</EmptyState></Card></div>;
  }

  const resetPassword = async () => {
    if (!window.confirm(`إنشاء كلمة سر مؤقتة جديدة لـ ${teacher.name}؟ كلمة السر الحالية ستتوقف.`)) return;
    try {
      setActionError('');
      setCredentials(await resetUserPassword(teacher._id));
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  };

  return (
    <div className={styles.detailPage}>
      {back}
      <CredentialsNotice credentials={credentials} onDismiss={() => setCredentials(null)} />
      <Card>
        <div className={styles.detailHead}>
          <span className={styles.icon}><GraduationCap size={23} /></span>
          <div><p className={styles.eyebrow}>{isSupervisor ? 'ملف المشرف' : 'ملف المعلم'}</p><h2>{teacher.name}</h2></div>
          <Badge tone={teacher.active ? 'success' : 'neutral'}>{teacher.active ? 'نشط' : 'متوقف'}</Badge>
        </div>

        {editing ? (
          <div style={{ marginTop: 16 }}>
            <FormFields
              fields={[
                { name: 'name', label: 'الاسم', required: true },
                { name: 'phone', label: 'رقم الهاتف', required: true, dir: 'ltr', inputMode: 'tel' },
                { name: 'gender', label: 'النوع', type: 'select', options: GENDER_OPTIONS },
                { name: 'active', label: 'الحالة', type: 'select', required: true, options: ACTIVE_OPTIONS },
              ]}
              initialValues={{ name: teacher.name, phone: teacher.phone, gender: teacher.gender ?? '', active: String(teacher.active) }}
              onCancel={() => setEditing(false)}
              onSubmit={async (values) => {
                const updated = await updateUser(teacher._id, {
                  ...values,
                  gender: values.gender || undefined,
                  active: values.active === 'true',
                });
                setData({ ...teacher, ...updated });
                setEditing(false);
              }}
            />
          </div>
        ) : (
          <>
            <dl className={styles.details}>
              <div><dt>رقم الدخول</dt><dd dir="ltr" style={{ textAlign: 'start' }}>{teacher.phone}</dd></div>
              <div><dt>النوع</dt><dd>{GENDER_LABELS[teacher.gender] ?? '—'}</dd></div>
              <div><dt>عدد الطلاب</dt><dd>{teacher.studentsCount ?? 0} طالب</dd></div>
              <div><dt>كلمة السر</dt><dd>{teacher.mustChangePassword ? 'مؤقتة (لم تُغيّر بعد)' : 'تم تغييرها'}</dd></div>
              <div className={styles.full}>
                <dt>{isSupervisor ? 'الحلقات التي يشرف عليها' : 'الحلقات المسندة'}</dt>
                <dd>
                  {teacher.halaqas?.length ? (
                    <span className={styles.chips}>
                      {teacher.halaqas.map((h) => (
                        <Link key={h._id} className={styles.chip} to={`/dashboard/admin/circles/${h._id}`}>{h.name}</Link>
                      ))}
                    </span>
                  ) : 'لا توجد حلقات'}
                </dd>
              </div>
            </dl>
            {actionError && <p className={styles.formError} role="alert">{actionError}</p>}
            <div className={styles.rowActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setEditing(true)}><Pencil size={16} />تعديل البيانات</button>
              <button type="button" className={styles.secondaryButton} onClick={resetPassword}><KeyRound size={16} />كلمة سر مؤقتة جديدة</button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
