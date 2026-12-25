import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  BookOpenCheck, ChevronLeft, ChevronRight, Download, Eye, FileSpreadsheet, GraduationCap, Plus, RefreshCw, Search, ShieldCheck, UserRound, Users, X,
} from 'lucide-react';
import Card from '../../components/dashboard/Card.jsx';
import Badge from '../../components/dashboard/Badge.jsx';
import EmptyState from '../../components/dashboard/EmptyState.jsx';
import SubscriptionBadge from '../../components/dashboard/SubscriptionBadge.jsx';
import {
  createHalaqa, createStudent, createUser, listHalaqas, listStudentIds, listStudentsPage, listUsers, listUsersPage,
} from '../../services/api.js';
import { formatAge, formatJuz } from '../../utils/format.js';
import { DELIVERY_OPTIONS, assertOnlineSchedule, deliveryLabel, isOnline, relativeDay, scheduleText } from '../../utils/education.js';
import { CredentialsNotice, FormFields } from './admin/shared.jsx';
import { BULK_LABELS, GENDER_OPTIONS, useLoader } from './admin/helpers.js';
import StudentDetail from './admin/StudentDetail.jsx';
import TeacherDetail from './admin/TeacherDetail.jsx';
import CircleDetail from './admin/CircleDetail.jsx';
import ParentDetail from './admin/ParentDetail.jsx';
import BulkDialog from './admin/BulkDialog.jsx';
import { buildXlsx } from '../../utils/export/xlsxWriter.js';
import { downloadBlob } from '../../utils/export/studentReport.js';
import StudentImportModal from './admin/StudentImportModal.jsx';
import styles from './AdminDirectoryPage.module.css';
import Select from '../../components/ui/Select.jsx';
import { selectableRow } from '../../utils/rowSelect.js';

const activeBadge = (active, feminine = false) => (
  <Badge tone={active ? 'success' : 'neutral'}>{active ? (feminine ? 'نشطة' : 'نشط') : (feminine ? 'متوقفة' : 'متوقف')}</Badge>
);
const dayOf = (value) => (value ? new Date(value).toISOString().slice(0, 10) : null);

// كل قسم: طريقة التحميل، الأعمدة، الفلاتر، وشكل الصف. paginated = التقسيم لصفحات من الخادم
const SECTIONS = {
  students: {
    title: 'إدارة الطلاب',
    singular: 'طالب',
    description: 'ابحث وصفِّ، وحدد عدة طلاب للتوزيع أو النقل أو الإيقاف دفعة واحدة.',
    icon: Users,
    searchPlaceholder: 'ابحث باسم الطالب أو رقم ولي الأمر',
    paginated: true,
    selectable: true,
    load: (params) => listStudentsPage(params),
    filters: ['status', 'halaqa', 'teacher', 'level'],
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
    description: 'حسابات المعلمين، حلقاتهم، ونشاطهم الفعلي في تسجيل الجلسات.',
    icon: GraduationCap,
    searchPlaceholder: 'ابحث بالاسم أو رقم الهاتف',
    load: (params) => listUsers({ ...params, role: 'teacher' }),
    filters: ['status', 'withoutHalaqas'],
    columns: ['اسم المعلم', 'الحلقات', 'الطلاب', 'آخر 30 يومًا', 'الحالة'],
    row: (t) => [
      <><strong>{t.name}</strong><small dir="ltr">{t.phone}</small></>,
      t.halaqas?.length ? t.halaqas.map((h) => h.name).join('، ') : <Badge tone="warning">بدون حلقة</Badge>,
      `${t.studentsCount ?? 0} طالب`,
      <><span>{t.sessionsLast30 ? `${t.sessionsLast30} جلسة` : 'لا جلسات'}</span><small>{t.lastSessionDate ? `آخر جلسة ${relativeDay(dayOf(t.lastSessionDate))}` : ''}</small></>,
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
    filters: ['status'],
    columns: ['اسم المشرف', 'الحلقات', 'الطلاب', 'الحالة'],
    row: (t) => [
      <><strong>{t.name}</strong><small dir="ltr">{t.phone}</small></>,
      t.halaqas?.length ? t.halaqas.map((h) => h.name).join('، ') : 'لا توجد',
      `${t.studentsCount ?? 0} طالب`,
      activeBadge(t.active),
    ],
  },
  parents: {
    title: 'أولياء الأمور',
    singular: 'ولي أمر',
    description: 'حسابات أولياء الأمور وأبناؤهم، وربط الأبناء واستعادة الدخول.',
    icon: UserRound,
    searchPlaceholder: 'ابحث بالاسم أو رقم الهاتف',
    paginated: true,
    load: (params) => listUsersPage({ ...params, role: 'parent' }),
    filters: ['status', 'passwordPending'],
    columns: ['ولي الأمر', 'الأبناء', 'كلمة المرور', 'الحالة'],
    row: (p) => [
      <><strong>{p.name}</strong><small dir="ltr">{p.phone}</small></>,
      <><span>{p.childrenCount ? `${p.childrenCount} ${p.childrenCount === 1 ? 'ابن' : 'أبناء'}` : 'لا يوجد'}</span><small>{(p.childrenNames ?? []).join('، ')}</small></>,
      p.mustChangePassword ? <Badge tone="warning">مؤقتة</Badge> : <Badge tone="success">اختارها</Badge>,
      activeBadge(p.active),
    ],
  },
  circles: {
    title: 'إدارة الحلقات',
    singular: 'حلقة',
    description: 'الحلقات ومعلموها ومشرفوها ومواعيدها وعدد الطلاب.',
    icon: BookOpenCheck,
    searchPlaceholder: 'ابحث باسم الحلقة',
    load: (params) => listHalaqas(params),
    filters: ['status', 'supervisor'],
    columns: ['اسم الحلقة', 'المعلم', 'المشرف', 'المواعيد', 'الطلاب', 'آخر نشاط', 'الحالة'],
    row: (h) => [
      <><strong>{h.name}</strong><small>{[isOnline(h) && deliveryLabel(h), h.location].filter(Boolean).join(' · ')}</small></>,
      h.teacher?.name ?? '—',
      h.supervisor?.name ?? <span className={styles.hintText}>بدون مشرف</span>,
      scheduleText(h),
      `${h.studentsCount ?? 0} طالب`,
      h.lastReportDate ? relativeDay(dayOf(h.lastReportDate)) : 'لا جلسات',
      activeBadge(h.active, true),
    ],
  },
};

function CreateStudentForm({ onCreated, onCancel, initialParentPhone = '' }) {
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
      initialValues={{ parentPhone: initialParentPhone }}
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
    { name: 'deliveryMode', label: 'طريقة الحلقة', type: 'select', required: true, options: DELIVERY_OPTIONS, hint: 'الأونلاين والمختلط ميعادهم بيتجهز لوحده في WAED Live حسب الأيام ووقت البداية.' },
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
      initialValues={{ deliveryMode: 'in_person' }}
      submitLabel="إضافة الحلقة"
      onCancel={onCancel}
      onSubmit={async (values) => {
        assertOnlineSchedule(values);
        await createHalaqa({ ...values, days: values.days || [], supervisor: values.supervisor || null, startTime: values.startTime || null });
        onCreated(null);
      }}
    />
  );
}

function CreateParentForm({ onCreated, onCancel }) {
  const fields = [
    { name: 'name', label: 'اسم ولي الأمر', required: true },
    { name: 'phone', label: 'رقم الهاتف (رقم الدخول)', required: true, dir: 'ltr', inputMode: 'tel' },
  ];
  return (
    <FormFields
      fields={fields}
      submitLabel="إضافة ولي الأمر"
      onCancel={onCancel}
      onSubmit={async (values) => {
        const result = await createUser({ ...values, role: 'parent' });
        onCreated(result.credentials);
      }}
    />
  );
}

const CreateSupervisorForm = (props) => <CreateTeacherForm {...props} role="supervisor" />;
const SupervisorDetail = (props) => <TeacherDetail {...props} role="supervisor" />;
const CREATE_FORMS = { students: CreateStudentForm, teachers: CreateTeacherForm, supervisors: CreateSupervisorForm, parents: CreateParentForm, circles: CreateCircleForm };
const DETAILS = { students: StudentDetail, teachers: TeacherDetail, supervisors: SupervisorDetail, parents: ParentDetail, circles: CircleDetail };

// الفلاتر محفوظة في الرابط (?status=&halaqa=...) فتبقى عند الرجوع من صفحة التفاصيل
function Filters({ section, params, set }) {
  const { filters } = SECTIONS[section];
  const halaqas = useLoader(() => (filters.includes('halaqa') ? listHalaqas() : Promise.resolve([])), [section]);
  const teachers = useLoader(() => (filters.includes('teacher') ? listUsers({ role: 'teacher' }) : Promise.resolve([])), [section]);
  return (
    <>
      {filters.includes('status') && (
        <label className={styles.statusFilter}>
          <span>الحالة</span>
          <Select value={params.get('active') ?? 'all'} onChange={(event) => set({ active: event.target.value === 'all' ? '' : event.target.value })}>
            <option value="all">الكل</option>
            <option value="true">نشط</option>
            <option value="false">متوقف</option>
          </Select>
        </label>
      )}
      {filters.includes('halaqa') && (
        <label className={styles.statusFilter}>
          <span>الحلقة</span>
          <Select value={params.get('halaqa') ?? ''} onChange={(event) => set({ halaqa: event.target.value })}>
            <option value="">كل الحلقات</option>
            <option value="none">بدون حلقة</option>
            {(halaqas.data ?? []).map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
          </Select>
        </label>
      )}
      {filters.includes('teacher') && (
        <label className={styles.statusFilter}>
          <span>المعلم</span>
          <Select value={params.get('teacher') ?? ''} onChange={(event) => set({ teacher: event.target.value })}>
            <option value="">الكل</option>
            {(teachers.data ?? []).map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
          </Select>
        </label>
      )}
      {filters.includes('supervisor') && (
        <label className={styles.statusFilter}>
          <span>المشرف</span>
          <Select value={params.get('supervisor') ?? ''} onChange={(event) => set({ supervisor: event.target.value })}>
            <option value="">الكل</option>
            <option value="none">بدون مشرف</option>
          </Select>
        </label>
      )}
      {filters.includes('withoutHalaqas') && (
        <label className={styles.statusFilter}>
          <input type="checkbox" className={styles.checkbox} checked={params.get('withoutHalaqas') === 'true'} onChange={(event) => set({ withoutHalaqas: event.target.checked ? 'true' : '' })} />
          <span>بدون حلقات فقط</span>
        </label>
      )}
      {filters.includes('passwordPending') && (
        <label className={styles.statusFilter}>
          <input type="checkbox" className={styles.checkbox} checked={params.get('passwordPending') === 'true'} onChange={(event) => set({ passwordPending: event.target.checked ? 'true' : '' })} />
          <span>لم يغيّروا كلمة المرور المؤقتة</span>
        </label>
      )}
    </>
  );
}

// تصدير القايمة الحالية (بنفس الفلاتر) لملف Excel
const yes = (v) => (v === false ? 'موقوف' : 'نشط');
const EXPORTS = {
  students: { name: 'الطلاب', columns: [['اسم الطالب', 32], ['السن', 8], ['النوع', 8], ['الحلقة', 22], ['المعلم', 20], ['المحفوظ (أجزاء)', 14], ['المستوى', 14], ['ولي الأمر', 24], ['رقم ولي الأمر', 16], ['الحالة', 10]],
    row: (r) => [r.fullName, r.age ?? '', r.gender === 'female' ? 'أنثى' : r.gender === 'male' ? 'ذكر' : '', r.halaqa?.name || '', r.halaqa?.teacher?.name || '', r.memorizedJuz ?? '', r.level || '', r.parent?.name || '', r.parent?.phone || '', yes(r.active)] },
  teachers: { name: 'المعلمين', columns: [['الاسم', 26], ['الموبايل', 16], ['الحالة', 10]], row: (r) => [r.name, r.phone || '', yes(r.active)] },
  supervisors: { name: 'المشرفين', columns: [['الاسم', 26], ['الموبايل', 16], ['الحالة', 10]], row: (r) => [r.name, r.phone || '', yes(r.active)] },
  parents: { name: 'أولياء الأمور', columns: [['الاسم', 26], ['الموبايل', 16], ['الحالة', 10]], row: (r) => [r.name, r.phone || '', yes(r.active)] },
  circles: { name: 'الحلقات', columns: [['الحلقة', 24], ['المعلم', 22], ['المشرف', 22], ['المواعيد', 30], ['عدد الطلاب', 12], ['الحالة', 10]],
    row: (r) => [r.name, r.teacher?.name || '', r.supervisor?.name || '', r.schedule || '', r.studentsCount ?? '', yes(r.active)] },
};
async function exportSection(section, current, filterParams) {
  const def = EXPORTS[section];
  let records = [];
  if (current.paginated) {
    for (let page = 1; page <= 50; page += 1) {
      const res = await current.load({ ...filterParams, page: String(page), limit: '100' });
      records = records.concat(res?.data || []);
      if (page >= (res?.pages || 1)) break;
    }
  } else records = (await current.load(filterParams)) || [];
  const blob = buildXlsx([{ name: def.name, columns: def.columns.map(([header, width]) => ({ header, width })), rows: records.map(def.row) }]);
  downloadBlob(blob, `${def.name}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  return records.length;
}

function DirectoryList({ section }) {
  const current = SECTIONS[section];
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get('keyword') ?? '');
  const [showForm, setShowForm] = useState(params.get('new') === '1');
  const [credentials, setCredentials] = useState(null);
  const [selected, setSelected] = useState([]);
  const [bulk, setBulk] = useState(null);
  const [message, setMessage] = useState('');
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
    setSelected([]);
  };

  // تأخير بسيط للبحث علشان ما نبعتش طلب مع كل حرف
  useEffect(() => {
    const timer = setTimeout(() => {
      if ((params.get('keyword') ?? '') !== query.trim()) set({ keyword: query.trim() });
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const filterParams = useMemo(() => {
    const result = Object.fromEntries([...params.entries()].filter(([key]) => !['new', 'parentPhone'].includes(key)));
    if (current.paginated) result.page = result.page || '1';
    return result;
  }, [params, current.paginated]);
  const { data, loading, error, reload } = useLoader(() => current.load(filterParams), [section, filterParams]);
  const records = (current.paginated ? data?.data : data) ?? [];
  const total = current.paginated ? data?.total ?? 0 : records.length;
  const page = Number(filterParams.page || 1);
  const pages = current.paginated ? data?.pages ?? 1 : 1;
  const Icon = current.icon;
  const CreateForm = CREATE_FORMS[section];
  const allOnPage = records.length > 0 && records.every((r) => selected.includes(r._id));

  const toggle = (id) => setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const selectAllResults = async () => {
    const { keyword, active, halaqa, teacher, level } = filterParams;
    setSelected(await listStudentIds({ keyword, active, halaqa, teacher, level }));
  };

  return (
    <>
      <header className={styles.heading}>
        <div className={styles.titleGroup}>
          <span className={styles.icon}><Icon size={22} /></span>
          <div><p className={styles.eyebrow}>الإدارة</p><h2>{current.title}</h2><p>{current.description}</p></div>
        </div>
        <div className={styles.headActions}>
          {EXPORTS[section] && <button type="button" className={styles.secondaryButton} disabled={exporting} onClick={async () => { setExporting(true); try { const n = await exportSection(section, current, filterParams); setMessage(`اتصدّر ${n} في ملف Excel`); } catch (e) { setMessage(e.message); } finally { setExporting(false); } }}><Download size={18} />{exporting ? 'جاري التصدير...' : 'تصدير Excel'}</button>}
          {section === 'students' && <button type="button" className={styles.secondaryButton} onClick={() => setImporting(true)}><FileSpreadsheet size={18} />استيراد من Excel</button>}
          <button type="button" className={styles.primaryButton} onClick={() => setShowForm((visible) => !visible)}>
            {showForm ? <X size={18} /> : <Plus size={18} />}{showForm ? 'إغلاق النموذج' : `إضافة ${current.singular}`}
          </button>
        </div>
      </header>
      {importing && <StudentImportModal onClose={() => setImporting(false)} onDone={(count) => { if (count) { setMessage(`اتضاف ${count} طالب من الملف`); reload(); } }} />}

      <CredentialsNotice credentials={credentials} onDismiss={() => setCredentials(null)} />
      {message && <p className={styles.bulkResult} role="status">{message}</p>}

      {showForm && (
        <Card title={`إضافة ${current.singular}`}>
          <CreateForm
            initialParentPhone={params.get('parentPhone') ?? ''}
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
          <Filters section={section} params={params} set={set} />
        </div>

        {current.selectable && records.length > 0 && (
          <div className={styles.selectAllRow}>
            <label className={styles.selectAll}>
              <input type="checkbox" className={styles.checkbox} checked={allOnPage}
                onChange={() => setSelected(allOnPage ? selected.filter((id) => !records.some((r) => r._id === id)) : [...new Set([...selected, ...records.map((r) => r._id)])])} />
              <span>تحديد الصفحة{selected.length > 0 && <b> · {selected.length} محدد</b>}</span>
            </label>
            {total > records.length && (
              <button type="button" className={styles.linkButton} onClick={selectAllResults}>تحديد كل النتائج ({total})</button>
            )}
            {selected.length > 0 && <button type="button" className={styles.linkButton} onClick={() => setSelected([])}>إلغاء التحديد</button>}
          </div>
        )}

        {error ? (
          <div className={styles.loadError} role="alert">
            <span>{error}</span>
            <button type="button" className={styles.secondaryButton} onClick={reload}><RefreshCw size={16} />إعادة المحاولة</button>
          </div>
        ) : (
          <div className={`${styles.tableWrap} ${styles.responsive}`}>
            {loading && !data ? (
              <EmptyState>جاري التحميل...</EmptyState>
            ) : records.length ? (
              <table>
                <thead>
                  <tr>
                    {current.selectable && <th className={styles.selectCell}><span className="srOnly">تحديد</span></th>}
                    {current.columns.map((column) => <th key={column}>{column}</th>)}
                    <th><span className="srOnly">تفاصيل</span></th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record) => (
                    <tr key={record._id} {...(current.selectable ? selectableRow(selected.includes(record._id), () => toggle(record._id)) : {})}>
                      {current.selectable && (
                        <td className={styles.selectCell} data-label="">
                          <input type="checkbox" checked={selected.includes(record._id)} onChange={() => toggle(record._id)} aria-label={`تحديد ${record.fullName ?? record.name}`} />
                        </td>
                      )}
                      {current.row(record).map((cell, index) => <td key={index} data-label={current.columns[index]}><span>{cell}</span></td>)}
                      <td data-label=""><Link className={styles.viewLink} to={`/dashboard/admin/${section}/${record._id}`}><Eye size={16} />عرض</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState icon={Icon}>{[...params.keys()].some((key) => key !== 'page') ? 'لا توجد نتائج مطابقة.' : 'لا توجد سجلات بعد.'}</EmptyState>
            )}
          </div>
        )}
        {!error && (
          <div className={styles.pager}>
            <span>عدد النتائج: {total}{loading && data ? ' · جاري التحديث...' : ''}</span>
            {pages > 1 && (
              <div>
                <button type="button" className={styles.secondaryButton} disabled={page <= 1} onClick={() => set({ page: String(page - 1) })} aria-label="الصفحة السابقة"><ChevronRight size={16} /></button>
                <span>صفحة {page} من {pages}</span>
                <button type="button" className={styles.secondaryButton} disabled={page >= pages} onClick={() => set({ page: String(page + 1) })} aria-label="الصفحة التالية"><ChevronLeft size={16} /></button>
              </div>
            )}
          </div>
        )}
      </Card>

      {current.selectable && selected.length > 0 && (
        <div className={styles.bulkBar}>
          <strong>{selected.length} طالب محدد</strong>
          <div className={styles.bulkActions}>
            {Object.entries(BULK_LABELS).map(([action, label]) => (
              <button key={action} type="button" className={action === 'assign' ? styles.primaryButton : styles.secondaryButton} onClick={() => setBulk(action)}>{label}</button>
            ))}
          </div>
        </div>
      )}
      {bulk && (
        <BulkDialog
          action={bulk}
          ids={selected}
          onClose={() => setBulk(null)}
          onDone={(result) => { setBulk(null); setSelected([]); setMessage(result.message); reload(); }}
        />
      )}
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
