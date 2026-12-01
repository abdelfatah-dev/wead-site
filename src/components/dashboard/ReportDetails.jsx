import { formatDate } from '../../utils/format.js';
import { ATTENDANCE_LABELS } from '../../utils/labels.js';
import styles from './ReportDetails.module.css';

// الحقول المسجلة فعلًا في متابعة الحصة فقط — لا تقييمات مشتقة ولا ملاحظات داخلية
const FIELDS = [
  ['attendance', 'الحضور', (value) => ATTENDANCE_LABELS[value] ?? value],
  ['newMemorization', 'الحفظ الجديد'],
  ['revision', 'المراجعة'],
  ['recitationRating', 'تقييم التسميع'],
  ['behaviorRating', 'تقييم السلوك'],
  ['homework', 'الواجب'],
];

export default function ReportDetails({ report }) {
  const rows = FIELDS
    .filter(([key]) => report[key] !== undefined && report[key] !== null && report[key] !== '')
    .map(([key, label, format]) => [label, format ? format(report[key]) : report[key]]);

  return (
    <div className={styles.wrap}>
      <dl className={styles.meta}>
        <div><dt>التاريخ</dt><dd>{formatDate(report.date)}</dd></div>
        {report.teacher && <div><dt>المعلم</dt><dd>{report.teacher}</dd></div>}
        {report.topic && <div><dt>موضوع الحصة</dt><dd>{report.topic}</dd></div>}
      </dl>
      {rows.length > 0 && (
        <dl className={styles.fields}>
          {rows.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      )}
    </div>
  );
}
