import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, History, RefreshCw } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getAuditLog } from '../../../services/api.js';
import { useLoader } from '../../../hooks/useLoader.js';
import styles from '../AdminDirectoryPage.module.css';
import Select from '../../../components/ui/Select.jsx';

const TYPES = [
  ['', 'كل العمليات'],
  ['student.', 'الطلاب'],
  ['students.', 'العمليات الجماعية'],
  ['halaqa.', 'الحلقات'],
  ['user.', 'الحسابات'],
  ['teacher.', 'نقل حلقات المعلمين'],
  ['supervisor.', 'إشراف الحلقات'],
];
const ACTION_LABELS = {
  'student.create': 'إضافة طالب', 'student.update': 'تعديل طالب', 'student.transfer': 'نقل طالب', 'student.status': 'تغيير حالة طالب',
  'student.parent_change': 'تغيير ولي الأمر', 'students.bulk_assign': 'توزيع جماعي', 'students.bulk_unassign': 'إلغاء إسناد جماعي',
  'students.bulk_deactivate': 'إيقاف جماعي', 'students.bulk_activate': 'إعادة تفعيل جماعي', 'halaqa.create': 'إنشاء حلقة',
  'halaqa.update': 'تعديل حلقة', 'halaqa.teacher_change': 'تغيير المعلم', 'halaqa.supervisor_change': 'تغيير المشرف', 'halaqa.status': 'تغيير حالة حلقة',
  'user.create': 'إنشاء حساب', 'user.update': 'تعديل حساب', 'user.status': 'تفعيل/إيقاف حساب', 'user.role_change': 'تغيير الصلاحية',
  'user.password_reset': 'كلمة مرور مؤقتة', 'teacher.transfer_halaqas': 'نقل حلقات معلم', 'supervisor.assign': 'إشراف الحلقات',
};
const FIELD_LABELS = {
  fullName: 'الاسم', name: 'الاسم', age: 'العمر', gender: 'النوع', halaqa: 'الحلقة', parent: 'ولي الأمر', active: 'الحالة', level: 'المستوى',
  memorizedJuz: 'المحفوظ', teacher: 'المعلم', supervisor: 'المشرف', days: 'الأيام', startTime: 'الوقت', location: 'المكان', phone: 'الهاتف', role: 'الصلاحية',
};
const LINKS = { student: 'students', halaqa: 'circles', teacher: 'teachers', supervisor: 'supervisors', parent: 'parents' };

const show = (value, label) => {
  if (label) return label;
  if (value === null || value === undefined || value === '') return '—';
  if (value === true) return 'نشط';
  if (value === false) return 'متوقف';
  if (Array.isArray(value)) return value.join('، ') || '—';
  if (typeof value === 'string' && /^[a-f\d]{24}$/i.test(value)) return 'سجل محذوف';
  return String(value);
};
const when = (value) => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }).format(new Date(value));

// سجل العمليات الإدارية (قراءة فقط، للإدارة)
export default function AuditPage() {
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const params = { action: type || undefined, from: from || undefined, to: to || undefined, page, limit: 20 };
  const { data, loading, error, reload } = useLoader(() => getAuditLog(params), [type, from, to, page]);
  const items = data?.data ?? [];

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div className={styles.titleGroup}>
          <span className={styles.icon}><History size={22} /></span>
          <div><p className={styles.eyebrow}>الإدارة</p><h2>سجل العمليات</h2><p>من نفّذ ماذا ومتى — لا يمكن تعديله أو حذفه.</p></div>
        </div>
      </header>
      <Card>
        <div className={styles.filters}>
          <label className={styles.statusFilter}>
            <span>النوع</span>
            <Select value={type} onChange={(event) => { setType(event.target.value); setPage(1); }}>
              {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </label>
          <label className={styles.statusFilter}><span>من</span><input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></label>
          <label className={styles.statusFilter}><span>إلى</span><input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></label>
        </div>
        {error ? (
          <div className={styles.loadError} role="alert"><span>{error}</span>
            <button type="button" className={styles.secondaryButton} onClick={reload}><RefreshCw size={16} />إعادة المحاولة</button>
          </div>
        ) : loading && !data ? <EmptyState>جاري التحميل...</EmptyState> : items.length ? (
          <ul className={styles.bulkList} style={{ maxHeight: 'none' }}>
            {items.map((item) => (
              <li key={item._id} style={{ alignItems: 'flex-start' }}>
                <span>
                  <strong>{item.summary || ACTION_LABELS[item.action] || item.action}</strong>
                  <small>{item.actorName ?? '—'} · {when(item.createdAt)}</small>
                  {item.changes?.length > 0 && (
                    <small>
                      {item.changes.map((change) => `${FIELD_LABELS[change.field] ?? change.field}: ${show(change.from, change.fromLabel)} ← ${show(change.to, change.toLabel)}`).join(' · ')}
                    </small>
                  )}
                  {item.meta?.students?.length > 0 && <small>{item.meta.students.slice(0, 6).map((s) => s.name).join('، ')}{item.meta.students.length > 6 ? '…' : ''}</small>}
                  {item.entity?.id && LINKS[item.entity.type] && (
                    <Link className={styles.viewLink} to={`/dashboard/admin/${LINKS[item.entity.type]}/${item.entity.id}`}>فتح {item.entity.label}</Link>
                  )}
                </span>
                <Badge tone={item.action.startsWith('students.') ? 'info' : item.action.includes('password') ? 'warning' : 'neutral'}>{ACTION_LABELS[item.action] ?? item.action}</Badge>
              </li>
            ))}
          </ul>
        ) : <EmptyState icon={History}>لا توجد عمليات مسجلة بهذه الفلاتر.</EmptyState>}
        {data && data.pages > 1 && (
          <div className={styles.pager}>
            <span>{data.total} عملية</span>
            <div>
              <button type="button" className={styles.secondaryButton} disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="الصفحة السابقة"><ChevronRight size={16} /></button>
              <span>صفحة {page} من {data.pages}</span>
              <button type="button" className={styles.secondaryButton} disabled={page >= data.pages} onClick={() => setPage(page + 1)} aria-label="الصفحة التالية"><ChevronLeft size={16} /></button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
