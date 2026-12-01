import {
  ArrowLeft, BookOpenCheck, CalendarCheck, CheckCheck, ClipboardList,
  GraduationCap, ShieldCheck, Sparkles,
  Target, Users, Clock3, CircleAlert, FileText, CalendarDays,
} from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Card from '../../components/dashboard/Card.jsx';
import Badge from '../../components/dashboard/Badge.jsx';
import EmptyState from '../../components/dashboard/EmptyState.jsx';
// معاينة تصميم ببيانات وهمية — غير مربوطة بأي مسار في التشغيل الفعلي (Phase 00).
// تبقى كمرجع تصميمي للوحات المعلم والمشرف والطالب في المراحل القادمة.
import styles from './admin/AdminOverviewPage.module.css';

const roles = [
  { id: 'admin', title: 'إدارة المركز', description: 'بيانات فعلية — الطلاب والحلقات والاشتراكات', icon: ShieldCheck, color: 'teal' },
  { id: 'teacher', title: 'المعلم', description: 'حصصي، الحضور، التسميع وخطة الطلاب', icon: BookOpenCheck, color: 'gold' },
  { id: 'supervisor', title: 'المشرف', description: 'متابعة الحلقات والتقارير والزيارات', icon: ClipboardList, color: 'blue' },
  { id: 'student', title: 'الطالب', description: 'رحلتي مع القرآن وخطتي وإنجازاتي', icon: GraduationCap, color: 'green' },
];

const dashboards = {
  admin: {
    title: 'لوحة إدارة المركز',
    subtitle: 'متابعة الصورة العامة للعمل التعليمي والتشغيلي.',
    metrics: [
      ['إجمالي الطلاب', '248', Users, '12 طالبًا هذا الشهر'],
      ['الحلقات النشطة', '18', BookOpenCheck, 'في 3 أقسام'],
      ['متوسط الحضور', '91%', CalendarCheck, 'آخر 30 يومًا'],
      ['طلبات تحتاج متابعة', '7', CircleAlert, '3 عاجلة'],
    ],
    attention: [
      ['تقارير أسبوعية متأخرة', 'حلقتان لم ترفعا تقريرهما بعد', 'warning'],
      ['طلبات أولياء الأمور', '4 طلبات بانتظار التعيين', 'info'],
      ['اشتراكات مستحقة', '6 اشتراكات تحتاج مراجعة الحسابات', 'danger'],
    ],
    rows: [['حلقة النور', 'الشيخ أحمد السيد', '16 طالبًا', 'منتظمة'], ['حلقة الفرقان', 'الأستاذة هدى كمال', '14 طالبًا', 'تحتاج متابعة'], ['حلقة البراعم', 'الأستاذ خالد منصور', '12 طالبًا', 'منتظمة']],
    columns: ['الحلقة', 'المعلم', 'الطلاب', 'الحالة'],
    shortcuts: [['إدارة الطلاب', Users], ['إدارة الحلقات', BookOpenCheck], ['التقارير', FileText], ['المهام', CheckCheck]],
  },
  teacher: {
    title: 'لوحة المعلم',
    subtitle: 'ابدأ بحصص اليوم، ثم سجّل الحضور والتسميع بسهولة.',
    metrics: [
      ['حصص اليوم', '3', CalendarDays, 'الحصة التالية 10:30 ص'],
      ['طلاب حلقاتي', '28', Users, 'في حلقتين'],
      ['حضور اليوم', '24 / 28', CalendarCheck, '4 حالات غياب أو تأخر'],
      ['تقارير مطلوبة', '2', FileText, 'قبل نهاية الأسبوع'],
    ],
    attention: [
      ['تسجيل التسميع', 'أكمل سجل حصة حلقة النور', 'warning'],
      ['متابعة طالب', 'مراجعة خطة الطالب عمر خالد', 'info'],
    ],
    rows: [['09:00 ص', 'حلقة النور', '12 طالبًا', 'انتهت'], ['10:30 ص', 'حلقة البراعم', '9 طلاب', 'قادمة'], ['12:00 م', 'حلقة الماهرين', '7 طلاب', 'قادمة']],
    columns: ['الوقت', 'الحلقة', 'الطلاب', 'الحالة'],
    shortcuts: [['تسجيل الحضور', CalendarCheck], ['سجل التسميع', BookOpenCheck], ['خطة الحفظ', Target], ['تقاريري', FileText]],
  },
  supervisor: {
    title: 'لوحة المشرف',
    subtitle: 'راقب انتظام الحلقات وساعد المعلمين على معالجة التعثر مبكرًا.',
    metrics: [
      ['الحلقات المسندة', '8', BookOpenCheck, 'في قسمين'],
      ['المعلمون', '9', Users, '8 نشطون هذا الأسبوع'],
      ['زيارات هذا الأسبوع', '4', CalendarDays, 'زيارة واحدة لم تُعتمد'],
      ['طلاب يحتاجون متابعة', '5', CircleAlert, 'حسب آخر التقارير'],
    ],
    attention: [
      ['زيارة إشرافية', 'اعتماد ملاحظات زيارة حلقة الفرقان', 'warning'],
      ['طلاب متعثرون', 'راجع خطط المراجعة لثلاثة طلاب', 'danger'],
    ],
    rows: [['حلقة الفرقان', 'هدى كمال', '16 طالبًا', 'تقرير مطلوب'], ['حلقة النور', 'أحمد السيد', '14 طالبًا', 'مكتمل'], ['حلقة البراعم', 'خالد منصور', '11 طالبًا', 'مكتمل']],
    columns: ['الحلقة', 'المعلم', 'الطلاب', 'آخر تقرير'],
    shortcuts: [['الحلقات', BookOpenCheck], ['الزيارات', ClipboardList], ['تقييم المعلمين', GraduationCap], ['المتابعات', CheckCheck]],
  },
  student: {
    title: 'رحلتي مع القرآن',
    subtitle: 'خطوة صغيرة كل يوم تقرّبك من هدفك.',
    metrics: [
      ['المحفوظ', '3 أجزاء', BookOpenCheck, 'آخر إنجاز: سورة آل عمران'],
      ['هدف الأسبوع', '5 من 7', Target, 'أيام أنجزت فيها خطتك'],
      ['المراجعة', 'جزء ونصف', Sparkles, 'هذا الشهر'],
      ['إنجازاتي', '4', GraduationCap, 'شارات تقدير'],
    ],
    attention: [
      ['خطة اليوم', 'راجع سورة البقرة من الآية 1 إلى 20', 'info'],
      ['واجب جديد', 'تدريب أحكام النون الساكنة', 'warning'],
    ],
    rows: [['الأحد', 'مراجعة سورة البقرة', '1–20', 'مكتمل'], ['الثلاثاء', 'حفظ سورة آل عمران', '21–30', 'قادم'], ['الخميس', 'تدريب تجويد', 'الإظهار', 'قادم']],
    columns: ['اليوم', 'النشاط', 'الهدف', 'الحالة'],
    shortcuts: [['خطتي التعليمية', Target], ['المكتبة', BookOpenCheck], ['واجباتي', ClipboardList], ['شهاداتي', GraduationCap]],
  },
};

const DemoNotice = () => (
  <div className={styles.demo} role="note">
    <Sparkles size={17} aria-hidden="true" />
    <span>معاينة للواجهة — الأرقام والسجلات المعروضة توضيحية وليست بيانات فعلية.</span>
  </div>
);

export default function WorkspacesPage() {
  const { role } = useParams();
  // لوحة الإدارة متربطة بالبيانات الفعلية على /dashboard
  if (role === 'admin') return <Navigate to="/dashboard" replace />;
  const dashboard = role ? dashboards[role] : null;

  if (!dashboard) {
    return (
      <div className={styles.page}>
        <DemoNotice />
        <header className={styles.heading}>
          <div><p className={styles.eyebrow}>مساحات العمل</p><h2>اختر لوحة للمعاينة</h2><p>هذه روابط استعراض للواجهات. الصلاحيات الفعلية يحددها الـbackend.</p></div>
        </header>
        <div className={styles.roleGrid}>
          {roles.map(({ id, title, description, icon: Icon, color }) => (
            <Link key={id} to={'/dashboard/workspaces/' + id} className={styles.roleCard}>
              <span className={styles.roleIcon + ' ' + styles[color]}><Icon size={23} aria-hidden="true" /></span>
              <span className={styles.roleText}><strong>{title}</strong><small>{description}</small></span>
              <ArrowLeft size={19} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const roleMeta = roles.find((item) => item.id === role);
  return (
    <div className={styles.page}>
      <DemoNotice />
      <div className={styles.backRow}><Link to="/dashboard/workspaces" className={styles.back}><ArrowLeft size={16} />كل اللوحات</Link><Badge tone="neutral">{roleMeta?.title}</Badge></div>
      <header className={styles.heading}>
        <div><p className={styles.eyebrow}>مركز واعد</p><h2>{dashboard.title}</h2><p>{dashboard.subtitle}</p></div>
        <span className={styles.updated}><Clock3 size={15} />ملخص توضيحي</span>
      </header>
      <section className={styles.metrics} aria-label="المؤشرات">
        {dashboard.metrics.map(([label, value, Icon, hint]) => (
          <Card key={label} className={styles.metric}>
            <div className={styles.metricTop}><span>{label}</span><span className={styles.metricIcon}><Icon size={19} aria-hidden="true" /></span></div>
            <strong className={styles.metricValue}>{value}</strong>
            <small>{hint}</small>
          </Card>
        ))}
      </section>
      <div className={styles.contentGrid}>
        <Card title="يحتاج إلى انتباهك" className={styles.attentionCard}>
          <div className={styles.attentionList}>
            {dashboard.attention.map(([title, text, tone]) => (
              <div className={styles.attentionItem} key={title}>
                <span className={styles.alertIcon + ' ' + styles[tone]}><CircleAlert size={17} /></span>
                <span><strong>{title}</strong><small>{text}</small></span>
                <ArrowLeft size={16} className={styles.arrow} aria-hidden="true" />
              </div>
            ))}
          </div>
        </Card>
        <Card title={role === 'student' ? 'خطة هذا الأسبوع' : 'وحدات العمل'}>
          <div className={styles.shortcutGrid}>
            {dashboard.shortcuts.map(([label, Icon]) => (
              <div className={styles.shortcut} key={label}>
                <Icon size={19} aria-hidden="true" /><span>{label}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title={role === 'student' ? 'خطتي القادمة' : role === 'teacher' ? 'جدول اليوم' : 'متابعة سريعة'} className={styles.tableCard}>
          {dashboard.rows.length ? (
            <div className={styles.tableWrap}>
              <table>
                <thead><tr>{dashboard.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
                <tbody>{dashboard.rows.map((row, index) => <tr key={index}>{row.map((value) => <td key={value}>{value}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ) : <EmptyState>لا توجد عناصر للعرض حاليًا.</EmptyState>}
        </Card>
        <Card title="نظرة على التقدم" className={styles.progressCard}>
          <div className={styles.progressIntro}><div><small>مؤشر إنجاز توضيحي</small><strong>{role === 'student' ? '72%' : '84%'}</strong></div><span><Sparkles size={18} />يتحدث عند ربط البيانات</span></div>
          <div className={styles.progressTrack}><span style={{ width: role === 'student' ? '72%' : '84%' }} /></div>
          <p>سيتم احتساب هذا المؤشر من سجلات النظام بعد ربط الواجهة بالـbackend.</p>
        </Card>
      </div>
    </div>
  );
}



