import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BarChart3, RefreshCw } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Stats from '../../../components/edu/Stats.jsx';
import {
  getAdminReport, getHalaqaReport, getStudentReport, getUserRole, listHalaqas, listStudents, listUsers,
} from '../../../services/api.js';
import { useLoader } from '../../../hooks/useLoader.js';
import {
  ATTENDANCE_OPTIONS, ATTENDANCE_TONES, addDays, ayahsText, formatDay, percentText, portionSummary, relativeDay, todayDay, GRADE_LABELS,
} from '../../../utils/education.js';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';
import Select from '../../../components/ui/Select.jsx';
import PdfReportButton from '../../../components/report/PdfReportButton.jsx';
import { halaqaPdfModel } from '../../../utils/export/educationReports.js';
import { ReviewQueue, RoomReportQueue, ScoringSettings } from './ReportsExtras.jsx';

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
  if (value >= 1.75) return GRADE_LABELS.good;
  if (value >= 1.25) return GRADE_LABELS.weak;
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
  const role = getUserRole();
  const isAdmin = role === 'admin';
  const [kind, setKindState] = useState(['review', 'scoring'].includes(params.get('kind')) ? params.get('kind')
    : params.get('kind') === 'admin' || (isAdmin && !params.get('halaqa') && !params.get('student'))
      ? 'admin' : params.get('student') ? 'student' : 'halaqa');
  // قائمة المراجعة والإعدادات قابلة للربط المباشر (?kind=review) من الإشعارات
  const setKind = (value) => {
    setKindState(value);
    const next = new URLSearchParams(params);
    if (['review', 'scoring'].includes(value)) next.set('kind', value); else next.delete('kind');
    setParams(next, { replace: true });
  };
  const tabCount = 3 + (isAdmin ? 2 : 0);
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

      <div className={s.tabs} role="tablist" aria-label="نوع التقرير" style={{ gridTemplateColumns: `repeat(${tabCount}, minmax(max-content, 1fr))`, overflowX: 'auto' }}>
        {isAdmin && <button type="button" role="tab" className={s.tab} aria-selected={kind === 'admin'} onClick={() => setKind('admin')}>تقرير المركز</button>}
        <button type="button" role="tab" className={s.tab} aria-selected={kind === 'halaqa'} onClick={() => setKind('halaqa')}>تقرير الحلقة</button>
        <button type="button" role="tab" className={s.tab} aria-selected={kind === 'student'} onClick={() => setKind('student')}>تقرير الطالب</button>
        <button type="button" role="tab" className={s.tab} aria-selected={kind === 'review'} onClick={() => setKind('review')}>المراجعة</button>
        {isAdmin && <button type="button" role="tab" className={s.tab} aria-selected={kind === 'scoring'} onClick={() => setKind('scoring')}>إعدادات الدرجات</button>}
      </div>

      {kind === 'review' ? <><RoomReportQueue /><ReviewQueue role={role} /></> : kind === 'scoring' && isAdmin ? <ScoringSettings /> : kind === 'admin' ? <AdminReport params={params} select={select} period={period} preset={preset} setPreset={setPreset} custom={custom} setCustom={setCustom} halaqas={halaqas.data ?? []} /> : (
      <>
      <Card>
        <div className={s.periodRow}>
          <label>
            الحلقة
            <Select value={halaqaId} onChange={(event) => select({ halaqa: event.target.value, student: '' })}>
              {(halaqas.data ?? []).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </Select>
          </label>
          {kind === 'student' && <StudentSelect halaqaId={halaqaId} value={studentId} onChange={(value) => select({ student: value })} />}
          <label>
            الفترة
            <Select value={preset} onChange={(event) => setPreset(event.target.value)}>
              {PRESETS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </Select>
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
      </>
      )}
    </div>
  );
}

function StudentSelect({ halaqaId, value, onChange }) {
  const { data } = useLoader(() => (halaqaId ? listStudents({ halaqa: halaqaId, active: 'true' }) : Promise.resolve([])), [halaqaId]);
  return (
    <label>
      الطالب
      <Select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">اختر الطالب</option>
        {(data ?? []).map((item) => <option key={item._id} value={item._id}>{item.fullName}</option>)}
      </Select>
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
        <div className={s.reportActions}><PdfReportButton model={() => halaqaPdfModel(data)} className={admin.secondaryButton} /></div>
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

function PeriodFields({ preset, setPreset, custom, setCustom }) {
  return (
    <>
      <label>
        الفترة
        <Select value={preset} onChange={(event) => setPreset(event.target.value)}>
          {PRESETS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Select>
      </label>
      {preset === 'custom' && (
        <>
          <label>من<input type="date" value={custom.from} max={custom.to} onChange={(event) => setCustom({ ...custom, from: event.target.value })} /></label>
          <label>إلى<input type="date" value={custom.to} min={custom.from} max={todayDay()} onChange={(event) => setCustom({ ...custom, to: event.target.value })} /></label>
        </>
      )}
    </>
  );
}

// تقرير المركز (الإدارة): التوزيع، عبء المعلمين، نشاط الحلقات، الحضور، متكررو الغياب، الحفظ والمراجعة
function AdminReport({ params, select, period, preset, setPreset, custom, setCustom, halaqas }) {
  const teachers = useLoader(() => listUsers({ role: 'teacher' }), []);
  const supervisors = useLoader(() => listUsers({ role: 'supervisor' }), []);
  const filters = {
    halaqa: params.get('halaqa') || undefined,
    teacher: params.get('teacher') || undefined,
    supervisor: params.get('supervisor') || undefined,
    status: params.get('status') || 'active',
  };
  const { data, loading, error, reload } = useLoader(() => getAdminReport({ ...period, ...filters }), [period, filters]);
  const periodText = data ? `${formatDay(data.period.from, { weekday: false })} – ${formatDay(data.period.to, { weekday: false })}` : '';

  return (
    <>
      <Card>
        <div className={s.periodRow}>
          <PeriodFields preset={preset} setPreset={setPreset} custom={custom} setCustom={setCustom} />
          <label>الحلقة
            <Select value={filters.halaqa ?? ''} onChange={(event) => select({ halaqa: event.target.value })}>
              <option value="">كل الحلقات النشطة</option>
              {halaqas.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
            </Select>
          </label>
          <label>المعلم
            <Select value={filters.teacher ?? ''} onChange={(event) => select({ teacher: event.target.value })}>
              <option value="">الكل</option>
              {(teachers.data ?? []).map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </Select>
          </label>
          <label>المشرف
            <Select value={filters.supervisor ?? ''} onChange={(event) => select({ supervisor: event.target.value })}>
              <option value="">الكل</option>
              {(supervisors.data ?? []).map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </Select>
          </label>
          <label>حالة الطالب
            <Select value={filters.status} onChange={(event) => select({ status: event.target.value === 'active' ? '' : event.target.value })}>
              <option value="active">نشط</option>
              <option value="inactive">متوقف</option>
              <option value="all">الكل</option>
            </Select>
          </label>
        </div>
      </Card>
      {loading && !data ? <Card><EmptyState>جاري إعداد التقرير...</EmptyState></Card> : error ? <LoadError error={error} reload={reload} /> : (
        <>
          <Card title={`توزيع الطلاب · ${periodText}`}>
            <Stats items={[
              ['الحلقات', data.distribution.halaqas, null],
              ['طلاب موزعون', data.distribution.students, null],
              ['غير موزعين', data.distribution.unassigned ?? '—', data.distribution.unassigned ? 'يحتاجون توزيع' : null],
              ['الجلسات', data.insufficient ? '—' : `${data.sessions.completed} / ${data.sessions.total}`, data.insufficient ? 'لا جلسات في الفترة' : `مكتملة · ناقصة ${data.sessions.missing}`],
            ]} />
            {data.distribution.unassigned > 0 && (
              <Link className={admin.viewLink} to="/dashboard/admin/students?halaqa=none&active=true">توزيع الطلاب غير الموزعين</Link>
            )}
          </Card>
          {data.insufficient ? (
            <Card title="النشاط التعليمي"><EmptyState>لا توجد بيانات كافية لهذه الفترة.</EmptyState></Card>
          ) : (
            <Card title="النشاط التعليمي">
              <Stats items={[
                ['الحضور', percentText(data.attendance.percent), `${data.attendance.recorded} تسجيل`],
                ['غياب بدون عذر', data.attendance.absent, `${data.attendance.excused} بعذر`],
                ['الحفظ الجديد', ayahsText(data.memorization.ayahs), `${data.memorization.sessions} تسميع`],
                ['المراجعة', ayahsText(data.review.ayahs), `${data.review.sessions} تسميع`],
              ]} />
            </Card>
          )}
          <Card title="الحلقات">
            {data.halaqas.length ? (
              <div className={`${admin.tableWrap} ${admin.responsive}`}>
                <table>
                  <thead><tr><th>الحلقة</th><th>المعلم</th><th>المشرف</th><th>الطلاب</th><th>الجلسات</th><th>ناقصة</th><th>الحضور</th><th>الحفظ</th></tr></thead>
                  <tbody>
                    {data.halaqas.map((row) => (
                      <tr key={row._id}>
                        <td data-label="الحلقة"><Link to={`/dashboard/admin/circles/${row._id}`}><strong>{row.name}</strong></Link></td>
                        <td data-label="المعلم">{row.teacher?.name ?? '—'}{row.teacher && !row.teacher.active ? ' (متوقف)' : ''}</td>
                        <td data-label="المشرف">{row.supervisor?.name ?? '—'}</td>
                        <td data-label="الطلاب">{row.students}</td>
                        <td data-label="الجلسات">{row.sessions.total ? `${row.sessions.completed} مكتملة${row.sessions.open ? ` · ${row.sessions.open} جارية` : ''}` : 'لا جلسات'}</td>
                        <td data-label="ناقصة">{row.missingSessions ?? '—'}</td>
                        <td data-label="الحضور">{percentText(row.attendancePercent)}</td>
                        <td data-label="الحفظ">{row.sessions.total ? ayahsText(row.memorizationAyahs) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyState>لا توجد حلقات مطابقة.</EmptyState>}
          </Card>
          <Card title="عبء المعلمين">
            {data.teachers.length ? (
              <ul className={s.history}>
                {data.teachers.map((t) => (
                  <li key={t._id} className={s.historyItem}>
                    <div className={s.historyHead}>
                      <Link to={`/dashboard/admin/teachers/${t._id}`}><strong>{t.name}</strong></Link>
                      {!t.active && <Badge tone="danger">متوقف</Badge>}
                    </div>
                    <p className={s.muted}>{t.halaqas} حلقة · {t.students} طالب · {t.sessions} جلسة في الفترة</p>
                  </li>
                ))}
              </ul>
            ) : <EmptyState>لا يوجد معلمون مطابقون.</EmptyState>}
          </Card>
          <Card title="الطلاب متكررو الغياب">
            <p className={s.muted}>{data.definitions.frequentAbsence}.</p>
            {data.frequentAbsentees.length ? (
              <ul className={s.history}>
                {data.frequentAbsentees.map((row) => (
                  <li key={row.student._id}>
                    <Link className={s.historyItem} to={`/dashboard/admin/students/${row.student._id}`}>
                      <div className={s.historyHead}><strong>{row.student.fullName}</strong><Badge tone="danger">{row.absences} غياب</Badge></div>
                      <p className={s.muted}>{row.halaqa?.name ?? 'بدون حلقة'}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <EmptyState>{data.insufficient ? 'لا توجد بيانات كافية لهذه الفترة.' : 'لا يوجد طلاب متكررو الغياب في الفترة.'}</EmptyState>}
          </Card>
        </>
      )}
    </>
  );
}
