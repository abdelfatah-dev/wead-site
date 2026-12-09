import { BookOpen } from 'lucide-react';
import Card from '../Card.jsx';
import EmptyState from '../EmptyState.jsx';
import { formatDate, formatJuz } from '../../../utils/format.js';
import { ayahsText } from '../../../utils/education.js';
import s from './children.module.css';

export default function MemorizationSummaryCard({ progress, className }) {
  if (!progress) {
    return (
      <Card title="ملخص الحفظ" className={className}>
        <EmptyState icon={BookOpen}>لا توجد بيانات حفظ بعد.</EmptyState>
      </Card>
    );
  }

  const last = progress.lastRecitation;
  const rows = [
    ['إجمالي المحفوظ', formatJuz(progress.memorizedJuz)],
    ['آخر تسميع', last ? `${last.surah} • ${formatDate(last.date)}` : 'غير متاح'],
    ['الحفظ هذا الشهر', ayahsText(progress.memorizedAyahsThisMonth)],
    ['المراجعة هذا الشهر', progress.reviewedAyahsThisMonth ? ayahsText(progress.reviewedAyahsThisMonth) : formatJuz(progress.reviewJuz)],
    ['آخر تقييم', progress.lastRating ?? 'غير متاح'],
  ];

  return (
    <Card title="ملخص الحفظ" className={className}>
      <dl className={s.dl}>
        {rows.map(([label, value]) => (
          <div key={label} className={s.dlRow}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}