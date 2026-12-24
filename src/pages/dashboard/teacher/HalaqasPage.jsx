import { Link } from 'react-router-dom';
import { BookOpenCheck, RefreshCw } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getUserRole, listHalaqas } from '../../../services/api.js';
import { useLoader } from '../../../hooks/useLoader.js';
import { deliveryLabel, formatDay, isOnline, scheduleText } from '../../../utils/education.js';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';

// حلقات المعلم (أو حلقات المشرف)
export default function HalaqasPage() {
  const isTeacher = getUserRole() === 'teacher';
  const { data, loading, error, reload } = useLoader(() => listHalaqas(), []);
  const halaqas = data ?? [];
  const active = halaqas.filter((item) => item.active);
  const inactive = halaqas.filter((item) => !item.active);

  return (
    <div className={s.page}>
      <header className={admin.heading}>
        <div className={admin.titleGroup}>
          <span className={admin.icon}><BookOpenCheck size={22} /></span>
          <div><h2>{isTeacher ? 'حلقاتي' : 'الحلقات'}</h2><p>{isTeacher ? 'الحلقات المسندة إليك' : 'الحلقات التي تشرف عليها'}</p></div>
        </div>
      </header>
      {error ? (
        <Card>
          <div className={admin.loadError} role="alert"><span>{error}</span>
            <button type="button" className={admin.secondaryButton} onClick={reload}><RefreshCw size={16} />إعادة المحاولة</button>
          </div>
        </Card>
      ) : loading && !data ? (
        <Card><EmptyState>جاري التحميل...</EmptyState></Card>
      ) : !halaqas.length ? (
        <Card><EmptyState icon={BookOpenCheck}>لا توجد حلقات مسندة إليك بعد. تواصل مع إدارة المركز.</EmptyState></Card>
      ) : (
        <>
          <ul className={s.cards} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {active.map((item) => (
              <li key={item._id}>
                <Link className={s.halaqaCard} to={`/dashboard/halaqas/${item._id}`}>
                  <strong>{item.name}{isOnline(item) && <> <Badge tone="info">{deliveryLabel(item)}</Badge></>}</strong>
                  <small>{scheduleText(item)}</small>
                  {!isTeacher && <small>المعلم: {item.teacher?.name ?? '—'}</small>}
                  <div className={s.cardFoot}>
                    <small>{item.studentsCount} طالب</small>
                    <small>{item.lastReportDate ? `آخر جلسة: ${formatDay(new Date(item.lastReportDate).toISOString().slice(0, 10), { weekday: false })}` : 'لا توجد جلسات بعد'}</small>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {inactive.length > 0 && (
            <p className={s.muted}>حلقات متوقفة: {inactive.map((item) => item.name).join('، ')} <Badge tone="neutral">متوقفة</Badge></p>
          )}
        </>
      )}
    </div>
  );
}
