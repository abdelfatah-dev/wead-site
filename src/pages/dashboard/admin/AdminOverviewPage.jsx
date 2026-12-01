import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowLeft, BookOpenCheck, CalendarCheck, CircleAlert, Clock3, CreditCard,
  GraduationCap, RefreshCw, Users,
} from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getAdminOverview } from '../../../services/api.js';
import { formatCurrency, formatDate, formatNumber } from '../../../utils/format.js';
import styles from './AdminOverviewPage.module.css';

function buildAttention(data) {
  const items = [];
  const { attention, subscriptions } = data;
  if (attention.overdueSubscriptions) {
    items.push(['اشتراكات متأخرة', `${attention.overdueSubscriptions} اشتراك تجاوز موعد التجديد بأكثر من أسبوع`, 'danger', '/dashboard/admin/students']);
  }
  if (attention.dueSubscriptions) {
    items.push(['اشتراكات مستحقة', `${attention.dueSubscriptions} اشتراك مستحق الآن أو خلال 3 أيام`, 'warning', '/dashboard/admin/students']);
  }
  if (attention.staleHalaqas.length) {
    const names = attention.staleHalaqas.slice(0, 3).map((item) => item.name).join('، ');
    items.push(['حلقات بدون تقرير حديث', `${attention.staleHalaqas.length} حلقة لم ترفع تقريرًا منذ أسبوع: ${names}`, 'warning', '/dashboard/admin/circles']);
  }
  if (attention.studentsWithoutHalaqa) {
    items.push(['طلاب بدون حلقة', `${attention.studentsWithoutHalaqa} طالب لم يُسند إلى حلقة بعد`, 'info', '/dashboard/admin/students']);
  }
  if (subscriptions.withoutSubscription) {
    items.push(['طلاب بدون اشتراك', `${subscriptions.withoutSubscription} طالب لم يُسجّل له اشتراك`, 'info', '/dashboard/admin/students']);
  }
  return items;
}

const SHORTCUTS = [
  ['إدارة الطلاب', Users, '/dashboard/admin/students'],
  ['إدارة المعلمين', GraduationCap, '/dashboard/admin/teachers'],
  ['إدارة الحلقات', BookOpenCheck, '/dashboard/admin/circles'],
  ['حالة النظام', Activity, '/dashboard/system'],
];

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

  const { metrics, subscriptions } = data;
  const needsAttention = subscriptions.due + subscriptions.overdue;
  const cards = [
    ['إجمالي الطلاب', formatNumber(metrics.totalStudents), Users, `${formatNumber(metrics.newStudentsThisMonth)} طالب جديد هذا الشهر`],
    ['الحلقات النشطة', formatNumber(metrics.activeHalaqas), BookOpenCheck, `${formatNumber(metrics.teachersCount)} معلم نشط`],
    ['متوسط الحضور', metrics.attendancePercent === null ? '—' : `${metrics.attendancePercent}%`, CalendarCheck,
      metrics.attendanceRecorded ? `آخر 30 يومًا · ${formatNumber(metrics.attendanceRecorded)} سجل` : 'لا توجد سجلات حضور آخر 30 يومًا'],
    ['اشتراكات تحتاج متابعة', formatNumber(needsAttention), CreditCard,
      subscriptions.totalDue ? `إجمالي المستحق ${formatCurrency(subscriptions.totalDue)}` : 'لا توجد مبالغ مستحقة'],
  ];
  const attention = buildAttention(data);

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>مركز واعد</p>
          <h2>لوحة إدارة المركز</h2>
          <p>متابعة الصورة العامة للطلاب والحلقات والاشتراكات.</p>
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
        <Card title="يحتاج إلى انتباهك" className={styles.attentionCard}>
          {attention.length ? (
            <div className={styles.attentionList}>
              {attention.map(([title, text, tone, to]) => (
                <Link className={styles.attentionItem} key={title} to={to}>
                  <span className={`${styles.alertIcon} ${styles[tone]}`}><CircleAlert size={17} aria-hidden="true" /></span>
                  <span><strong>{title}</strong><small>{text}</small></span>
                  <ArrowLeft size={16} className={styles.arrow} aria-hidden="true" />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState>لا توجد عناصر تحتاج متابعة الآن.</EmptyState>
          )}
        </Card>

        <Card title="وحدات العمل">
          <div className={styles.shortcutGrid}>
            {SHORTCUTS.map(([label, Icon, to]) => (
              <Link className={styles.shortcut} key={label} to={to}>
                <Icon size={19} aria-hidden="true" /><span>{label}</span>
              </Link>
            ))}
          </div>
        </Card>

        <Card title="الحلقات" className={styles.tableCard}>
          {data.halaqas.length ? (
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr><th>الحلقة</th><th>المعلم</th><th>الطلاب</th><th>آخر تقرير</th><th>الحالة</th></tr>
                </thead>
                <tbody>
                  {data.halaqas.map((row) => (
                    <tr key={row.id}>
                      <td><Link to={`/dashboard/admin/circles/${row.id}`}>{row.name}</Link></td>
                      <td>{row.teacher}</td>
                      <td>{formatNumber(row.studentsCount)}</td>
                      <td>{row.lastReportDate ? formatDate(row.lastReportDate) : 'لا يوجد'}</td>
                      <td>
                        <Badge tone={row.needsFollowUp ? 'warning' : 'success'}>
                          {row.needsFollowUp ? 'تحتاج متابعة' : 'منتظمة'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={BookOpenCheck}>لا توجد حلقات نشطة بعد.</EmptyState>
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
