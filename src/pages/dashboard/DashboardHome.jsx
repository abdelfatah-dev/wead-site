import { Link } from 'react-router-dom';
import { ChevronLeft, FileText, Megaphone, MessageSquarePlus } from 'lucide-react';
import { useSelectedChild } from '../../context/ChildContext.jsx';
import Card from '../../components/dashboard/Card.jsx';
import EmptyState from '../../components/dashboard/EmptyState.jsx';
import LoadState from '../../components/dashboard/LoadState.jsx';
import ProgressCard from '../../components/dashboard/home/ProgressCard.jsx';
import AttendanceCard from '../../components/dashboard/home/AttendanceCard.jsx';
import PaymentCard from '../../components/dashboard/home/PaymentCard.jsx';
import { AlertList, HomeworkItem, KidTabs, LastFollowUpCard, RequestRow } from './family/shared.jsx';
import { formatDate } from '../../utils/format.js';
import s from './family/family.module.css';
import { firstName } from '../../utils/names.js';

// الصفحة الرئيسية لولي الأمر: كل ما يحتاجه عن الابن المحدد في شاشة واحدة
export default function DashboardHome() {
  const { overview, kids, child, selectChild, requests, announcements, loading, error, reload, updateHomework } = useSelectedChild();

  if (loading || error) {
    return <LoadState title="الرئيسية" loading={loading} error={error} onRetry={reload} />;
  }

  if (!overview) {
    return (
      <Card title="الرئيسية">
        <EmptyState>لا يوجد أبناء مسجلون على هذا الحساب. تواصل مع إدارة المركز لربط أبنائك.</EmptyState>
      </Card>
    );
  }

  const { progress, attendance, lastReport, payments, homework, month, alerts = [] } = overview;
  const childPath = `/dashboard/children/${child.id}`;
  const allAlerts = [
    ...alerts.map((alert) => ({ ...alert, to: `${childPath}?tab=${alert.tab}` })),
    ...(requests?.awaiting ? [{ key: 'awaiting', tone: 'danger', text: `المركز ينتظر ردك على ${requests.awaiting === 1 ? 'طلب' : `${requests.awaiting} طلبات`}`, to: '/dashboard/requests?view=open' }] : []),
  ];

  return (
    <div className={s.page}>
      <KidTabs kids={kids} selectedId={child.id} onSelect={selectChild} />

      <section className={s.hero}>
        <div className={s.heroText}>
          <h2>{child.name}</h2>
          <p>{child.circle} · المعلم: {child.teacher}</p>
        </div>
        <div className={s.heroActions}>
          <Link to={childPath} className={`${s.heroBtn} ${s.heroBtnMain}`}><FileText size={17} aria-hidden="true" />الملف الكامل</Link>
          <Link to={`/dashboard/requests/new?student=${child.id}`} className={s.heroBtn}><MessageSquarePlus size={17} aria-hidden="true" />تواصل مع المركز</Link>
        </div>
      </section>

      {allAlerts.length > 0 && (
        <Card title="يحتاج متابعتك">
          <AlertList alerts={allAlerts} />
        </Card>
      )}

      <div className={s.grid}>
        <LastFollowUpCard className={s.span8} report={lastReport} child={child} />

        <Card title="الواجب الحالي" className={s.span4} action={<Link className={s.linkBtn} to={`${childPath}?tab=homework`}>كل الواجبات</Link>}>
          {homework?.pending?.length ? (
            <ul className={s.list}>
              {homework.pending.slice(0, 3).map((item) => <HomeworkItem key={item.id} item={item} onChanged={(updated) => updateHomework(child.id, updated)} />)}
            </ul>
          ) : <EmptyState>لا يوجد واجب مطلوب حاليًا.</EmptyState>}
        </Card>

        <ProgressCard className={s.span4} month={month} progress={progress} />
        <AttendanceCard className={s.span4} attendance={attendance} />

        <Card title="طلباتي" className={s.span4} action={<Link className={s.linkBtn} to="/dashboard/requests">عرض الكل</Link>}>
          {requests?.recent?.length ? (
            <ul className={s.list}>{requests.recent.map((request) => <RequestRow key={request.id} request={request} />)}</ul>
          ) : <EmptyState>لم ترسل أي طلب بعد. يمكنك إرسال استفسار أو شكوى في أي وقت.</EmptyState>}
          <Link to="/dashboard/requests/new" className={s.btn}><MessageSquarePlus size={16} aria-hidden="true" />طلب جديد</Link>
        </Card>

        {announcements?.length > 0 && (
          <Card title="رسائل من المركز" className={s.span6}>
            <ul className={s.list}>
              {announcements.map((item) => (
                <li key={item.id} className={s.item}>
                  <Megaphone size={18} color="var(--color-teal)" aria-hidden="true" />
                  <div className={s.itemMain}><strong>{item.title}</strong><small>{item.body} · {formatDate(item.createdAt)}</small></div>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <PaymentCard className={s.span6} payments={payments} childName={child.name} />
      </div>

      <Link to={childPath} className={s.back}>عرض الملف التعليمي الكامل لـ{firstName(child.name)} <ChevronLeft size={16} aria-hidden="true" /></Link>
    </div>
  );
}
