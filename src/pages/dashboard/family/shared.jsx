import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, Trophy, Undo2 } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Avatar from '../../../components/dashboard/Avatar.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { markHomeworkDone } from '../../../services/api.js';
import { ATTENDANCE_LABELS, REQUEST_TYPE_LABELS, requestStatusLabel, REQUEST_STATUS } from '../../../utils/labels.js';
import {
  ATTENDANCE_TONES, GRADE_LABELS, HOMEWORK_STATUS, addDays, bonusText, dueLabel, ayahsText, formatDay, homeworkText, percentText, relativeDay, todayDay,
} from '../../../utils/education.js';
import { INSUFFICIENT, followUpSentences, portionWords } from './helpers.js';
import { formatDate } from '../../../utils/format.js';
import s from './family.module.css';
import Select from '../../../components/ui/Select.jsx';
import SharedFromTeacher from '../../../components/dashboard/SharedFromTeacher.jsx';
import { firstName } from '../../../utils/names.js';

// ===== تبديل الأبناء (أزرار ظاهرة بدل قائمة مخفية) =====
export function KidTabs({ kids, selectedId, onSelect }) {
  if (!kids || kids.length < 2) return null;
  return (
    <div className={s.kids} role="tablist" aria-label="اختيار الابن">
      {kids.map((kid) => {
        const on = String(kid.id) === String(selectedId);
        return (
          <button key={kid.id} type="button" role="tab" aria-selected={on} className={`${s.kid} ${on ? s.kidOn : ''}`} onClick={() => onSelect(kid.id)}>
            <Avatar name={kid.name} size={34} />
            {firstName(kid.name)}
          </button>
        );
      })}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div className={s.tabs} role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button key={tab.key} type="button" role="tab" aria-selected={value === tab.key} className={`${s.tab} ${value === tab.key ? s.tabOn : ''}`} onClick={() => onChange(tab.key)}>
          {tab.label}{tab.count ? <span className={s.pill}>{tab.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

const ALERT_ICONS = { danger: AlertTriangle, warning: AlertTriangle, info: Info };
export function AlertList({ alerts }) {
  if (!alerts?.length) return null;
  return (
    <div className={s.alerts}>
      {alerts.map((alert) => {
        const Icon = ALERT_ICONS[alert.tone] || Info;
        const body = (<><Icon size={18} aria-hidden="true" /><span>{alert.text}</span></>);
        return alert.to
          ? <Link key={alert.key} to={alert.to} className={`${s.alert} ${s[`alert_${alert.tone}`]}`}>{body}</Link>
          : <div key={alert.key} className={`${s.alert} ${s[`alert_${alert.tone}`]}`}>{body}</div>;
      })}
    </div>
  );
}

export function Pager({ page, pages, onChange, disabled }) {
  if (!pages || pages < 2) return null;
  return (
    <div className={s.pager}>
      <button type="button" className={`${s.btn} ${s.btnSmall}`} disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}>السابق</button>
      <span>صفحة {page} من {pages}</span>
      <button type="button" className={`${s.btn} ${s.btnSmall}`} disabled={disabled || page >= pages} onClick={() => onChange(page + 1)}>التالي</button>
    </div>
  );
}

export const RequestStatus = ({ status, staff = false }) => (
  <Badge tone={REQUEST_STATUS[status]?.tone}>{requestStatusLabel(status, staff)}</Badge>
);

export function LastFollowUpCard({ report, child, className, title = 'آخر متابعة تعليمية' }) {
  const lines = followUpSentences(report, child);
  return (
    <Card title={title} className={className}>
      {!report ? <EmptyState>لم تُسجل متابعة بعد. ستظهر هنا بعد أن ينهي المعلم الجلسة.</EmptyState> : (
        <>
          {lines.map((line) => <p key={line} className={s.sentence}>{line}</p>)}
          {report.parentNote && <p className={s.sentence}><strong>رسالة المعلم: </strong>{report.parentNote}</p>}
          <SharedFromTeacher shared={report.sharedWithParent} className={s.sentence} />
          {report.teacher && <p className={s.note}>المعلم: {report.teacher}</p>}
        </>
      )}
    </Card>
  );
}

// ===== الواجبات =====
export function HomeworkItem({ item, asStudent = false, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const status = HOMEWORK_STATUS[item.status];
  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await markHomeworkDone(item.id, !item.selfDoneAt, asStudent);
      onChanged?.(result.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className={s.item}>
      <div className={s.itemMain}>
        <strong>{homeworkText(item)}</strong>
        <small>
          {dueLabel(item.type)}: {relativeDay(item.dueDay)}
          {item.overdue && ' · موعده فات ولم يتابعه المعلم بعد'}
        </small>
        {item.selfDoneAt && item.status === 'pending' && (
          <span className={s.selfDone}><CheckCircle2 size={14} aria-hidden="true" />
            {asStudent
              ? (item.selfDoneBy === 'student' ? 'سجّلت أنك أنهيته' : 'سجّل ولي أمرك أنك أنهيته')
              : (item.selfDoneBy === 'student' ? 'سجّل الطالب أنه أنهاه' : 'سجّلت أنه أنهاه')} — بانتظار مراجعة المعلم
          </span>
        )}
        {error && <span className={s.error} role="alert">{error}</span>}
      </div>
      {item.status === 'pending' ? (
        <button type="button" className={`${item.selfDoneAt ? s.btn : s.btnPrimary} ${s.btnSmall}`} onClick={toggle} disabled={busy}>
          {item.selfDoneAt ? <><Undo2 size={15} aria-hidden="true" />تراجع</> : <><CheckCircle2 size={15} aria-hidden="true" />{asStudent ? 'أنهيت الواجب' : 'أنهى الواجب'}</>}
        </button>
      ) : <Badge tone={status?.tone}>{status?.label}</Badge>}
    </li>
  );
}

export function HomeworkPanel({ load, asStudent = false }) {
  const [page, setPage] = useState(1);
  const { data, error, loading, setData } = useLoader(() => load({ page }), [page]);
  if (error) return <Card title="الواجبات"><EmptyState>{error}</EmptyState></Card>;
  if (!data) return <Card title="الواجبات"><EmptyState>جاري التحميل...</EmptyState></Card>;
  const replace = (updated) => setData({ ...data, current: data.current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)) });
  const { stats } = data;
  const checked = stats.done + stats.partial + stats.not_done;
  return (
    <>
      <Card title="الواجب الحالي">
        {data.current.length ? (
          <ul className={s.list}>{data.current.map((item) => <HomeworkItem key={item.id} item={item} asStudent={asStudent} onChanged={replace} />)}</ul>
        ) : <EmptyState>لا يوجد واجب مطلوب حاليًا.</EmptyState>}
        <p className={s.note}>زر «{asStudent ? 'أنهيت الواجب' : 'أنهى الواجب'}» يبلّغ المعلم فقط، والمعلم هو من يسجل نتيجة الواجب في الجلسة.</p>
      </Card>
      <Card title="الواجبات السابقة">
        {checked > 0 && (
          <div className={`${s.stats} ${s.stats4}`}>
            <div className={s.stat}><small>أنجزها</small><strong className={s.good}>{stats.done}</strong></div>
            <div className={s.stat}><small>أنجز جزءًا</small><strong className={s.warn}>{stats.partial}</strong></div>
            <div className={s.stat}><small>لم ينجزها</small><strong className={s.bad}>{stats.not_done}</strong></div>
            <div className={s.stat}><small>نسبة الالتزام</small><strong>{percentText(Math.round(((stats.done + stats.partial * 0.5) / checked) * 100))}</strong></div>
          </div>
        )}
        {data.history.length ? (
          <ul className={s.list}>
            {data.history.map((item) => (
              <li key={item.id} className={s.item}>
                <div className={s.itemMain}><strong>{homeworkText(item)}</strong><small>{item.awardedPoints > 0 && `أخد ${bonusText(item.awardedPoints)} · `}{dueLabel(item.type)}: {formatDay(item.dueDay)}</small></div>
                <Badge tone={HOMEWORK_STATUS[item.status]?.tone}>{HOMEWORK_STATUS[item.status]?.label}</Badge>
              </li>
            ))}
          </ul>
        ) : <EmptyState>لا توجد واجبات تمت متابعتها بعد.</EmptyState>}
        <Pager page={data.page} pages={data.pages} onChange={setPage} disabled={loading} />
      </Card>
    </>
  );
}

// ===== الحضور =====
const ATT_PERIODS = [
  { key: '30', label: 'آخر 30 يومًا', days: 30 },
  { key: '90', label: 'آخر 3 شهور', days: 90 },
  { key: '365', label: 'آخر سنة', days: 365 },
];
export function AttendancePanel({ load }) {
  const [periodKey, setPeriodKey] = useState('30');
  const period = ATT_PERIODS.find((p) => p.key === periodKey);
  const to = todayDay();
  const { data, error } = useLoader(() => load({ from: addDays(to, -(period.days - 1)), to }), [periodKey]);
  return (
    <Card title="سجل الحضور" action={(
      <Select className={s.select} value={periodKey} onChange={(e) => setPeriodKey(e.target.value)} aria-label="الفترة">
        {ATT_PERIODS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
      </Select>
    )}>
      {error ? <EmptyState>{error}</EmptyState> : !data ? <EmptyState>جاري التحميل...</EmptyState> : data.insufficient ? <EmptyState>{INSUFFICIENT}</EmptyState> : (
        <>
          <p className={s.note}>من {formatDay(data.period.from, { weekday: false })} إلى {formatDay(data.period.to, { weekday: false })} — {data.summary.recorded} جلسة مسجلة.</p>
          <div className={`${s.stats} ${s.stats4}`}>
            <div className={s.stat}><small>حاضر</small><strong className={s.good}>{data.summary.present}</strong></div>
            <div className={s.stat}><small>متأخر</small><strong className={s.warn}>{data.summary.late}</strong></div>
            <div className={s.stat}><small>غائب</small><strong className={s.bad}>{data.summary.absent}</strong></div>
            <div className={s.stat}><small>غائب بعذر</small><strong>{data.summary.excused}</strong></div>
          </div>
          <ul className={s.list}>
            {data.records.map((row) => (
              <li key={row.id} className={s.item}>
                <div className={s.itemMain}><strong>{formatDay(row.day)}</strong>{row.halaqa && <small>{row.halaqa}</small>}</div>
                <Badge tone={ATTENDANCE_TONES[row.attendance]}>{ATTENDANCE_LABELS[row.attendance]}</Badge>
              </li>
            ))}
          </ul>
        </>
      )}
      {data?.pendingSessions > 0 && <p className={s.note}>توجد {data.pendingSessions === 1 ? 'جلسة لم ينهها' : `${data.pendingSessions} جلسات لم ينهها`} المعلم بعد، وستظهر هنا بعد إنهائها.</p>}
      <p className={s.note}>تُعرض الجلسات التي عُقدت فعلًا فقط. الأيام التي لم تُعقد فيها جلسة لا تُحسب غيابًا.</p>
    </Card>
  );
}

// ===== الحفظ والمراجعة =====
export function ProgressPanel({ data, self = false }) {
  if (!data) return null;
  if (data.insufficient) return <Card title="الحفظ والمراجعة"><EmptyState>لم تُسجل جلسات مكتملة بعد.</EmptyState></Card>;
  return (
    <div className={s.grid}>
      <Card title={self ? 'أين وصلت؟' : 'أين وصل؟'} className={s.span6}>
        {data.lastPosition
          ? <p className={s.sentence}>آخر حفظ مسجل: <strong>{portionWords(data.lastPosition.portion) || data.lastPosition.text}</strong> — {formatDay(data.lastPosition.day)}.</p>
          : <p className={s.note}>لم يُسجل حفظ جديد بعد.</p>}
        {data.memorizedJuz ? <p className={s.sentence}>إجمالي المحفوظ كما سجله المعلم: <strong>{data.memorizedJuz} {data.memorizedJuz <= 10 ? 'أجزاء' : 'جزءًا'}</strong>.</p> : null}
        <div className={`${s.stats} ${s.stats4}`}>
          <div className={s.stat}><small>{self ? 'جلسات حضرتها' : 'جلسات حضرها'} (30 يومًا)</small><strong>{data.last30.attended}</strong></div>
          <div className={s.stat}><small>حفظ جديد</small><strong>{ayahsText(data.last30.memorizedAyahs)}</strong></div>
          <div className={s.stat}><small>مراجعة</small><strong>{ayahsText(data.last30.reviewedAyahs)}</strong></div>
          <div className={s.stat}><small>تسميع بتقدير ممتاز</small><strong>{data.last30.excellent}</strong></div>
        </div>
      </Card>
      <Card title="الإنجازات" className={s.span6}>
        {data.achievements.length ? (
          <ul className={s.list}>
            {data.achievements.map((item) => (
              <li key={item.text} className={s.item}><Trophy size={18} color="var(--color-warning)" aria-hidden="true" />
                <div className={s.itemMain}><strong>{self ? item.text.replace('أتم', 'أتممت') : item.text}</strong><small>{formatDay(item.day, { year: true })}</small></div>
              </li>
            ))}
          </ul>
        ) : <EmptyState icon={Trophy}>{self ? 'أكمل حفظ سورة كاملة لتظهر هنا أول إنجازاتك.' : 'ستظهر هنا السور التي يكتمل حفظها.'}</EmptyState>}
      </Card>
      <Card title={self ? 'السور التي بدأت حفظها' : 'السور التي بدأ حفظها'} className={s.span8}>
        <ul className={s.list}>
          {data.surahs.map((item) => (
            <li key={item.surah} className={s.item}>
              <div className={s.itemMain}>
                <strong>سورة {item.name} {item.complete && <Badge tone="success">اكتملت</Badge>}</strong>
                <small>سُجل حفظ {ayahsText(item.recordedAyahs)} من {item.totalAyahs} · آخر تسميع {formatDay(item.lastDay)}</small>
                <div className={s.bar} aria-hidden="true"><span style={{ width: `${Math.round((item.recordedAyahs / item.totalAyahs) * 100)}%` }} /></div>
              </div>
            </li>
          ))}
          {!data.surahs.length && <EmptyState>لم يُسجل حفظ جديد بعد.</EmptyState>}
        </ul>
      </Card>
      <Card title="آخر المراجعات" className={s.span4}>
        {data.recentReviews.length ? (
          <ul className={s.list}>
            {data.recentReviews.map((item) => (
              <li key={`${item.day}-${item.text}`} className={s.item}>
                <div className={s.itemMain}><strong>{item.text}</strong><small>{formatDay(item.day)}{item.grade ? ` · ${item.grade}` : ''}</small></div>
              </li>
            ))}
          </ul>
        ) : <EmptyState>لا توجد مراجعات مسجلة بعد.</EmptyState>}
      </Card>
    </div>
  );
}

// ===== التقرير =====
const REPORT_PERIODS = [
  { key: 'week', label: 'هذا الأسبوع' },
  { key: 'month', label: 'هذا الشهر' },
  { key: 'last_month', label: 'الشهر الماضي' },
];
export function ReportPanel({ load, showNotes = true }) {
  const [period, setPeriod] = useState('month');
  const { data, error } = useLoader(() => load({ period }), [period]);
  return (
    <>
      <Tabs tabs={REPORT_PERIODS} value={period} onChange={setPeriod} label="فترة التقرير" />
      {error ? <Card><EmptyState>{error}</EmptyState></Card> : !data ? <Card><EmptyState>جاري التحميل...</EmptyState></Card> : data.insufficient ? (
        <Card title="التقرير"><EmptyState>{INSUFFICIENT}</EmptyState></Card>
      ) : (
        <div className={s.grid}>
          <Card title="الملخص" className={s.span12}>
            <p className={s.note}>من {formatDay(data.period.from, { weekday: false })} إلى {formatDay(data.period.to, { weekday: false })} — مبني على {data.sessions} جلسة مكتملة.</p>
            <div className={`${s.stats} ${s.stats4}`}>
              <div className={s.stat}><small>الحضور</small><strong>{data.attendance.present + data.attendance.late} من {data.attendance.recorded}</strong></div>
              <div className={s.stat}><small>الغياب</small><strong className={data.attendance.absent ? s.bad : ''}>{data.attendance.absent}</strong></div>
              <div className={s.stat}><small>الحفظ الجديد</small><strong>{ayahsText(data.memorization.ayahs)}</strong></div>
              <div className={s.stat}><small>المراجعة</small><strong>{ayahsText(data.review.ayahs)}</strong></div>
            </div>
          </Card>
          <Card title="الحفظ الجديد" className={s.span6}>
            {data.memorization.items.length ? (
              <ul className={s.list}>{data.memorization.items.map((row, i) => (
                <li key={i} className={s.item}><div className={s.itemMain}><strong>{row.text}</strong><small>{formatDay(row.day)}{row.grade ? ` · ${row.grade}` : ''}</small></div></li>
              ))}</ul>
            ) : <EmptyState>لم يُسجل حفظ جديد في هذه الفترة.</EmptyState>}
          </Card>
          <Card title="المراجعة" className={s.span6}>
            {data.review.items.length ? (
              <ul className={s.list}>{data.review.items.map((row, i) => (
                <li key={i} className={s.item}><div className={s.itemMain}><strong>{row.text}</strong><small>{formatDay(row.day)}{row.grade ? ` · ${row.grade}` : ''}</small></div></li>
              ))}</ul>
            ) : <EmptyState>لم تُسجل مراجعة في هذه الفترة.</EmptyState>}
          </Card>
          <Card title="التقييمات" className={s.span6}>
            {data.grades ? (
              <div className={`${s.stats} ${s.stats4}`}>
                {Object.entries(data.grades).map(([key, count]) => <div key={key} className={s.stat}><small>{GRADE_LABELS[key]}</small><strong>{count}</strong></div>)}
              </div>
            ) : <EmptyState>لا توجد تقييمات مسجلة في هذه الفترة.</EmptyState>}
          </Card>
          <Card title="الواجبات" className={s.span6}>
            {data.homework ? (
              <div className={`${s.stats} ${s.stats4}`}>
                <div className={s.stat}><small>المطلوبة</small><strong>{data.homework.assigned}</strong></div>
                <div className={s.stat}><small>أنجزها</small><strong className={s.good}>{data.homework.done}</strong></div>
                <div className={s.stat}><small>أنجز جزءًا</small><strong className={s.warn}>{data.homework.partial}</strong></div>
                <div className={s.stat}><small>لم ينجزها</small><strong className={s.bad}>{data.homework.not_done}</strong></div>
              </div>
            ) : <EmptyState>لا توجد واجبات في هذه الفترة.</EmptyState>}
          </Card>
          {showNotes && (
            <Card title="رسائل المعلم" className={s.span12}>
              {data.notes.length ? (
                <ul className={s.list}>{data.notes.map((row, i) => (
                  <li key={i} className={s.item}><div className={s.itemMain}><strong>{row.note}</strong><small>{formatDay(row.day)}</small></div></li>
                ))}</ul>
              ) : <EmptyState>لا توجد رسائل من المعلم في هذه الفترة.</EmptyState>}
            </Card>
          )}
        </div>
      )}
    </>
  );
}

// ===== قائمة الطلبات (ولي الأمر) =====
export function RequestRow({ request }) {
  return (
    <li>
      <Link to={`/dashboard/requests/${request.id}`} className={s.itemLink}>
        <div className={s.item}>
          <div className={s.itemMain}>
            <strong>#{request.number} · {request.subject}</strong>
            <small>
              {REQUEST_TYPE_LABELS[request.type]}{request.student ? ` · ${request.student.name}` : ''} · أُرسل {formatDate(request.createdAt)}
              {request.lastReply ? ` · آخر رد ${formatDate(request.lastReply.at)}` : ''}
            </small>
          </div>
          <RequestStatus status={request.status} />
        </div>
      </Link>
    </li>
  );
}
