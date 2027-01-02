import { ClipboardList } from 'lucide-react';
import Card from '../Card.jsx';
import Badge from '../Badge.jsx';
import EmptyState from '../EmptyState.jsx';
import { HOMEWORK_STATUS, dueLabel, homeworkText, relativeDay } from '../../../utils/education.js';
import s from './home.module.css';

// الواجب الحالي للابن وآخر الواجبات المتابَعة (من الجلسات المكتملة فقط)
export default function HomeworkCard({ homework, className }) {
  const pending = homework?.pending ?? [];
  const recent = homework?.recent ?? [];
  return (
    <Card title="الواجب" className={className}>
      {pending.length === 0 && recent.length === 0 ? (
        <EmptyState icon={ClipboardList}>لا توجد واجبات حاليًا.</EmptyState>
      ) : (
        <ul className={s.list}>
          {pending.map((item) => (
            <li key={item.id} className={s.itemBody}>
              <div className={s.itemRow}>
                <h3 className={s.itemTitle}>{homeworkText(item)}</h3>
              </div>
              <p className={s.itemMeta}>{dueLabel(item.type)}: {relativeDay(item.dueDay)}</p>
            </li>
          ))}
          {recent.slice(0, 3).map((item) => (
            <li key={item.id} className={s.itemBody}>
              <div className={s.itemRow}>
                <h3 className={s.itemTitle} style={{ fontWeight: 500 }}>{homeworkText(item)}</h3>
                <Badge tone={HOMEWORK_STATUS[item.status]?.tone}>{HOMEWORK_STATUS[item.status]?.label}</Badge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
