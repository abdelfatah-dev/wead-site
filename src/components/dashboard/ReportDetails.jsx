import { formatDate } from '../../utils/format.js';
import { ATTENDANCE_LABELS } from '../../utils/labels.js';
import { GRADE_LABELS, formatDay, portionSummary } from '../../utils/education.js';
import styles from './ReportDetails.module.css';
import SharedFromTeacher from './SharedFromTeacher.jsx';

// الحقول المسجلة فعلًا في متابعة الحصة فقط — لا تقييمات مشتقة ولا ملاحظات داخلية
// (الحقول النصية القديمة تظهر للسجلات المسجلة قبل الحفظ المنظم)
const FIELDS = [
  ['attendance', 'الحضور', (r) => ATTENDANCE_LABELS[r.attendance] ?? r.attendance],
  ['memorization', 'الحفظ الجديد', (r) => portionSummary(r.memorization) || r.newMemorization],
  ['review', 'المراجعة', (r) => portionSummary(r.review) || r.revision],
  ['overallGrade', 'التقييم العام', (r) => GRADE_LABELS[r.overallGrade]],
  ['recitationRating', 'تقييم التسميع', (r) => (r.memorization?.grade || r.review?.grade ? null : r.recitationRating)],
  ['behaviorRating', 'تقييم السلوك', (r) => (r.overallGrade ? null : r.behaviorRating)],
  ['homework', 'الواجب', (r) => r.homework],
];

export default function ReportDetails({ report }) {
  const rows = FIELDS
    .map(([key, label, format]) => [key, label, format(report)])
    .filter(([, , value]) => value !== undefined && value !== null && value !== '');

  return (
    <div className={styles.wrap}>
      <dl className={styles.meta}>
        <div><dt>التاريخ</dt><dd>{report.day ? formatDay(report.day) : formatDate(report.date)}</dd></div>
        {report.teacher && <div><dt>المعلم</dt><dd>{report.teacher}</dd></div>}
        {report.topic && <div><dt>موضوع الحصة</dt><dd>{report.topic}</dd></div>}
      </dl>
      {rows.length > 0 && (
        <dl className={styles.fields}>
          {rows.map(([key, label, value]) => (
            <div key={key}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      )}
      {report.parentNote && (
        <p className={styles.note}><strong>ملاحظة المعلم: </strong>{report.parentNote}</p>
      )}
      <SharedFromTeacher shared={report.sharedWithParent} className={styles.note} />
    </div>
  );
}
