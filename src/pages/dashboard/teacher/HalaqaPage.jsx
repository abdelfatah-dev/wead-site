import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, BarChart3, CalendarPlus, Play, RefreshCw } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getHalaqa, getHalaqaReport, getUserRole, listSessions, openSession } from '../../../services/api.js';
import { useLoader } from '../../../hooks/useLoader.js';
import { addDays, deliveryLabel, isOnline, relativeDay, scheduleText, todayDay } from '../../../utils/education.js';
import edu from '../../../components/edu/edu.module.css';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';
import PdfReportButton from '../../../components/report/PdfReportButton.jsx';
import { halaqaPdfModel } from '../../../utils/export/educationReports.js';
import HemmaCard from './HemmaCard.jsx';
import OnlineHalaqa from '../live/OnlineHalaqa.jsx';

// صفحة الحلقة: الطلاب، المواعيد، آخر الجلسات، والإجراء الرئيسي "جلسة اليوم"
export default function HalaqaPage() {
  const { halaqaId } = useParams();
  const navigate = useNavigate();
  const role = getUserRole();
  const isTeacher = role === 'teacher';
  const halaqa = useLoader(() => getHalaqa(halaqaId), [halaqaId]);
  const sessions = useLoader(() => listSessions({ halaqa: halaqaId, limit: 10 }), [halaqaId]);
  const [pastDay, setPastDay] = useState(addDays(todayDay(), -1));
  const [state, setState] = useState({ opening: false, error: '' });

  const open = async (date) => {
    try {
      setState({ opening: true, error: '' });
      const result = await openSession(halaqaId, date);
      navigate(`/dashboard/sessions/${result.data._id}`);
    } catch (err) {
      setState({ opening: false, error: err.message });
    }
  };

  if (halaqa.loading && !halaqa.data) return <Card><EmptyState>جاري التحميل...</EmptyState></Card>;
  if (halaqa.error || !halaqa.data) {
    return (
      <Card>
        <div className={admin.loadError} role="alert"><span>{halaqa.error || 'الحلقة غير موجودة.'}</span>
          <button type="button" className={admin.secondaryButton} onClick={halaqa.reload}><RefreshCw size={16} />إعادة المحاولة</button>
        </div>
      </Card>
    );
  }

  const h = halaqa.data;
  const today = todayDay();
  const list = sessions.data?.data ?? [];
  const todaySession = list.find((item) => item.day === today);
  const students = (h.students ?? []).filter((item) => item.active);

  return (
    <div className={s.page}>
      <Link className={admin.backButton} to="/dashboard/halaqas"><ArrowRight size={17} />{isTeacher ? 'حلقاتي' : 'الحلقات'}</Link>
      <Card>
        <div className={s.todayHead}>
          <div>
            <strong style={{ fontSize: 19 }}>{h.name}</strong>
            <small>{scheduleText(h)}{h.location ? ` · ${h.location}` : ''}</small>
            <small>المعلم: {h.teacher?.name ?? '—'}{h.supervisor ? ` · المشرف: ${h.supervisor.name}` : ''}</small>
            {h.program && <small>مجموعة في برنامج: {h.program.name}</small>}
            {h.meetingLink && <small><a href={h.meetingLink} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-teal)', fontWeight: 600 }}>فتح رابط الاجتماع</a> — فتح الرابط لا يسجّل الحضور</small>}
          </div>
          {isOnline(h) && <Badge tone="info">{deliveryLabel(h)}</Badge>}
          {!h.active && <Badge tone="neutral">متوقفة</Badge>}
        </div>
        {state.error && <p className={admin.formError} role="alert">{state.error}</p>}
        <div className={edu.row}>
          {todaySession ? (
            <Link className={`${admin.primaryButton} ${s.bigButton}`} to={`/dashboard/sessions/${todaySession._id}`}>
              {todaySession.status === 'completed' || !isTeacher ? 'عرض جلسة اليوم' : 'أكمل جلسة اليوم'}
            </Link>
          ) : isTeacher && h.active ? (
            <button type="button" className={`${admin.primaryButton} ${s.bigButton}`} onClick={() => open()} disabled={state.opening}>
              <Play size={16} aria-hidden="true" />{state.opening ? 'جاري الفتح...' : 'ابدأ جلسة اليوم'}
            </button>
          ) : null}
          <Link className={admin.secondaryButton} to={`/dashboard/reports?halaqa=${h._id}`}><BarChart3 size={16} aria-hidden="true" />تقرير الحلقة</Link>
          <PdfReportButton
            className={admin.secondaryButton}
            label="PDF آخر 30 يومًا"
            model={async () => halaqaPdfModel(await getHalaqaReport(h._id, { from: addDays(today, -29), to: today }))}
          />
        </div>
        <OnlineHalaqa halaqa={h} />
        {isTeacher && h.active && (
          <details>
            <summary className={s.toggleLink}><CalendarPlus size={15} aria-hidden="true" />تسجيل جلسة يوم سابق</summary>
            <div className={edu.row} style={{ marginTop: 8 }}>
              <input className={edu.input} style={{ width: 'auto' }} type="date" value={pastDay} min={addDays(today, -7)} max={addDays(today, -1)}
                onChange={(event) => setPastDay(event.target.value)} aria-label="تاريخ الجلسة" />
              <button type="button" className={admin.secondaryButton} onClick={() => open(pastDay)} disabled={state.opening || !pastDay}>فتح الجلسة</button>
            </div>
            <p className={s.muted}>يمكن تسجيل جلسات آخر 7 أيام. الأقدم من ذلك عن طريق الإدارة.</p>
          </details>
        )}
      </Card>

      {!h.program && <HemmaCard halaqaId={h._id} />}

      <Card title={`الطلاب (${students.length})`}>
        {students.length ? (
          <ul className={edu.list}>
            {students.map((student) => (
              <li key={student._id}>
                <Link className={edu.item} to={`/dashboard/students/${student._id}`}>
                  <span className={edu.itemMain}><strong>{student.fullName}</strong><small>{student.level || 'المستوى غير محدد'}</small></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <EmptyState>لا يوجد طلاب في هذه الحلقة بعد.</EmptyState>}
      </Card>

      <Card title="آخر الجلسات">
        {sessions.loading && !sessions.data ? <EmptyState>جاري التحميل...</EmptyState> : list.length ? (
          <ul className={edu.list}>
            {list.map((item) => (
              <li key={item._id}>
                <Link className={edu.item} to={`/dashboard/sessions/${item._id}`}>
                  <span className={edu.itemMain}>
                    <strong>{relativeDay(item.day)}</strong>
                    <small>حاضر {item.counts.present + item.counts.late} · غائب {item.counts.absent + item.counts.excused}{item.generalTopic ? ` · ${item.generalTopic}` : ''}</small>
                  </span>
                  {item.roomReport === 'pending' ? <Badge tone="warning">مستني المراجعة</Badge>
                    : <Badge tone={item.status === 'completed' ? 'success' : 'warning'}>{item.status === 'completed' ? 'مكتملة' : 'جارية'}</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        ) : <EmptyState>لم تُسجّل جلسات بعد.</EmptyState>}
      </Card>
    </div>
  );
}

