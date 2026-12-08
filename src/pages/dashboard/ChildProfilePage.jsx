
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, UserX } from 'lucide-react';
import { useSelectedChild } from '../../context/ChildContext.jsx';
import { formatAge } from '../../utils/format.js';
import Card from '../../components/dashboard/Card.jsx';
import Avatar from '../../components/dashboard/Avatar.jsx';
import EmptyState from '../../components/dashboard/EmptyState.jsx';
import LoadState from '../../components/dashboard/LoadState.jsx';
import SubscriptionBadge from '../../components/dashboard/SubscriptionBadge.jsx';
import AttendanceCard from '../../components/dashboard/home/AttendanceCard.jsx';
import ReportCard from '../../components/dashboard/home/ReportCard.jsx';
import MemorizationSummaryCard from '../../components/dashboard/children/MemorizationSummaryCard.jsx';
import SubscriptionSummaryCard from '../../components/dashboard/children/SubscriptionSummaryCard.jsx';
import HomeworkCard from '../../components/dashboard/home/HomeworkCard.jsx';
import { HistoryItem } from './teacher/StudentProfilePage.jsx';
import { getStudentFollowUps } from '../../services/api.js';
import { useLoader } from '../../hooks/useLoader.js';
import teacherStyles from './teacher/teacher.module.css';
import s from '../../components/dashboard/children/children.module.css';

const BackLink = () => (
  <Link to="/dashboard/children" className={s.back}>
    <ArrowRight size={16} aria-hidden="true" />
    العودة إلى أبنائي
  </Link>
);

export default function ChildProfilePage() {
  const { childId } = useParams();

  const {
    child: selectedChild,
    kids,
    selectChild,
    loading,
    error,
    reload,
  } = useSelectedChild();

  const overview = useMemo(() => {
    const child = kids.find(
      (kid) => String(kid.id) === String(childId)
    );

    return child
      ? { child, ...(child.overview ?? {}) }
      : null;
  }, [kids, childId]);

  useEffect(() => {
    if (overview && String(selectedChild?.id) !== String(childId)) {
      selectChild(childId);
    }
  }, [childId, overview, selectedChild?.id, selectChild]);

  if (loading || error) {
    return (
      <div className={s.page}>
        <BackLink />
        <LoadState title="ملف الابن" loading={loading} error={error} onRetry={reload} />
      </div>
    );
  }

  if (!overview) {
    return (
      <div className={s.page}>
        <BackLink />
        <Card title="ملف الابن">
          <EmptyState icon={UserX}>
            لم يتم العثور على ابن بهذا الرابط.
          </EmptyState>
        </Card>
      </div>
    );
  }

  const { child, progress, attendance, lastReport, payments, homework } = overview;

  return (
    <div className={s.page}>
      <BackLink />

      <Card>
        <div className={s.identity}>
          <Avatar name={child.name} size={72} />
          <h2 className={s.identityName}>{child.name}</h2>
        </div>

        <dl className={s.facts}>
          <div className={s.fact}>
            <dt>العمر</dt>
            <dd>{formatAge(child.age)}</dd>
          </div>
          <div className={s.fact}>
            <dt>الحلقة</dt>
            <dd>{child.circle}</dd>
          </div>
          <div className={s.fact}>
            <dt>المعلم</dt>
            <dd>{child.teacher}</dd>
          </div>
          <div className={s.fact}>
            <dt>المستوى الحالي</dt>
            <dd>{child.level}</dd>
          </div>
          <div className={s.fact}>
            <dt>حالة الاشتراك</dt>
            <dd>
              <SubscriptionBadge status={payments?.status} />
            </dd>
          </div>
        </dl>
      </Card>

      <div className={s.pgrid}>
        <MemorizationSummaryCard
          className={s.span6}
          progress={progress}
        />
        <AttendanceCard
          className={s.span6}
          attendance={attendance}
        />
        <ReportCard
          className={s.span8}
          report={lastReport}
        />
        <HomeworkCard className={s.span4} homework={homework} />
        <SubscriptionSummaryCard
          className={s.span4}
          payments={payments}
        />
        <ChildHistory childId={child.id} className={s.span8} />
      </div>
    </div>
  );
}

// سجل متابعة الابن (الجلسات المكتملة فقط — الحماية في الـbackend)
function ChildHistory({ childId, className }) {
  const [limit, setLimit] = useState(5);
  const { data, loading, error } = useLoader(() => getStudentFollowUps(childId, { page: 1, limit }), [childId, limit]);
  const items = data?.data ?? [];
  return (
    <Card title="سجل المتابعة" className={className}>
      {loading && !data ? <EmptyState>جاري التحميل...</EmptyState>
        : error ? <EmptyState>{error}</EmptyState>
          : items.length ? (
            <>
              <ul className={teacherStyles.history}>
                {items.map((item) => <HistoryItem key={item.id} item={item} showInternal={false} />)}
              </ul>
              {data.total > items.length && (
                <button type="button" className={s.viewBtn} onClick={() => setLimit(limit + 10)} disabled={loading}>
                  {loading ? 'جاري التحميل...' : 'عرض المزيد'}
                </button>
              )}
            </>
          ) : <EmptyState>لا توجد متابعات مسجلة بعد.</EmptyState>}
    </Card>
  );
}
