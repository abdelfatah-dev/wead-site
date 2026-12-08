import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck, Play, RefreshCw } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getStoredUser, getTeacherOverview, getUserRole, openSession } from '../../../services/api.js';
import { useLoader } from '../../../hooks/useLoader.js';
import { formatDay, relativeDay, scheduleText } from '../../../utils/education.js';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';

const STATE = {
  completed: { label: 'مكتملة', tone: 'success' },
  open: { label: 'جارية', tone: 'warning' },
};

// الصفحة الرئيسية للمعلم والمشرف: ماذا يحتاج إنجازه الآن؟
export default function TeacherHome() {
  const navigate = useNavigate();
  const isTeacher = getUserRole() === 'teacher';
  const user = getStoredUser();
  const { data, loading, error, reload } = useLoader(() => getTeacherOverview(), []);
  const [opening, setOpening] = useState(null);
  const [actionError, setActionError] = useState('');
  const [showAllMissing, setShowAllMissing] = useState(false);

  const start = async (halaqaId, date) => {
    try {
      setOpening(`${halaqaId}-${date || 'today'}`);
      setActionError('');
      const result = await openSession(halaqaId, date);
      navigate(`/dashboard/sessions/${result.data._id}`);
    } catch (err) {
      setActionError(err.message);
      setOpening(null);
    }
  };

  if (loading && !data) return <Card><EmptyState>جاري تحميل جلسات اليوم...</EmptyState></Card>;
  if (error) {
    return (
      <Card>
        <div className={admin.loadError} role="alert">
          <span>{error}</span>
          <button type="button" className={admin.secondaryButton} onClick={reload}><RefreshCw size={16} />إعادة المحاولة</button>
        </div>
      </Card>
    );
  }

  const { totals, todayHalaqas, needsAction } = data;
  const actionsCount = needsAction.missingSessions.length + needsAction.unfinishedSessions.length + needsAction.overdueHomework.length
    + (needsAction.incompleteAttendance?.length ?? 0) + (needsAction.frequentAbsences?.length ? 1 : 0);

  return (
    <div className={s.page}>
      <header className={s.hello}>
        <h2>أهلًا، {user?.name}</h2>
        <p>{formatDay(data.today)}</p>
        <div className={s.summaryLine}>
          <span>{isTeacher ? 'حلقاتك' : 'الحلقات التي تشرف عليها'}: <strong>{totals.halaqas}</strong></span>
          <span>الطلاب: <strong>{totals.students}</strong></span>
          {totals.todayPlanned > 0 && <span>جلسات اليوم: <strong>{totals.todayCompleted} من {totals.todayPlanned} مكتملة</strong></span>}
        </div>
      </header>

      {actionError && <p className={admin.formError} role="alert">{actionError}</p>}

      <Card title="جلسات اليوم">
        {todayHalaqas.length ? (
          <div className={s.todayList}>
            {todayHalaqas.map((row) => {
              const state = row.today ? STATE[row.today.status] : null;
              return (
                <article key={row._id} className={s.todayItem}>
                  <div className={s.todayHead}>
                    <div>
                      <strong>{row.name}</strong>
                      <small>
                        {row.startTime ? `${row.startTime} · ` : ''}{row.studentsCount} طالب
                        {!isTeacher && row.teacher ? ` · ${row.teacher.name}` : ''}
                      </small>
                    </div>
                    {state ? <Badge tone={state.tone}>{state.label}</Badge> : <Badge tone="neutral">لم تبدأ</Badge>}
                  </div>
                  <div className={s.todayActions}>
                    <span className={s.progressText}>
                      {row.today ? `سُجّل حضور ${row.today.recorded} من ${row.studentsCount}` : 'لم يُسجّل حضور بعد'}
                    </span>
                    {row.today ? (
                      <Link
                        className={`${row.today.status === 'completed' ? admin.secondaryButton : admin.primaryButton} ${s.bigButton}`}
                        to={`/dashboard/sessions/${row.today.sessionId}`}
                      >
                        {row.today.status === 'completed' || !isTeacher ? 'عرض الجلسة' : 'أكمل الجلسة'}
                      </Link>
                    ) : isTeacher ? (
                      <button type="button" className={`${admin.primaryButton} ${s.bigButton}`} onClick={() => start(row._id)} disabled={opening !== null}>
                        <Play size={16} aria-hidden="true" />{opening === `${row._id}-today` ? 'جاري الفتح...' : 'ابدأ الجلسة'}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={CalendarCheck}>
            لا توجد حلقات مجدولة اليوم. يمكنك فتح أي حلقة من <Link to="/dashboard/halaqas">{isTeacher ? 'حلقاتي' : 'الحلقات'}</Link>.
          </EmptyState>
        )}
      </Card>

      {actionsCount > 0 && (
        <Card title={`يحتاج إجراء (${actionsCount})`}>
          <div>
            {needsAction.unfinishedSessions.map((item) => (
              <div key={item.sessionId} className={s.actionItem}>
                <span>جلسة لم تُنهَ بعد<small>{item.halaqa.name} · {relativeDay(item.day)}</small></span>
                <Link className={admin.secondaryButton} to={`/dashboard/sessions/${item.sessionId}`}>{isTeacher ? 'أكمل' : 'عرض'}</Link>
              </div>
            ))}
            {needsAction.missingSessions.slice(0, showAllMissing ? undefined : 3).map((item) => (
              <div key={`${item.halaqa._id}-${item.day}`} className={s.actionItem}>
                <span>
                  لم تُسجّل جلسة
                  <small>{item.halaqa.name} · {relativeDay(item.day)}{!isTeacher && item.teacher ? ` · ${item.teacher}` : ''}</small>
                </span>
                {isTeacher && (
                  <button type="button" className={admin.secondaryButton} onClick={() => start(item.halaqa._id, item.day)} disabled={opening !== null}>
                    {opening === `${item.halaqa._id}-${item.day}` ? 'جاري الفتح...' : 'سجّلها الآن'}
                  </button>
                )}
              </div>
            ))}
            {needsAction.missingSessions.length > 3 && !showAllMissing && (
              <button type="button" className={s.toggleLink} onClick={() => setShowAllMissing(true)}>
                عرض {needsAction.missingSessions.length - 3} أيام أخرى بدون جلسة
              </button>
            )}
            {(needsAction.incompleteAttendance ?? []).map((item) => (
              <div key={`att-${item.sessionId}`} className={s.actionItem}>
                <span>حضور ناقص في جلسة<small>{item.halaqa.name} · {relativeDay(item.day)} · سُجّل {item.recorded} من {item.expected}</small></span>
                <Link className={admin.secondaryButton} to={`/dashboard/sessions/${item.sessionId}`}>{isTeacher ? 'أكمل' : 'عرض'}</Link>
              </div>
            ))}
            {needsAction.overdueHomework.map((item) => (
              <div key={item.halaqa._id} className={s.actionItem}>
                <span>واجبات فات موعدها ولم تُتابع<small>{item.halaqa.name} · {item.count} واجب</small></span>
                <Link className={admin.secondaryButton} to={`/dashboard/halaqas/${item.halaqa._id}`}>عرض الحلقة</Link>
              </div>
            ))}
          </div>
        </Card>
      )}

      {actionsCount === 0 && todayHalaqas.length > 0 && <p className={s.muted}>لا توجد مهام متأخرة.</p>}

      {needsAction.frequentAbsences?.length > 0 && (
        <Card title="طلاب يتكرر غيابهم">
          <p className={s.muted}>{data.definitions?.frequentAbsence}.</p>
          <ul className={s.history}>
            {needsAction.frequentAbsences.slice(0, 8).map((row) => (
              <li key={row.student._id}>
                <Link className={s.historyItem} to={`/dashboard/students/${row.student._id}`}>
                  <div className={s.historyHead}><strong>{row.student.fullName}</strong><Badge tone="danger">{row.absences} غياب</Badge></div>
                  <p className={s.muted}>{row.halaqa?.name ?? ''}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!isTeacher && data.teachers?.length > 0 && (
        <Card title="المعلمون في نطاق إشرافك">
          <ul className={s.history}>
            {data.teachers.map((t) => (
              <li key={t._id} className={s.historyItem}>
                <div className={s.historyHead}><strong>{t.name}</strong><span className={s.muted}>{t.students} طالب</span></div>
                <p className={s.muted}>{t.halaqas.join('، ')} · {t.lastSessionDay ? `آخر جلسة ${relativeDay(t.lastSessionDay)}` : 'لا جلسات خلال آخر 7 أيام'}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!isTeacher && needsAction.recentInternalNotes?.length > 0 && (
        <Card title="ملاحظات داخلية حديثة للمراجعة">
          <ul className={s.history}>
            {needsAction.recentInternalNotes.map((note) => (
              <li key={`${note.sessionId}-${note.at}`}>
                <Link className={s.historyItem} to={`/dashboard/sessions/${note.sessionId}`}>
                  <div className={s.historyHead}><strong>{note.student ?? '—'}</strong><span className={s.muted}>{note.day ? relativeDay(note.day) : ''}</span></div>
                  <p className={s.internalNote}>{note.note}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data.halaqas.length > todayHalaqas.length && (
        <Card title={isTeacher ? 'حلقاتي' : 'الحلقات'} action={<Link className={admin.viewLink} to="/dashboard/halaqas">عرض الكل</Link>}>
          <ul className={s.cards} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {data.halaqas.filter((row) => !todayHalaqas.some((t) => t._id === row._id)).slice(0, 4).map((row) => (
              <li key={row._id}>
                <Link className={s.halaqaCard} to={`/dashboard/halaqas/${row._id}`}>
                  <strong>{row.name}</strong>
                  <small>{scheduleText({ effectiveDays: row.days, startTime: row.startTime, schedule: row.schedule })}</small>
                  <small>{row.studentsCount} طالب</small>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
