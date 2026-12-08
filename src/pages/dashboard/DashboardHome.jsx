import { useSelectedChild } from '../../context/ChildContext.jsx';
import Card from '../../components/dashboard/Card.jsx';
import EmptyState from '../../components/dashboard/EmptyState.jsx';
import LoadState from '../../components/dashboard/LoadState.jsx';
import WelcomeSection from '../../components/dashboard/home/WelcomeSection.jsx';
import StatCards from '../../components/dashboard/home/StatCards.jsx';
import ChildProfileCard from '../../components/dashboard/home/ChildProfileCard.jsx';
import ProgressCard from '../../components/dashboard/home/ProgressCard.jsx';
import ReportCard from '../../components/dashboard/home/ReportCard.jsx';
import AttendanceCard from '../../components/dashboard/home/AttendanceCard.jsx';
import PaymentCard from '../../components/dashboard/home/PaymentCard.jsx';
import HomeworkCard from '../../components/dashboard/home/HomeworkCard.jsx';
import s from '../../components/dashboard/home/home.module.css';

export default function DashboardHome() {
  const { overview, loading, error, reload } = useSelectedChild();

  if (loading || error) {
    return <LoadState title="الرئيسية" loading={loading} error={error} onRetry={reload} />;
  }

  if (!overview) {
    return (
      <Card title="الرئيسية">
        <EmptyState>لا يوجد أبناء مسجلون على هذا الحساب.</EmptyState>
      </Card>
    );
  }

  const { child, progress, attendance, lastReport, payments, homework, month } = overview;

  return (
    <div className={s.page}>
      <WelcomeSection child={child} />
      <StatCards progress={progress} attendance={attendance} />

      {/* بطاقات الإنجازات والمواعيد والإعلانات مخفية لعدم وجود مصدر بيانات حقيقي لها بعد */}
      <div className={s.grid}>
        <ReportCard className={s.span8} report={lastReport} />
        <HomeworkCard className={s.span4} homework={homework} />

        <ProgressCard className={s.span4} month={month} progress={progress} />
        <AttendanceCard className={s.span4} attendance={attendance} />
        <PaymentCard className={s.span4} payments={payments} childName={child.name} />

        <ChildProfileCard className={s.span4} child={child} />
      </div>
    </div>
  );
}
