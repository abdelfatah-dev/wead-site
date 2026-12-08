import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BarChart3, RefreshCw } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Stats from '../../../components/edu/Stats.jsx';
import { getHalaqaReport, getStudentReport, listHalaqas, listStudents } from '../../../services/api.js';
import { useLoader } from '../../../hooks/useLoader.js';
import {
  ATTENDANCE_OPTIONS, ATTENDANCE_TONES, addDays, ayahsText, formatDay, percentText, portionSummary, relativeDay, todayDay, GRADE_LABELS,
} from '../../../utils/education.js';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';

const ATT_LABEL = Object.fromEntries(ATTENDANCE_OPTIONS);
const PRESETS = [['week', 'آخر 7 أيام'], ['month', 'هذا الشهر'], ['30', 'آخر 30 يومًا'], ['custom', 'فترة مخصصة']];

function periodFor(preset, custom) {
  const today = todayDay();
  if (preset === 'week') return { from: addDays(today, -6), to: today };
  if (preset === 'month') return { from: `${today.slice(0, 8)}01`, to: today };
  if (preset === 'custom') return custom;
  return { from: addDays(today, -29), to: today };
}
const gradeText = (value) => {
  if (value === null || value === undefined) return '—';
  if (value >= 3.5) return GRADE_LABELS.excellent;
  if (value >= 2.5) return GRADE_LABELS.very_good;
  if (value >= 1.5) return GRADE_LABELS.good;
  return 'يحتاج متابعة';
};

function SummaryStats({ summary, homework }) {
  return (
    <Stats items={[
      ['الحضور', percentText(summary.attendance.percent), `${summary.attendance.recorded} تسجيل`],
      ['الحفظ الجديد', ayahsText(summary.memorization.ayahs), `${summary.memorization.sessions} تسميع`],
      ['المراجعة', ayahsText(summary.review.ayahs), `${summary.review.sessions} تسميع`],
      ['الالتزام بالواجبات', percentText(homework.completionPercent), homework.checked ? `${homework.checked} واجب تمت متابعته` : 'لم تُتابع واجبات'],
    ]} />
  );
}

// التقارير التعليمية: تقرير الحلقة (والجلسات) وتقرير الطالب لفترة زمنية
export default function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const [kind, setKind] = useState(params.get('student') ? 'student' : 'halaqa');
  const [preset, setPreset] = useState('30');
  const [custom, setCustom] = useState({ from: addDays(todayDay(), -29), to: todayDay() });
  const halaqas = useLoader(() => listHalaqas(), []);
  // الافتراضي: الحلقة صاحبة آخر جلسة مسجلة
  const latest = [...(halaqas.data ?? [])].sort((a, b) => String(b.lastReportDate ?? '').localeCompare(String(a.lastReportDate ?? '')))[0];
  const halaqaId = params.get('halaqa') || latest?._id || '';
  const studentId = params.get('student') || '';
  const period = useMemo(() => periodFor(preset, custom), [preset, custom]);

  const select = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setParams(next, { replace: true });
  };

  return (
    <div className={s.page}>
      <header className={admin.heading}>
        <div className={admin.titleGroup}>
          <span className={admin.icon}><BarChart3 size={22} /></span>
          <div><h2>التقارير</h2><p>مبنية على الجلسات المسجلة فعلًا فقط.</p></div>
        </div>
      </header>

      <div className={s.tabs} role="tablist" aria-label="نوع التقرير">
        <button type="button" role="tab" className={s.tab} aria-selected={kind === 'halaqa'} onClick={() => setKind('halaqa')}>تقرير الحلقة</button>
        <button type="button" role="tab" className={s.tab} aria-selected={kind === 'student'} onClick={() => setKind('student')}>تقرير الطالب</button>
      </div>

      <Card>
        <div className={s.periodRow}>
          <label>
            الحلقة
            <select value={halaqaId} onChange={(event) => select({ halaqa: event.target.value, student: '' })}>
              {(halaqas.data ?? []).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
          </label>
          {kind === 'student' && <StudentSelect halaqaId={halaqaId} value={studentId} onChange={(value) => select({ student: value })} />}
          <label>
            الفترة
            <select value={preset} onChange={(event) => setPreset(event.target.value)}>
              {PRESETS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          {preset === 'custom' && (
            <>
              <label>من<input type="date" value={custom.from} max={custom.to} onChange={(event) => setCustom({ ...custom, from: event.target.value })} /></label>
              <label>إلى<input type="date" value={custom.to} min={custom.from} max={todayDay()} onChange={(event) => setCustom({ ...custom, to: event.target.value })} /></label>
            </>
          )}
        </div>
      </Card>

      {halaqas.loading && !halaqas.data ? <Card><EmptyState>جاري التحميل...</EmptyState></Card>
        : !halaqaId ? <Card><EmptyState>لا توجد حلقات لعرض تقاريرها.</EmptyState></Card>
          : kind === 'halaqa' ? <HalaqaReport halaqaId={halaqaId} period={period} />
            : studentId ? <StudentReport studentId={studentId} period={period} />
              : <Card><EmptyState>اختر الطالب.</EmptyState></Card>}
    </div>
  );
}

function StudentSelect({ halaqaId, value, onChange }) {
  const { data } = useLoader(() => (halaqaId ? listStudents({ halaqa: halaqaId, active: 'true' }) : Promise.resolve([])), [halaqaId]);
  return (
    <label>
      الطالب
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">اختر الطالب</option>
        {(data ?? []).map((item) => <option key={item._id} value={item._id}>{item.fullName}</option>)}
      </select>
    </label>
  );
}

function LoadError({ error, reload }) {
  return (
    <Card>
      <div className={admin.loadError} role="alert"><span>{error}</span>
        <button type="button" className={admin.secondaryButton} onClick={reload}><RefreshCw size={16} />إعادة المحاولة</button>
      </div>
    </Card>
  );
}

function HalaqaReport({ halaqaId, period }) {
  const { data, loading, error, reload } = useLoader(() => getHalaqaReport(halaqaId, period), [halaqaId, period]);
  if (loading && !data) return <Card><EmptyState>جاري إعداد التقرير...</EmptyState></Card>;
  if (error) return <LoadError error={error} reload={reload} />;
  const periodText = `${formatDay(data.period.from, { weekday: false })} – ${formatDay(data.period.to, { weekday: false })}`;

  if (data.insufficient) {
    return <Card title={data.halaqa.name}><EmptyState>لا توجد جلسات مسجلة لهذه الحلقة في الفترة ({periodText}).</EmptyState></Card>;
  }
  return (
    <>
      <Card title={`${data.halaqa.name} · ${periodText}`}>
        <p className={s.muted}>
          بناءً على {data.sessionsCount.total} جلسة ({data.sessionsCount.completed} مكتملة{data.sessionsCount.open ? `، ${data.sessionsCount.open} جارية` : ''}).
        </p>
        <SummaryStats summary={data.summary} homework={data.homework} />
        {data.missingSessions?.length > 0 && (
          <p className={s.banner}>أيام مجدولة بدون جلسة مسجلة ({data.missingSessions.length}): {data.missingSessions.slice(0, 6).map((day) => formatDay(day, { weekday: true })).join('، ')}{data.missingSessions.length > 6 ? '…' : ''}</p>
        )}
      </Card>

      <Card title="الطلاب">
        <div className={admin.tableWrap}>
          <table>
            <thead><tr><th>الطالب</th><th>الحضور</th><th>الحفظ</th><th>المراجعة</th><th>التسميع</th><th>الواجبات</th></tr></thead>
            <tbody>
              {data.students.map((row) => (
                <tr key={row.student._id}>
                  <td>
                    <Link to={`/dashboard/students/${row.student._id}`}><strong>{row.student.fullName}</strong></Link>
                    <small>{row.student.current ? (row.lastSessionDay ? `آخر جلسة ${relativeDay(row.lastSessionDay)}` : 'لا جلسات في الفترة') : 'انتقل من الحلقة'}</small>
                  </td>
                  <td>{percentText(row.summary.attendance.percent)}<small>{row.summary.attendance.recorded} تسجيل</small></td>
                  <td>{ayahsText(row.summary.memorization.ayahs)}</td>
                  <td>{ayahsText(row.summary.review.ayahs)}</td>
                  <td>{gradeText(row.summary.averageGrade)}</td>
                  <td>{row.homework.checked ? percentText(row.homework.completionPercent) : '—'}<small>{row.homework.assigned} واجب</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="الجلسات">
        <ul className={s.history}>
          {data.sessions.map((item) => (
            <li key={item._id}>
              <Link className={s.historyItem} to={`/dashboard/sessions/${item._id}`}>
                <div className={s.historyHead}>
                  <strong>{formatDay(item.day)}</strong>
                  <Badge tone={item.status === 'completed' ? 'success' : 'warning'}>{item.status === 'completed' ? 'مكتملة' : 'جارية'}</Badge>
                </div>
                <p className={s.muted}>حاضر {item.counts.present} · متأخر {item.counts.late} · غائب {item.counts.absent} · بعذر {item.counts.excused}{item.generalTopic ? ` · ${item.generalTopic}` : ''}</p>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

function StudentReport({ studentId, period }) {
  const { data, loading, error, reload } = useLoader(() => getStudentReport(studentId, period), [studentId, period]);
  if (loading && !data) return <Card><EmptyState>جاري إعداد التقرير...</EmptyState></Card>;
  if (error) return <LoadError error={error} reload={reload} />;
  const periodText = `${formatDay(data.period.from, { weekday: false })} – ${formatDay(data.period.to, { weekday: false })}`;
  if (data.insufficient) {
    return <Card title={data.student.fullName}><EmptyState>لا توجد جلسات مسجلة لهذا الطالب في الفترة ({periodText}).</EmptyState></Card>;
  }
  return (
    <>
      <Card title={`${data.student.fullName} · ${periodText}`}>
        <p className={s.muted}>بناءً على {data.basedOnSessions} جلسة. <Link to={`/dashboard/students/${data.student._id}`}>فتح الملف التعليمي</Link></p>
        <SummaryStats summary={data.summary} homework={data.homework} />
      </Card>
      <Card title="الجلسات">
        <div className={admin.tableWrap}>
          <table>
            <thead><tr><th>اليوم</th><th>الحضور</th><th>الحفظ الجديد</th><th>المراجعة</th><th>التقييم العام</th></tr></thead>
            <tbody>
              {data.sessions.map((item) => (
                <tr key={item._id}>
                  <td>{formatDay(item.session.day)}<small>{item.session.halaqa?.name}</small></td>
                  <td><Badge tone={ATTENDANCE_TONES[item.attendance]}>{ATT_LABEL[item.attendance]}</Badge></td>
                  <td>{portionSummary(item.memorization) || item.legacy?.newMemorization || '—'}</td>
                  <td>{portionSummary(item.review) || item.legacy?.revision || '—'}</td>
                  <td>{item.overallGrade ? GRADE_LABELS[item.overallGrade] : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
