import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useSelectedChild } from '../../../context/ChildContext.jsx';
import Avatar from '../Avatar.jsx';
import ProgressBar from '../ProgressBar.jsx';
import SubscriptionBadge from '../SubscriptionBadge.jsx';
import { formatAge, formatJuz } from '../../../utils/format.js';
import s from './children.module.css';

export default function ChildCard({ overview }) {
  const { selectChild } = useSelectedChild();
  const { child, progress, attendance, payments } = overview;
  const hasAttendance = attendance.percent !== null;

  return (
    <article className={s.card}>
      <div className={s.cardTop}>
        <Avatar name={child.name} size={56} />
        <div className={s.cardId}>
          <h3 className={s.cardName}>{child.name}</h3>
          <p className={s.cardAge}>{formatAge(child.age)}</p>
        </div>
        <SubscriptionBadge status={payments?.status} />
      </div>

      <dl className={s.rows}>
        <div><dt>الحلقة</dt><dd>{child.circle}</dd></div>
        <div><dt>المعلم</dt><dd>{child.teacher}</dd></div>
      </dl>

      <div className={s.tiles}>
        <div className={s.tile}>
          <small>إجمالي المحفوظ</small>
          <strong>{formatJuz(progress?.memorizedJuz)}</strong>
        </div>
        <div className={s.tile}>
          <small>آخر تقييم</small>
          <strong>{progress?.lastRating ?? 'غير متاح'}</strong>
        </div>
      </div>

      <div>
        <div className={s.attHead}>
          <span>نسبة الحضور</span>
          <strong>{hasAttendance ? `${attendance.percent}%` : '—'}</strong>
        </div>
        {hasAttendance ? (
          <ProgressBar value={attendance.percent} label="نسبة الحضور" />
        ) : (
          <p className={s.muted}>لا توجد أيام حضور مسجلة.</p>
        )}
      </div>

      <Link
        to={`/dashboard/children/${child.id}`}
        className={s.viewBtn}
        onClick={() => selectChild(child.id)}
        aria-label={`عرض الملف: ${child.name}`}
      >
        عرض الملف
        <ArrowLeft size={18} aria-hidden="true" />
      </Link>
    </article>
  );
}