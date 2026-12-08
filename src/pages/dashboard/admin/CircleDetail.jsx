import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, Eye, Pencil } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getHalaqa, listUsers, updateHalaqa } from '../../../services/api.js';
import { formatAge, formatDate, formatJuz } from '../../../utils/format.js';
import { scheduleText } from '../../../utils/education.js';
import { FormFields } from './shared.jsx';
import { useLoader } from './helpers.js';
import styles from '../AdminDirectoryPage.module.css';

function EditCircleForm({ halaqa, onSaved, onCancel }) {
  const teachers = useLoader(() => listUsers({ role: 'teacher' }), []);
  const supervisors = useLoader(() => listUsers({ role: 'supervisor' }), []);
  return (
    <FormFields
      fields={[
        { name: 'name', label: 'اسم الحلقة', required: true },
        { name: 'teacher', label: 'المعلم المسؤول', type: 'select', required: true, options: (teachers.data ?? []).map((t) => [t._id, t.active ? t.name : `${t.name} (متوقف)`]) },
        { name: 'days', label: 'أيام الحلقة', type: 'days', full: true },
        { name: 'startTime', label: 'وقت البداية', type: 'time' },
        { name: 'supervisor', label: 'المشرف', type: 'select', placeholder: 'بدون مشرف', options: (supervisors.data ?? []).map((t) => [t._id, t.active ? t.name : `${t.name} (متوقف)`]) },
        { name: 'location', label: 'المكان' },
        { name: 'active', label: 'الحالة', type: 'select', required: true, options: [['true', 'نشطة'], ['false', 'متوقفة']] },
      ]}
      initialValues={{
        name: halaqa.name,
        teacher: halaqa.teacher?._id ?? '',
        // الأيام المستنتجة من نص المواعيد القديم تظهر مختارة لتأكيدها
        days: halaqa.effectiveDays ?? [],
        startTime: halaqa.startTime ?? '',
        supervisor: halaqa.supervisor?._id ?? '',
        location: halaqa.location ?? '',
        active: String(halaqa.active),
      }}
      onCancel={onCancel}
      onSubmit={async (values) => {
        await updateHalaqa(halaqa._id, {
          ...values,
          days: values.days || [],
          startTime: values.startTime || null,
          supervisor: values.supervisor || null,
          active: values.active === 'true',
        });
        onSaved();
      }}
    />
  );
}

export default function CircleDetail({ id }) {
  const navigate = useNavigate();
  const { data: halaqa, loading, error, reload } = useLoader(() => getHalaqa(id), [id]);
  const [editing, setEditing] = useState(false);

  const back = (
    <button type="button" className={styles.backButton} onClick={() => navigate('/dashboard/admin/circles')}>
      <ArrowRight size={17} />العودة إلى إدارة الحلقات
    </button>
  );

  if (loading && !halaqa) return <div className={styles.detailPage}>{back}<Card><EmptyState>جاري التحميل...</EmptyState></Card></div>;
  if (error || !halaqa) return <div className={styles.detailPage}>{back}<Card><EmptyState icon={BookOpenCheck}>{error || 'الحلقة غير موجودة.'}</EmptyState></Card></div>;

  return (
    <div className={styles.detailPage}>
      {back}
      <Card>
        <div className={styles.detailHead}>
          <span className={styles.icon}><BookOpenCheck size={23} /></span>
          <div><p className={styles.eyebrow}>ملف الحلقة</p><h2>{halaqa.name}</h2></div>
          <Badge tone={halaqa.active ? 'success' : 'neutral'}>{halaqa.active ? 'نشطة' : 'متوقفة'}</Badge>
        </div>

        {editing ? (
          <div style={{ marginTop: 16 }}>
            <EditCircleForm halaqa={halaqa} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); }} />
          </div>
        ) : (
          <>
            <dl className={styles.details}>
              <div>
                <dt>المعلم المسؤول</dt>
                <dd>{halaqa.teacher ? <Link to={`/dashboard/admin/teachers/${halaqa.teacher._id}`}>{halaqa.teacher.name}</Link> : '—'}</dd>
              </div>
              <div><dt>المواعيد</dt><dd>{scheduleText(halaqa)}</dd></div>
              <div><dt>المشرف</dt><dd>{halaqa.supervisor?.name ?? 'بدون مشرف'}</dd></div>
              <div><dt>المكان</dt><dd>{halaqa.location || 'غير محدد'}</dd></div>
              <div><dt>آخر تقرير</dt><dd>{halaqa.lastReportDate ? formatDate(halaqa.lastReportDate) : 'لا يوجد'}</dd></div>
            </dl>
            <div className={styles.rowActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setEditing(true)}><Pencil size={16} />تعديل البيانات</button>
            </div>
          </>
        )}
      </Card>

      <Card title={`طلاب الحلقة (${halaqa.studentsCount} نشط)`}>
        {halaqa.students?.length ? (
          <div className={styles.tableWrap}>
            <table>
              <thead><tr><th>الطالب</th><th>العمر</th><th>المحفوظ</th><th>المستوى</th><th>الحالة</th><th><span className="srOnly">تفاصيل</span></th></tr></thead>
              <tbody>
                {halaqa.students.map((s) => (
                  <tr key={s._id}>
                    <td><strong>{s.fullName}</strong></td>
                    <td>{formatAge(s.age)}</td>
                    <td>{formatJuz(s.memorizedJuz)}</td>
                    <td>{s.level || '—'}</td>
                    <td><Badge tone={s.active ? 'success' : 'neutral'}>{s.active ? 'نشط' : 'متوقف'}</Badge></td>
                    <td><Link className={styles.viewLink} to={`/dashboard/admin/students/${s._id}`}><Eye size={16} />عرض</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState>لا يوجد طلاب في هذه الحلقة. أسند الطلاب من صفحة الطالب.</EmptyState>
        )}
      </Card>
    </div>
  );
}
