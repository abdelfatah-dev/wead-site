import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, BarChart3, BookOpenCheck, CalendarCheck, CircleAlert, Clock3, GraduationCap, RefreshCw, ShieldCheck, UserPlus, Users,
} from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getAdminOverview } from '../../../services/api.js';
import { formatDate, formatNumber } from '../../../utils/format.js';
import styles from './AdminOverviewPage.module.css';

// بنود الاشتراكات (من لوحة الإدارة السابقة) — باقي البنود من الـbackend (operations.attention)
function subscriptionAttention(data) {
  const items = [];
  const { attention } = data;
  if (attention.overdueSubscriptions) {
    items.push({ key: 'overdue', title: 'اشتراكات متأخرة', text: `${attention.overdueSubscriptions} اشتراك تجاوز موعد التجديد بأكثر من أسبوع`, tone: 'danger', path: '/dashboard/admin/students' });
  }
  if (attention.dueSubscriptions) {
    items.push({ key: 'due', title: 'اشتراكات مستحقة', text: `${attention.dueSubscriptions} اشتراك مستحق الآن أو خلال 3 أيام`, tone: 'warning', path: '/dashboard/admin/students' });
  }
  return items;
}

const QUICK_ACTIONS = [
  ['إضافة طالب', UserPlus, '/dashboard/admin/students?new=1'],
  ['إضافة معلم', GraduationCap, '/dashboard/admin/teachers?new=1'],
  ['إنشاء حلقة', BookOpenCheck, '/dashboard/admin/circles?new=1'],
  ['توزيع الطلاب', Users, '/dashboard/admin/students?halaqa=none&active=true'],
  ['تعيين مشرف', ShieldCheck, '/dashboard/admin/supervisors'],
  ['التقارير', BarChart3, '/dashboard/reports?kind=admin'],
];
const TODAY_STATUS = {
  completed: ['مكتملة', 'success'],
  open: ['جارية', 'warning'],
  not_started: ['لم تبدأ', 'neutral'],
};

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    getAdminOverview()
      .then((result) => active && (setData(result), setError('')))
      .catch((err) => active && setError(err.message));
    return () => { active = false; };
  }, [reloadKey]);

  if (error) {
    return <Card title="لوحة إدارة المركز"><EmptyState icon={CircleAlert}>{error}</EmptyState></Card>;
  }
  if (!data) {
    return <Card title="لوحة إدارة المركز"><EmptyState>جاري تحميل بيانات المركز...</EmptyState></Card>;
  }

  const { metrics, subscriptions, operations } = data;
  const today = operations.today;
  const attention = [...operations.attention, ...subscriptionAttention(data)];
  const cards = [
    ['الطلاب النشطون', formatNumber(metrics.totalStudents), Users, metrics.studentsWithoutHalaqa ? `${formatNumber(metrics.studentsWithoutHalaqa)} بدون حلقة` : 'كلهم موزعون على حلقات'],
    ['المعلمون النشطون', formatNumber(metrics.teachersCount), GraduationCap, `${formatNumber(metrics.activeHalaqas)} حلقة نشطة`],
    ['جلسات اليوم', today.planned ? `${formatNumber(today.completed)} / ${formatNumber(today.planned)}` : '—', CalendarCheck,
      today.planned ? `مكتملة · ${today.open} جارية · ${today.notStarted} لم تبدأ` : 'لا توجد حلقات مجدولة اليوم'],
    ['تحتاج متابعة', formatNumber(attention.length), CircleAlert, attention.length ? 'بند يحتاج إجراء' : 'لا شيء الآن'],
  ];

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>مركز واعد</p>
          <h2>لوحة إدارة المركز</h2>
          <p>حالة المركز اليوم وما يحتاج إلى تدخل.</p>
        </div>
        <button type="button" className={styles.updated} onClick={() => setReloadKey((key) => key + 1)} style={{ background: 'none', border: 0, cursor: 'pointer' }}>
          <Clock3 size={15} aria-hidden="true" />
          آخر تحديث {formatDate(data.generatedAt, { hour: 'numeric', minute: '2-digit' })}
          <RefreshCw size={14} aria-label="تحديث" />
        </button>
      </header>

      <section className={styles.metrics} aria-label="المؤشرات">
        {cards.map(([label, value, Icon, hint]) => (
          <Card key={label} className={styles.metric}>
            <div className={styles.metricTop}>
              <span>{label}</span>
              <span className={styles.metricIcon}><Icon size={19} aria-hidden="true" /></span>
            </div>
            <strong className={styles.metricValue}>{value}</strong>
            <small>{hint}</small>
          </Card>
        ))}
      </section>

      <div className={styles.contentGrid}>
        <Card title="يحتاج إلى متابعة" className={styles.attentionCard}>
          {attention.length ? (
            <div className={styles.attentionList}>
              {attention.map((item) => (
                <Link className={styles.attentionItem} key={item.key} to={item.path}>
                  <span className={`${styles.alertIcon} ${styles[item.tone === 'info' ? 'info' : item.tone]}`}><CircleAlert size={17} aria-hidden="true" /></span>
                  <span><strong>{item.title}</strong><small>{item.text}</small></span>
                  <ArrowLeft size={16} className={styles.arrow} aria-hidden="true" />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState>لا توجد عناصر تحتاج متابعة الآن.</EmptyState>
          )}
        </Card>

        <Card title="إجراءات سريعة">
          <div className={styles.shortcutGrid}>
            {QUICK_ACTIONS.map(([label, Icon, to]) => (
              <Link className={styles.shortcut} key={label} to={to}>
                <Icon size={19} aria-hidden="true" /><span>{label}</span>
              </Link>
            ))}
          </div>
        </Card>

        <Card title="جلسات اليوم" className={styles.tableCard}>
          {today.halaqas.length ? (
            <div className={styles.attentionList}>
              {today.halaqas.map((row) => {
                const [label, tone] = TODAY_STATUS[row.status];
                return (
                  <Link className={styles.attentionItem} key={row._id} to={row.sessionId ? `/dashboard/sessions/${row.sessionId}` : `/dashboard/admin/circles/${row._id}`}>
                    <span className={styles.sessionText}><strong>{row.name}</strong><small>{row.teacher ?? '—'} · {formatNumber(row.students)} طالب</small></span>
                    <Badge tone={tone}>{label}</Badge>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState icon={BookOpenCheck}>لا توجد حلقات مجدولة اليوم.</EmptyState>
          )}
        </Card>

        <Card title="الاشتراكات">
          <div className={styles.attentionList}>
            {[
              ['نشط', subscriptions.active, 'success'],
              ['مستحق', subscriptions.due, 'warning'],
              ['متأخر', subscriptions.overdue, 'danger'],
              ['معلّق', subscriptions.suspended, 'neutral'],
              ['بدون اشتراك', subscriptions.withoutSubscription, 'neutral'],
            ].map(([label, value, tone]) => (
              <div className={styles.attentionItem} key={label}>
                <Badge tone={tone}>{label}</Badge>
                <strong className={styles.arrow} style={{ color: 'var(--color-ink)' }}>{formatNumber(value)}</strong>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
