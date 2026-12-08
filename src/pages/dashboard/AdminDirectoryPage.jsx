import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpenCheck, Eye, GraduationCap, Plus, RefreshCw, Search, ShieldCheck, Users, X } from 'lucide-react';
import Card from '../../components/dashboard/Card.jsx';
import Badge from '../../components/dashboard/Badge.jsx';
import EmptyState from '../../components/dashboard/EmptyState.jsx';
import SubscriptionBadge from '../../components/dashboard/SubscriptionBadge.jsx';
import {
  createHalaqa, createStudent, createUser, listHalaqas, listStudents, listUsers,
} from '../../services/api.js';
import { formatAge, formatJuz } from '../../utils/format.js';
import { scheduleText } from '../../utils/education.js';
import { CredentialsNotice, FormFields } from './admin/shared.jsx';
import { GENDER_OPTIONS, useLoader } from './admin/helpers.js';
import StudentDetail from './admin/StudentDetail.jsx';
import TeacherDetail from './admin/TeacherDetail.jsx';
import CircleDetail from './admin/CircleDetail.jsx';
import styles from './AdminDirectoryPage.module.css';

const activeBadge = (active, feminine = false) => (
  <Badge tone={active ? 'success' : 'neutral'}>{active ? (feminine ? 'نشطة' : 'نشط') : (feminine ? 'متوقفة' : 'متوقف')}</Badge>
);

// كل قسم: طريقة التحميل، الأعمدة، وشكل الصف
const SECTIONS = {
  students: {
    title: 'إدارة الطلاب',
    singular: 'طالب',
    description: 'ملفات الطلاب والحلقات وأولياء الأمور والاشتراكات.',
    icon: Users,
    searchPlaceholder: 'ابحث باسم الطالب',
    load: (params) => listStudents(params),
    columns: ['اسم الطالب', 'الحلقة', 'المحفوظ', 'الاشتراك', 'الحالة'],
    row: (s) => [
      <><strong>{s.fullName}</strong><small>{formatAge(s.age)} · ولي الأمر: {s.parent?.name ?? '—'}</small></>,
      <><span>{s.halaqa?.name ?? 'بدون حلقة'}</span><small>{s.halaqa?.teacher?.name ?? ''}</small></>,
      formatJuz(s.memorizedJuz),
      s.subscriptionStatus ? <SubscriptionBadge status={s.subscriptionStatus} /> : <Badge tone="neutral">لا يوجد</Badge>,
      activeBadge(s.active),
    ],
  },
  teachers: {
    title: 'إدارة المعلمين',
    singular: 'معلم',
    description: 'حسابات المعلمين والحلقات المسندة لكل معلم.',
    icon: GraduationCap,
    searchPlaceholder: 'ابحث بالاسم أو رقم الهاتف',
    load: (params) => listUsers({ ...params, role: 'teacher' }),
    columns: ['اسم المعلم', 'الحلقات', 'الطلاب', 'الحالة'],
    row: (t) => [
      <><strong>{t.name}</strong><small dir="ltr">{t.phone}</small></>,
      t.halaqas?.length ? t.halaqas.map((h) => h.name).join('، ') : 'لا توجد',
      `${t.studentsCount ?? 0} طالب`,
      activeBadge(t.active),
    ],
  },
  supervisors: {
    title: 'إدارة المشرفين',
    singular: 'مشرف',
    description: 'المشرفون يتابعون حلقات محددة (عرض فقط، بدون تعديل السجلات).',
    icon: ShieldCheck,
    searchPlaceholder: 'ابحث بالاسم أو رقم الهاتف',
    load: (params) => listUsers({ ...params, role: 'supervisor' }),
    columns: ['اسم المشرف', 'الحلقات', 'الطلاب', 'الحالة'],
    row: (t) => [
      <><strong>{t.name}</strong><small dir="ltr">{t.phone}</small></>,
      t.halaqas?.length ? t.halaqas.map((h) => h.name).join('، ') : 'لا توجد',
      `${t.studentsCount ?? 0} طالب`,
      activeBadge(t.active),
    ],
  },
  circles: {
    title: 'إدارة الحلقات',
    singular: 'حلقة',
    description: 'الحلقات والمعلمون والمواعيد وعدد الطلاب.',
    icon: BookOpenCheck,
    searchPlaceholder: 'ابحث باسم الحلقة',
    load: (params) => listHalaqas(params),
    columns: ['اسم الحلقة', 'المعلم المسؤول', 'المواعيد', 'الطلاب', 'الحالة'],
    row: (h) => [
      <><strong>{h.name}</strong><small>{h.location || ''}</small></>,
      h.teacher?.name ?? '—',
      scheduleText(h),
      `${h.studentsCount ?? 0} طالب`,
      activeBadge(h.active, true),
    ],
  },
};

// ===== نماذج الإضافة =====
function CreateStudentForm({ onCreated, onCancel }) {
  const halaqas = useLoader(() => listHalaqas({ active: 'true' }), []);
  const fields = [
    { name: 'fullName', label: 'اسم الطالب رباعيًا', required: true },
    { name: 'age', label: 'العمر', type: 'number', required: true, min: 3, max: 100, inputMode: 'numeric' },
    { name: 'gender', label: 'النوع', type: 'select', required: true, options: GENDER_OPTIONS },
    { name: 'halaqa', label: 'الحلقة', type: 'select', placeholder: 'بدون حلقة الآن', options: (halaqas.data ?? []).map((h) => [h._id, `${h.name} — ${h.teacher?.name ?? ''}`]) },
    { name: 'parentPhone', label: 'رقم هاتف ولي الأمر', required: true, dir: 'ltr', inputMode: 'tel', hint: 'لو الرقم مسجل قبل كده الطالب هيتربط بنفس الحساب.' },
    { name: 'parentName', label: 'اسم ولي الأمر', hint: 'مطلوب فقط لو ولي الأمر جديد.' },
  ];
  return (
    <FormFields
      fields={fields}
      submitLabel="إضافة الطالب"
      onCancel={onCancel}
      onSubmit={async (values) => {
        const result = await createStudent({ ...values, age: Number(values.age), halaqa: values.halaqa || null });
        onCreated(result.parentCredentials);
      }}
    />
  );
}

function CreateTeacherForm({ onCreated, onCancel, role = 'teacher' }) {
  const fields = [
    { name: 'name', label: role === 'supervisor' ? 'اسم المشرف' : 'اسم المعلم', required: true },
    { name: 'phone', label: 'رقم الهاتف (رقم الدخول)', required: true, dir: 'ltr', inputMode: 'tel' },
    { name: 'gender', label: 'النوع', type: 'select', required: true, options: GENDER_OPTIONS },
    { name: 'password', label: 'كلمة السر', type: 'password', hint: 'اتركها فارغة لإنشاء كلمة سر مؤقتة تلقائيًا.' },
  ];
  return (
    <FormFields
      fields={fields}
      submitLabel={role === 'supervisor' ? 'إضافة المشرف' : 'إضافة المعلم'}
      onCancel={onCancel}
      onSubmit={async (values) => {
        const result = await createUser({ ...values, role, password: values.password || undefined });
        onCreated(result.credentials);
      }}
    />
  );
}

function CreateCircleForm({ onCreated, onCancel }) {
  const teachers = useLoader(() => listUsers({ role: 'teacher', active: 'true' }), []);
  const supervisors = useLoader(() => listUsers({ role: 'supervisor', active: 'true' }), []);
  const fields = [
    { name: 'name', label: 'اسم الحلقة', required: true },
    { name: 'teacher', label: 'المعلم المسؤول', type: 'select', required: true, options: (teachers.data ?? []).map((t) => [t._id, t.name]) },
    { name: 'days', label: 'أيام الحلقة', type: 'days', full: true, hint: 'تُستخدم لمعرفة جلسات اليوم والجلسات الناقصة.' },
    { name: 'startTime', label: 'وقت البداية', type: 'time' },
    { name: 'supervisor', label: 'المشرف (اختياري)', type: 'select', placeholder: 'بدون مشرف', options: (supervisors.data ?? []).map((t) => [t._id, t.name]) },
    { name: 'location', label: 'المكان' },
  ];
  if (teachers.data && !teachers.data.length) {
    return <EmptyState icon={GraduationCap}>أضف معلمًا أولاً من صفحة إدارة المعلمين قبل إنشاء حلقة.</EmptyState>;
  }
  return (
    <FormFields
      fields={fields}
      submitLabel="إضافة الحلقة"
      onCancel={onCancel}
      onSubmit={async (values) => {
        await createHalaqa({ ...values, days: values.days || [], supervisor: values.supervisor || null, startTime: values.startTime || null });
        onCreated(null);
      }}
    />
  );
}

const CreateSupervisorForm = (props) => <CreateTeacherForm {...props} role="supervisor" />;
const SupervisorDetail = (props) => <TeacherDetail {...props} role="supervisor" />;
const CREATE_FORMS = { students: CreateStudentForm, teachers: CreateTeacherForm, supervisors: CreateSupervisorForm, circles: CreateCircleForm };
const DETAILS = { students: StudentDetail, teachers: TeacherDetail, supervisors: SupervisorDetail, circles: CircleDetail };

function DirectoryList({ section }) {
  const current = SECTIONS[section];
  const [query, setQuery] = useState('');
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [credentials, setCredentials] = useState(null);

  // تأخير بسيط للبحث علشان ما نبعتش طلب مع كل حرف
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const params = useMemo(() => ({
    keyword,
    active: statusFilter === 'all' ? undefined : String(statusFilter === 'active'),
  }), [keyword, statusFilter]);
  const { data, loading, error, reload } = useLoader(() => current.load(params), [section, params]);
  const records = data ?? [];
  const Icon = current.icon;
  const CreateForm = CREATE_FORMS[section];

  return (
    <>
      <header className={styles.heading}>
        <div className={styles.titleGroup}>
          <span className={styles.icon}><Icon size={22} /></span>
          <div><p className={styles.eyebrow}>الإدارة</p><h2>{current.title}</h2><p>{current.description}</p></div>
        </div>
        <button type="button" className={styles.primaryButton} onClick={() => setShowForm((visible) => !visible)}>
          {showForm ? <X size={18} /> : <Plus size={18} />}{showForm ? 'إغلاق النموذج' : `إضافة ${current.singular}`}
        </button>
      </header>

      <CredentialsNotice credentials={credentials} onDismiss={() => setCredentials(null)} />

      {showForm && (
        <Card title={`إضافة ${current.singular}`}>
          <CreateForm
            onCancel={() => setShowForm(false)}
            onCreated={(newCredentials) => {
              setShowForm(false);
              setCredentials(newCredentials);
              reload();
            }}
          />
        </Card>
      )}

      <Card>
        <div className={styles.filters}>
          <label className={styles.search}>
            <Search size={18} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={current.searchPlaceholder} aria-label="البحث في السجلات" />
          </label>
          <label className={styles.statusFilter}>
            <span>الحالة</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">كل الحالات</option>
              <option value="active">نشط</option>
              <option value="inactive">متوقف</option>
            </select>
          </label>
        </div>

        {error ? (
          <div className={styles.loadError} role="alert">
            <span>{error}</span>
            <button type="button" className={styles.secondaryButton} onClick={reload}><RefreshCw size={16} />إعادة المحاولة</button>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            {loading && !data ? (
              <EmptyState>جاري التحميل...</EmptyState>
            ) : records.length ? (
              <table>
                <thead>
                  <tr>{current.columns.map((column) => <th key={column}>{column}</th>)}<th><span className="srOnly">تفاصيل</span></th></tr>
                </thead>
                <tbody>
                  {records.map((record) => (
                    <tr key={record._id}>
                      {current.row(record).map((cell, index) => <td key={index}>{cell}</td>)}
                      <td><Link className={styles.viewLink} to={`/dashboard/admin/${section}/${record._id}`}><Eye size={16} />عرض</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState icon={Icon}>{keyword || statusFilter !== 'all' ? 'لا توجد نتائج مطابقة.' : 'لا توجد سجلات بعد.'}</EmptyState>
            )}
          </div>
        )}
        {!error && <p className={styles.count}>عدد النتائج: {records.length}</p>}
      </Card>
    </>
  );
}

export default function AdminDirectoryPage() {
  const { section, recordId } = useParams();
  if (!SECTIONS[section]) {
    return <Card title="إدارة المركز"><EmptyState>القسم المطلوب غير متاح.</EmptyState></Card>;
  }
  const Detail = DETAILS[section];
  return (
    <div className={styles.page}>
      {recordId ? <Detail key={recordId} id={recordId} /> : <DirectoryList key={section} section={section} />}
    </div>
  );
}
