import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Plus, Search, Users, UserRound, BookOpenCheck, X, Eye, Sparkles } from 'lucide-react';
import Card from '../../components/dashboard/Card.jsx';
import Badge from '../../components/dashboard/Badge.jsx';
import EmptyState from '../../components/dashboard/EmptyState.jsx';
import { children } from '../../data/children.js';
import styles from './AdminDirectoryPage.module.css';

const initialData = {
  students: children.map((student) => ({
    id: student.id,
    name: student.name,
    detail: student.circle,
    secondary: student.teacher,
    status: student.activity === 'active' ? 'نشط' : 'متوقف',
    statusKey: student.activity,
    extra: 'العمر: ' + student.age + ' سنوات · ' + student.level,
  })),
  teachers: [
    { id: 't1', name: 'الشيخ أحمد السيد', detail: 'حلقة النور', secondary: 'تحفيظ ومراجعة', status: 'نشط', statusKey: 'active', extra: 'حلقة واحدة · 12 طالبًا' },
    { id: 't2', name: 'الأستاذة هدى كمال', detail: 'حلقة الفرقان', secondary: 'تحفيظ وتجويد', status: 'نشط', statusKey: 'active', extra: 'حلقة واحدة · 14 طالبًا' },
    { id: 't3', name: 'الأستاذ خالد منصور', detail: 'حلقة البراعم', secondary: 'القاعدة والقراءة', status: 'نشط', statusKey: 'active', extra: 'حلقة واحدة · 9 طلاب' },
  ],
  circles: [
    { id: 'c1', name: 'حلقة النور', detail: 'الشيخ أحمد السيد', secondary: 'الأحد والثلاثاء · 09:00 ص', status: 'نشطة', statusKey: 'active', extra: '12 طالبًا · السعة 16' },
    { id: 'c2', name: 'حلقة الفرقان', detail: 'الأستاذة هدى كمال', secondary: 'الأحد والثلاثاء · 10:30 ص', status: 'نشطة', statusKey: 'active', extra: '14 طالبًا · السعة 16' },
    { id: 'c3', name: 'حلقة البراعم', detail: 'الأستاذ خالد منصور', secondary: 'الاثنين والأربعاء · 09:00 ص', status: 'نشطة', statusKey: 'active', extra: '9 طلاب · السعة 12' },
  ],
};

const EMPTY_RECORDS = [];

const config = {
  students: { title: 'إدارة الطلاب', description: 'ملفات الطلاب وحالات التسجيل والحلقات.', icon: Users, columns: ['اسم الطالب', 'الحلقة', 'المعلم', 'الحالة'], fields: [{ name: 'name', label: 'اسم الطالب', required: true }, { name: 'detail', label: 'الحلقة', required: true }, { name: 'secondary', label: 'المعلم', required: true }, { name: 'extra', label: 'بيانات مختصرة', required: false }] },
  teachers: { title: 'إدارة المعلمين', description: 'المعلمون والتخصصات والحلقات المسندة.', icon: UserRound, columns: ['اسم المعلم', 'الحلقة', 'التخصص', 'الحالة'], fields: [{ name: 'name', label: 'اسم المعلم', required: true }, { name: 'detail', label: 'الحلقة المسندة', required: false }, { name: 'secondary', label: 'التخصص', required: true }, { name: 'extra', label: 'ملخص الإسناد', required: false }] },
  circles: { title: 'إدارة الحلقات', description: 'الحلقات والمعلمون والجداول والسعة.', icon: BookOpenCheck, columns: ['اسم الحلقة', 'المعلم المسؤول', 'الجدول', 'الحالة'], fields: [{ name: 'name', label: 'اسم الحلقة', required: true }, { name: 'detail', label: 'المعلم المسؤول', required: true }, { name: 'secondary', label: 'الجدول', required: true }, { name: 'extra', label: 'الطلاب والسعة', required: false }] },
};

export default function AdminDirectoryPage() {
  const { section, recordId } = useParams();
  const navigate = useNavigate();
  const current = config[section];
  const [recordsBySection, setRecordsBySection] = useState(initialData);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [formValues, setFormValues] = useState({ name: '', detail: '', secondary: '', extra: '' });
  const [formError, setFormError] = useState('');
  const records = recordsBySection[section] ?? EMPTY_RECORDS;
  const filtered = useMemo(() => records.filter((record) => {
    const matchesText = [record.name, record.detail, record.secondary, record.extra].join(' ').toLowerCase().includes(query.trim().toLowerCase());
    const matchesStatus = statusFilter === 'all' || record.statusKey === statusFilter;
    return matchesText && matchesStatus;
  }), [records, query, statusFilter]);
  const selected = records.find((record) => record.id === recordId);

  if (!current) {
    return <Card title="إدارة المركز"><EmptyState>القسم المطلوب غير متاح.</EmptyState></Card>;
  }
  const Icon = current.icon;

  const submit = (event) => {
    event.preventDefault();
    const missing = current.fields.some((field) => field.required && !formValues[field.name].trim());
    if (missing) {
      setFormError('أكمل الحقول المطلوبة قبل الحفظ.');
      return;
    }
    const record = {
      id: 'demo-' + Date.now(),
      ...formValues,
      status: section === 'circles' ? 'نشطة' : 'نشط',
      statusKey: 'active',
    };
    setRecordsBySection((previous) => ({ ...previous, [section]: [record, ...previous[section]] }));
    setFormValues({ name: '', detail: '', secondary: '', extra: '' });
    setFormError('');
    setShowForm(false);
  };

  return (
    <div className={styles.page}>
      <div className={styles.demo} role="note"><Sparkles size={17} aria-hidden="true" /><span>واجهة معاينة — السجلات تجريبية، والإضافة مؤقتة في المتصفح ولا تحفظ في قاعدة بيانات.</span></div>
      {selected ? (
        <div className={styles.detailPage}>
          <button type="button" className={styles.backButton} onClick={() => navigate('/dashboard/admin/' + section)}><ArrowRight size={17} />العودة إلى {current.title}</button>
          <Card>
            <div className={styles.detailHead}><span className={styles.icon}><Icon size={23} /></span><div><p className={styles.eyebrow}>ملف تفصيلي</p><h2>{selected.name}</h2></div><Badge tone="success">{selected.status}</Badge></div>
            <dl className={styles.details}>
              <div><dt>{section === 'students' ? 'الحلقة' : section === 'teachers' ? 'الحلقة المسندة' : 'المعلم المسؤول'}</dt><dd>{selected.detail || 'غير محدد'}</dd></div>
              <div><dt>{section === 'students' ? 'المعلم' : section === 'teachers' ? 'التخصص' : 'الجدول'}</dt><dd>{selected.secondary || 'غير محدد'}</dd></div>
              <div><dt>معلومات إضافية</dt><dd>{selected.extra || 'لا توجد معلومات إضافية'}</dd></div>
              <div><dt>الحالة</dt><dd>{selected.status}</dd></div>
            </dl>
            <p className={styles.note}>ستظهر هنا السجلات التعليمية والتاريخية بعد ربط هذه الصفحة بواجهة الـbackend.</p>
          </Card>
        </div>
      ) : (
        <>
          <header className={styles.heading}>
            <div className={styles.titleGroup}><span className={styles.icon}><Icon size={22} /></span><div><p className={styles.eyebrow}>الإدارة</p><h2>{current.title}</h2><p>{current.description}</p></div></div>
            <button type="button" className={styles.primaryButton} onClick={() => { setShowForm((visible) => !visible); setFormError(''); }}>
              {showForm ? <X size={18} /> : <Plus size={18} />}{showForm ? 'إغلاق النموذج' : 'إضافة سجل'}
            </button>
          </header>
          {showForm && (
            <Card title={'إضافة ' + (section === 'students' ? 'طالب' : section === 'teachers' ? 'معلم' : 'حلقة')}>
              <form className={styles.form} onSubmit={submit}>
                {current.fields.map((field) => (
                  <label className={styles.field} key={field.name}>
                    <span>{field.label}{field.required && <b aria-hidden="true"> *</b>}</span>
                    <input value={formValues[field.name]} required={field.required} onChange={(event) => setFormValues((previous) => ({ ...previous, [field.name]: event.target.value }))} aria-label={field.label} />
                  </label>
                ))}
                {formError && <p className={styles.formError} role="alert">{formError}</p>}
                <div className={styles.formActions}><button type="button" className={styles.secondaryButton} onClick={() => setShowForm(false)}>إلغاء</button><button type="submit" className={styles.primaryButton}>إضافة للمعاينة</button></div>
              </form>
            </Card>
          )}
          <Card>
            <div className={styles.filters}>
              <label className={styles.search}><Search size={18} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث بالاسم أو الحلقة أو المعلم" aria-label="البحث في السجلات" /></label>
              <label className={styles.statusFilter}><span>الحالة</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">كل الحالات</option><option value="active">نشط</option><option value="inactive">متوقف</option></select></label>
            </div>
            <div className={styles.tableWrap}>
              {filtered.length ? (
                <table>
                  <thead><tr>{current.columns.map((column) => <th key={column}>{column}</th>)}<th><span className="srOnly">تفاصيل</span></th></tr></thead>
                  <tbody>{filtered.map((record) => (
                    <tr key={record.id}>
                      <td><strong>{record.name}</strong><small>{record.extra}</small></td><td>{record.detail || '—'}</td><td>{record.secondary || '—'}</td><td><Badge tone={record.statusKey === 'active' ? 'success' : 'neutral'}>{record.status}</Badge></td>
                      <td><Link className={styles.viewLink} to={'/dashboard/admin/' + section + '/' + record.id}><Eye size={16} />عرض</Link></td>
                    </tr>
                  ))}</tbody>
                </table>
              ) : <EmptyState icon={Icon}>{query ? 'لا توجد نتائج مطابقة للبحث.' : 'لا توجد سجلات في هذه القائمة.'}</EmptyState>}
            </div>
            <p className={styles.count}>عدد النتائج: {filtered.length}</p>
          </Card>
        </>
      )}
    </div>
  );
}


