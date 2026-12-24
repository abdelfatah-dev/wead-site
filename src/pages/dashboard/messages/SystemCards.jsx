import { Sunrise, Users } from 'lucide-react';
import logo from '../../../assets/logo.png';
import StudentPhoto from '../../../components/edu/StudentPhoto.jsx';
import { GRADE_LABELS, formatDay } from '../../../utils/education.js';
import { formatPortion } from '../../../utils/quran.js';
import s from './systemCards.module.css';

// بطاقات يرسلها النظام لغرفة الحلقة. التصميم مؤقت حتى تصل تصميمات المركز.
const PARTS = [['memorization', 'الجديد'], ['review', 'القريبة'], ['farReview', 'البعيدة']];

function Portion({ value }) {
  if (!value?.surah) return <span className={s.empty}>—</span>;
  return (
    <span className={s.portion}>
      {formatPortion(value)}
      {value.grade && <em className={s[`g_${value.grade}`] || ''}>{GRADE_LABELS[value.grade]}</em>}
    </span>
  );
}

export function SessionReportCard({ report }) {
  return (
    <article className={s.card} aria-label={`تقرير حلقة ${report.halaqa}`}>
      <header className={s.head}>
        <img src={logo} alt="" className={s.logo} />
        <div>
          <strong>تقرير حلقة {report.halaqa}</strong>
          <small>{formatDay(report.day)}{report.teacher ? ` · ${report.teacher}` : ''}</small>
        </div>
      </header>
      <p className={s.count}><Users size={15} aria-hidden="true" />حضر {report.attendance.present} من {report.attendance.recorded}</p>
      {report.topic && <p className={s.topic}>{report.topic}</p>}
      <ul className={s.rows}>
        {report.students.map((row) => (
          <li key={row.student} className={s.row}>
            <strong>{row.name}</strong>
            <dl>
              {PARTS.map(([key, label]) => (
                <div key={key}><dt>{label}</dt><dd><Portion value={row[key]} /></dd></div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      {report.fajrHeroes?.length > 0 && (
        <section className={s.fajr}>
          <strong><Sunrise size={16} aria-hidden="true" />أبطال الفجر النهارده</strong>
          <p>{report.fajrHeroes.join('، ')}</p>
        </section>
      )}
    </article>
  );
}

export function FirstAttendeesCard({ data }) {
  return (
    <article className={`${s.card} ${s.first}`} aria-label={`أول الحاضرين في حلقة ${data.halaqa}`}>
      <header className={s.head}>
        <img src={logo} alt="" className={s.logo} />
        <div>
          <strong>🌟 أول الحاضرين</strong>
          <small>حلقة {data.halaqa} · {formatDay(data.day)}</small>
        </div>
      </header>
      <ul className={s.faces}>
        {data.students.map((student) => (
          <li key={student.id}>
            <StudentPhoto id={student.id} version={student.photoVersion} name={student.name} size={64} />
            <span>{student.name.split(' ').slice(0, 2).join(' ')}</span>
          </li>
        ))}
      </ul>
      <p className={s.cheer}>بارك الله فيكم، وصلتوا في الميعاد 👏</p>
    </article>
  );
}

export function SystemCard({ message }) {
  if (message.kind === 'session_report' && message.payload) return <SessionReportCard report={message.payload} />;
  if (message.kind === 'first_attendees' && message.payload) return <FirstAttendeesCard data={message.payload} />;
  return null;
}
