import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Pencil, RefreshCw } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Stats from '../../../components/edu/Stats.jsx';
import ChoiceGroup from '../../../components/edu/ChoiceGroup.jsx';
import {
  checkHomework, getStudentEducation, getStudentFollowUps, updateStudentProgress,
} from '../../../services/api.js';
import { useLoader } from '../../../hooks/useLoader.js';
import { formatJuz } from '../../../utils/format.js';
import {
  ATTENDANCE_OPTIONS, ATTENDANCE_TONES, GRADE_LABELS, HOMEWORK_STATUS, ayahsText, formatDay, homeworkText, percentText, portionSummary, relativeDay,
} from '../../../utils/education.js';
import edu from '../../../components/edu/edu.module.css';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';
import ReportExportPanel from '../../../components/report/ReportExportPanel.jsx';
import StudentCardPanel from './StudentCardPanel.jsx';
import MemorizationMap from '../../../components/edu/MemorizationMap.jsx';
import StudentPlan from '../../../components/edu/StudentPlan.jsx';
import StudentExtras from './StudentExtras.jsx';

const ATT_LABEL = Object.fromEntries(ATTENDANCE_OPTIONS);
const CHECK_OPTIONS = [['done', 'أنجزه'], ['partial', 'جزئيًا'], ['not_done', 'لم ينجزه']];
const CHECK_TONES = { done: 'success', partial: 'warning', not_done: 'danger' };
const AVERAGE_LABEL = (value) => {
  if (value === null || value === undefined) return '—';
  if (value >= 3.5) return 'ممتاز';
  if (value >= 2.5) return 'جيد جدًا';
  if (value >= 1.5) return 'جيد';
  return 'يحتاج متابعة';
};

// سطر واحد من سجل المتابعة (للطاقم التعليمي: يشمل الملاحظة الداخلية مميزة بوضوح)
export function HistoryItem({ item, showInternal }) {
  const legacy = item.legacy || {};
  const memorization = item.memorization?.surah ? portionSummary(item.memorization) : legacy.newMemorization || item.newMemorization;
  const review = item.review?.surah ? portionSummary(item.review) : legacy.revision || item.revision;
  // سجل الطاقم: item.session.halaqa — سجل ولي الأمر: item.halaqa (اسم)
  const halaqaName = item.session?.halaqa?.name ?? (typeof item.halaqa === 'string' ? item.halaqa : null);
  return (
    <li className={s.historyItem}>
      <div className={s.historyHead}>
        <strong>{formatDay(item.session?.day ?? item.day)}{halaqaName ? ` · ${halaqaName}` : ''}</strong>
        <Badge tone={ATTENDANCE_TONES[item.attendance]}>{ATT_LABEL[item.attendance]}</Badge>
      </div>
      {memorization && <p><span className={s.label}>الحفظ الجديد: </span>{memorization}</p>}
      {review && <p><span className={s.label}>المراجعة: </span>{review}</p>}
      {item.overallGrade && <p><span className={s.label}>التقييم العام: </span>{GRADE_LABELS[item.overallGrade]}</p>}
      {item.parentNote && <p><span className={s.label}>ملاحظة لولي الأمر: </span>{item.parentNote}</p>}
      {showInternal && item.teacherNotes && <p className={s.internalNote}>ملاحظة داخلية: {item.teacherNotes}</p>}
      {item.session?.status === 'open' && <small className={s.muted}>الجلسة لم تُنهَ بعد — لا تظهر لولي الأمر</small>}
    </li>
  );
}

// الملف التعليمي للطالب
export default function StudentProfilePage() {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, reload, setData } = useLoader(() => getStudentEducation(studentId), [studentId]);
  const [pages, setPages] = useState(1);
  const history = useLoader(() => getStudentFollowUps(studentId, { page: 1, limit: 10 * pages }), [studentId, pages]);
  const [editing, setEditing] = useState(false);
  const [hwError, setHwError] = useState('');

  if (loading && !data) return <Card><EmptyState>جاري تحميل ملف الطالب...</EmptyState></Card>;
  if (error || !data) {
    return (
      <Card>
        <div className={admin.loadError} role="alert"><span>{error || 'الطالب غير موجود.'}</span>
          <button type="button" className={admin.secondaryButton} onClick={reload}><RefreshCw size={16} />إعادة المحاولة</button>
        </div>
      </Card>
    );
  }

  const { student, report, pendingHomework, recentHomework } = data;
  const sum = report.summary;

  const check = async (item, status) => {
    try {
      setHwError('');
      const updated = await checkHomework(item._id, { status: status || 'pending' });
      const moveOut = updated.status !== 'pending';
      setData({
        ...data,
        pendingHomework: moveOut ? data.pendingHomework.filter((h) => h._id !== item._id) : data.pendingHomework,
        recentHomework: moveOut ? [updated, ...data.recentHomework] : data.recentHomework,
      });
    } catch (err) {
      setHwError(err.message);
    }
  };

  return (
    <div className={s.page}>
      <button type="button" className={admin.backButton} onClick={() => navigate(-1)}><ArrowRight size={17} />رجوع</button>

      <Card>
        <div className={s.todayHead}>
          <div>
            <strong style={{ fontSize: 19 }}>{student.fullName}</strong>
            <small>
              {student.halaqa ? <Link to={`/dashboard/halaqas/${student.halaqa._id}`}>{student.halaqa.name}</Link> : 'بدون حلقة'}
              {student.teacher ? ` · ${student.teacher.name}` : ''}
            </small>
          </div>
          {!student.active && <Badge tone="neutral">متوقف</Badge>}
        </div>
        {editing ? (
          <ProgressForm student={student} onCancel={() => setEditing(false)}
            onSaved={(updated) => { setData({ ...data, student: { ...student, level: updated.level ?? null, memorizedJuz: updated.memorizedJuz ?? null } }); setEditing(false); }} />
        ) : (
          <>
            <dl className={admin.details}>
              <div><dt>المستوى</dt><dd>{student.level || 'غير محدد'}</dd></div>
              <div><dt>إجمالي المحفوظ</dt><dd>{formatJuz(student.memorizedJuz)}</dd></div>
            </dl>
            {data.canEditProgress && (
              <div className={admin.rowActions}>
                <button type="button" className={admin.secondaryButton} onClick={() => setEditing(true)}><Pencil size={16} />تعديل المستوى والمحفوظ</button>
              </div>
            )}
          </>
        )}
      </Card>

      <StudentCardPanel studentId={studentId} />

      <MemorizationMap studentId={studentId} />
      <StudentPlan studentId={studentId} editable />

      <StudentExtras studentId={studentId} />

      <Card title="آخر 30 يومًا">
        {report.insufficient ? (
          <EmptyState>لا توجد جلسات مسجلة لهذا الطالب في آخر 30 يومًا.</EmptyState>
        ) : (
          <>
            <Stats items={[
              ['الحضور', percentText(sum.attendance.percent), `من ${sum.attendance.recorded} جلسة`],
              ['الحفظ الجديد', ayahsText(sum.memorization.ayahs), `${sum.memorization.sessions} تسميع`],
              ['المراجعة', ayahsText(sum.review.ayahs), `${sum.review.sessions} تسميع`],
              ['مستوى التسميع', AVERAGE_LABEL(sum.averageGrade), sum.gradedRecitations ? `${sum.gradedRecitations} تقييم` : 'لا توجد تقييمات'],
            ]} />
            <p className={s.muted}>
              الواجبات: {report.homework.checked ? `الالتزام ${percentText(report.homework.completionPercent)} من ${report.homework.checked} واجب تمت متابعته` : 'لم تُتابع واجبات في هذه الفترة'}
            </p>
          </>
        )}
      </Card>

      <Card title={`الواجبات الحالية (${pendingHomework.length})`}>
        {hwError && <p className={admin.formError} role="alert">{hwError}</p>}
        {pendingHomework.length ? (
          <ul className={edu.list}>
            {pendingHomework.map((item) => (
              <li key={item._id} className={s.hwCheck}>
                <p>{homeworkText(item)} <small>· موعده {relativeDay(item.dueDay)}{item.selfDoneAt ? ` · أبلغ ${item.selfDoneBy === 'student' ? 'الطالب' : 'ولي الأمر'} بإنجازه` : ''}</small></p>
                {data.canEditHomework && (
                  <ChoiceGroup label="متابعة الواجب" options={CHECK_OPTIONS} tones={CHECK_TONES} value={null} compact onChange={(status) => check(item, status)} />
                )}
              </li>
            ))}
          </ul>
        ) : <EmptyState>لا توجد واجبات معلقة.</EmptyState>}
        {recentHomework.length > 0 && (
          <details>
            <summary className={s.toggleLink}>آخر الواجبات المتابَعة</summary>
            <ul className={edu.list} style={{ marginTop: 8 }}>
              {recentHomework.map((item) => (
                <li key={item._id} className={edu.item}>
                  <span className={edu.itemMain}><strong>{homeworkText(item)}</strong><small>موعده {formatDay(item.dueDay, { weekday: false })}</small></span>
                  <Badge tone={HOMEWORK_STATUS[item.status].tone}>{HOMEWORK_STATUS[item.status].label}</Badge>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>

      <Card title="سجل المتابعة">
        {history.loading && !history.data ? <EmptyState>جاري التحميل...</EmptyState> : history.error ? (
          <p className={admin.formError} role="alert">{history.error}</p>
        ) : history.data?.data?.length ? (
          <>
            <ul className={s.history}>
              {history.data.data.map((item) => <HistoryItem key={item._id} item={item} showInternal />)}
            </ul>
            {history.data.total > history.data.data.length && (
              <button type="button" className={admin.secondaryButton} onClick={() => setPages(pages + 1)} disabled={history.loading}>
                {history.loading ? 'جاري التحميل...' : 'عرض المزيد'}
              </button>
            )}
          </>
        ) : <EmptyState>لا توجد متابعات مسجلة بعد.</EmptyState>}
      </Card>
      <ReportExportPanel studentId={studentId} />
    </div>
  );
}

function ProgressForm({ student, onSaved, onCancel }) {
  const [level, setLevel] = useState(student.level || '');
  const [juz, setJuz] = useState(student.memorizedJuz ?? 0);
  const [state, setState] = useState({ saving: false, error: '' });
  const submit = async (event) => {
    event.preventDefault();
    try {
      setState({ saving: true, error: '' });
      onSaved(await updateStudentProgress(student._id, { level: level.trim() || null, memorizedJuz: Number(juz) || 0 }));
    } catch (err) {
      setState({ saving: false, error: err.message });
    }
  };
  return (
    <form className={admin.form} onSubmit={submit}>
      <label className={admin.field}><span>المستوى</span><input value={level} maxLength={50} onChange={(event) => setLevel(event.target.value)} placeholder="مثال: متوسط" /></label>
      <label className={admin.field}><span>إجمالي المحفوظ (بالأجزاء)</span><input type="number" min={0} max={30} step={0.5} inputMode="decimal" value={juz} onChange={(event) => setJuz(event.target.value)} /></label>
      {state.error && <p className={admin.formError} role="alert">{state.error}</p>}
      <div className={admin.formActions}>
        <button type="button" className={admin.secondaryButton} onClick={onCancel}>إلغاء</button>
        <button type="submit" className={admin.primaryButton} disabled={state.saving}>{state.saving ? 'جاري الحفظ...' : 'حفظ'}</button>
      </div>
    </form>
  );
}
