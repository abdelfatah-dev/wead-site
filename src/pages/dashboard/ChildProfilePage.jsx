import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, MessageSquarePlus, UserX } from 'lucide-react';
import { useSelectedChild } from '../../context/ChildContext.jsx';
import { formatAge } from '../../utils/format.js';
import Card from '../../components/dashboard/Card.jsx';
import Avatar from '../../components/dashboard/Avatar.jsx';
import ChildPhoto from '../../components/dashboard/children/ChildPhoto.jsx';
import EmptyState from '../../components/dashboard/EmptyState.jsx';
import LoadState from '../../components/dashboard/LoadState.jsx';
import SubscriptionBadge from '../../components/dashboard/SubscriptionBadge.jsx';
import SubscriptionSummaryCard from '../../components/dashboard/children/SubscriptionSummaryCard.jsx';
import { HistoryItem } from './teacher/StudentProfilePage.jsx';
import {
  getChildAttendance, getChildHomework, getChildProgress, getChildReport, getStudentFollowUps, listRequests,
} from '../../services/api.js';
import { useLoader } from '../../hooks/useLoader.js';
import {
  AttendancePanel, HomeworkPanel, KidTabs, LastFollowUpCard, ProgressPanel, ReportPanel, RequestRow, Tabs,
} from './family/shared.jsx';
import teacherStyles from './teacher/teacher.module.css';
import c from '../../components/dashboard/children/children.module.css';
import s from './family/family.module.css';
import ReportExportPanel from '../../components/report/ReportExportPanel.jsx';
import MyAwardsCard from '../../components/awards/MyAwardsCard.jsx';
import Achievements from '../../components/report/Achievements.jsx';
import MemorizationMap from '../../components/edu/MemorizationMap.jsx';
import StudentPlan from '../../components/edu/StudentPlan.jsx';
import ParentStatement from '../../components/finance/ParentStatement.jsx';

const TABS = [
  { key: 'overview', label: 'نظرة عامة' },
  { key: 'progress', label: 'الحفظ والمراجعة' },
  { key: 'attendance', label: 'الحضور' },
  { key: 'homework', label: 'الواجبات' },
  { key: 'report', label: 'التقارير' },
  { key: 'records', label: 'سجل المتابعة' },
  { key: 'payments', label: 'المدفوعات' },
  { key: 'requests', label: 'الطلبات' },
];

const BackLink = () => (
  <Link to="/dashboard/children" className={s.back}>
    <ArrowRight size={16} aria-hidden="true" />
    العودة إلى أبنائي
  </Link>
);

// الملف التعليمي الكامل لابن واحد. كل البيانات من مسارات تتحقق من ملكية الابن في الـbackend.
export default function ChildProfilePage() {
  const { childId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'overview';
  const { child: selectedChild, kids, selectChild, loading, error, reload } = useSelectedChild();

  const overview = useMemo(() => {
    const child = kids.find((kid) => String(kid.id) === String(childId));
    return child ? { child, ...(child.overview ?? {}) } : null;
  }, [kids, childId]);

  useEffect(() => {
    if (overview && String(selectedChild?.id) !== String(childId)) selectChild(childId);
  }, [childId, overview, selectedChild?.id, selectChild]);

  if (loading || error) {
    return <div className={s.page}><BackLink /><LoadState title="ملف الابن" loading={loading} error={error} onRetry={reload} /></div>;
  }
  if (!overview) {
    return (
      <div className={s.page}>
        <BackLink />
        <Card title="ملف الابن"><EmptyState icon={UserX}>لم يتم العثور على ابن بهذا الرابط.</EmptyState></Card>
      </div>
    );
  }

  const { child } = overview;
  const setTab = (key) => setParams(key === 'overview' ? {} : { tab: key }, { replace: true });
  const switchChild = (id) => navigate(`/dashboard/children/${id}${tab === 'overview' ? '' : `?tab=${tab}`}`);

  return (
    <div className={s.page}>
      <BackLink />
      <KidTabs kids={kids} selectedId={child.id} onSelect={switchChild} />

      <section className={s.hero}>
        <ChildPhoto key={child.id} childId={child.id} name={child.name} fallback={<Avatar name={child.name} size={56} />} />
        <div className={s.heroText}>
          <h2>{child.name}</h2>
          <p>{child.circle} · المعلم: {child.teacher}</p>
        </div>
        <div className={s.heroActions}>
          <Link to={`/dashboard/requests/new?student=${child.id}`} className={s.heroBtn}><MessageSquarePlus size={17} aria-hidden="true" />تواصل بخصوصه</Link>
        </div>
      </section>

      <Tabs tabs={TABS} value={tab} onChange={setTab} label="أقسام ملف الابن" />

      {tab === 'overview' && <OverviewTab overview={overview} />}
      {tab === 'overview' && <MyAwardsCard key={`awards-${child.id}`} studentId={child.id} />}
      {tab === 'progress' && <ProgressTab childId={child.id} />}
      {tab === 'progress' && <MemorizationMap key={`map-${child.id}`} studentId={child.id} />}
      {tab === 'progress' && <StudentPlan key={`plan-${child.id}`} studentId={child.id} />}
      {tab === 'progress' && <Achievements key={`ach-${child.id}`} studentId={child.id} />}
      {tab === 'report' && <Link to="/dashboard/period-reports" className={s.back}>التقارير الأسبوعية والشهرية المنشورة ←</Link>}
      {tab === 'attendance' && <AttendancePanel key={child.id} load={(q) => getChildAttendance(child.id, q)} />}
      {tab === 'homework' && <HomeworkPanel key={child.id} load={(q) => getChildHomework(child.id, q)} />}
      {tab === 'report' && <ReportPanel key={child.id} load={(q) => getChildReport(child.id, q)} />}
      {tab === 'report' && <ReportExportPanel key={`export-${child.id}`} studentId={child.id} />}
      {tab === 'records' && <ChildHistory key={child.id} childId={child.id} />}
      {tab === 'payments' && <ParentStatement key={`pay-${child.id}`} studentId={child.id} />}
      {tab === 'requests' && <ChildRequests key={child.id} childId={child.id} />}
    </div>
  );
}

function OverviewTab({ overview }) {
  const { child, lastReport, payments } = overview;
  return (
    <div className={s.grid}>
      <LastFollowUpCard className={s.span8} report={lastReport} child={child} />
      <Card title="بيانات الابن" className={s.span4}>
        <dl className={c.facts}>
          <div className={c.fact}><dt>العمر</dt><dd>{formatAge(child.age)}</dd></div>
          <div className={c.fact}><dt>الحلقة</dt><dd>{child.circle}</dd></div>
          <div className={c.fact}><dt>المعلم</dt><dd>{child.teacher}</dd></div>
          <div className={c.fact}><dt>المستوى الحالي</dt><dd>{child.level}</dd></div>
          <div className={c.fact}><dt>حالة الاشتراك</dt><dd><SubscriptionBadge status={payments?.status} /></dd></div>
        </dl>
      </Card>
      <SubscriptionSummaryCard className={s.span6} payments={payments} />
    </div>
  );
}

function ProgressTab({ childId }) {
  const { data, error } = useLoader(() => getChildProgress(childId), [childId]);
  if (error) return <Card><EmptyState>{error}</EmptyState></Card>;
  if (!data) return <Card><EmptyState>جاري التحميل...</EmptyState></Card>;
  return <ProgressPanel data={data} />;
}

// سجل متابعة الابن (الجلسات المكتملة فقط — الحماية في الـbackend)
function ChildHistory({ childId }) {
  const [limit, setLimit] = useState(10);
  const { data, loading, error } = useLoader(() => getStudentFollowUps(childId, { page: 1, limit }), [childId, limit]);
  const items = data?.data ?? [];
  return (
    <Card title="سجل المتابعة">
      {loading && !data ? <EmptyState>جاري التحميل...</EmptyState>
        : error ? <EmptyState>{error}</EmptyState>
          : items.length ? (
            <>
              <ul className={teacherStyles.history}>
                {items.map((item) => <HistoryItem key={item.id} item={item} showInternal={false} />)}
              </ul>
              {data.total > items.length && (
                <button type="button" className={s.btn} onClick={() => setLimit(limit + 10)} disabled={loading}>
                  {loading ? 'جاري التحميل...' : 'عرض المزيد'}
                </button>
              )}
            </>
          ) : <EmptyState>لا توجد متابعات مسجلة بعد.</EmptyState>}
    </Card>
  );
}

function ChildRequests({ childId }) {
  const load = useCallback(() => listRequests({ student: childId, limit: 20 }), [childId]);
  const { data, error } = useLoader(load, [childId]);
  return (
    <Card title="الطلبات الخاصة بهذا الابن" action={<Link to={`/dashboard/requests/new?student=${childId}`} className={`${s.btnPrimary} ${s.btnSmall}`}>طلب جديد</Link>}>
      {error ? <EmptyState>{error}</EmptyState> : !data ? <EmptyState>جاري التحميل...</EmptyState>
        : data.data.length ? <ul className={s.list}>{data.data.map((request) => <RequestRow key={request.id} request={request} />)}</ul>
          : <EmptyState>لا توجد طلبات مرتبطة بهذا الابن.</EmptyState>}
    </Card>
  );
}
