import Card from '../Card.jsx';
import EmptyState from '../EmptyState.jsx';
import { ayahsText } from '../../../utils/education.js';
import s from './home.module.css';

// تقدم هذا الشهر من الجلسات المكتملة (أرقام فعلية فقط)
export default function ProgressCard({ month, progress, className }) {
  if (!month || !month.sessions) {
    return (
      <Card title="تقدم هذا الشهر" className={className}>
        <EmptyState>لا توجد جلسات مسجلة هذا الشهر بعد.</EmptyState>
      </Card>
    );
  }
  return (
    <Card title="تقدم هذا الشهر" className={className}>
      <div className={s.metaGrid}>
        <div className={s.metaItem}><small>الحفظ الجديد</small><strong>{ayahsText(month.memorization.ayahs)}</strong></div>
        <div className={s.metaItem}><small>المراجعة</small><strong>{ayahsText(month.review.ayahs)}</strong></div>
        <div className={s.metaItem}><small>جلسات مسجلة</small><strong>{month.sessions}</strong></div>
        <div className={s.metaItem}><small>آخر تقييم</small><strong>{progress?.lastRating || '—'}</strong></div>
      </div>
    </Card>
  );
}
