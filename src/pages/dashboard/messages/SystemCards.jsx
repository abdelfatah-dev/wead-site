import { Mic, Sunrise, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import logo from '../../../assets/logo.png';
import fajrBoys from '../../../assets/fajr-boys.webp';
import fajrGirls from '../../../assets/fajr-girls.webp';
import StudentPhoto from '../../../components/edu/StudentPhoto.jsx';
import { GRADE_LABELS, formatDay } from '../../../utils/education.js';
import { formatPortion } from '../../../utils/quran.js';
import s from './systemCards.module.css';

// بطاقات يرسلها النظام لغرفة الحلقة. التصميم مؤقت حتى تصل تصميمات المركز.
const PARTS = [['memorization', 'الجديد'], ['review', 'القريبة'], ['farReview', 'البعيدة']];
// المطلوب للحلقة القادمة (زي شيت «المطلوب حفظه»)
const NEXT_PARTS = [['memorization', 'الجديد'], ['review', 'الصغرى'], ['farReview', 'الكبرى'], ['other', 'واجب']];

function NextItem({ value }) {
  const text = [value.portion?.surah ? formatPortion(value.portion) : null, value.description].filter(Boolean).join(' — ');
  return <span className={s.portion}>{text}</span>;
}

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
            {row.next && NEXT_PARTS.some(([key]) => row.next[key]) && (
              <div className={s.next}>
                <span className={s.nextTitle}>المطلوب للحلقة القادمة</span>
                <dl>
                  {NEXT_PARTS.filter(([key]) => row.next[key]).map(([key, label]) => (
                    <div key={key}><dt>{label}</dt><dd><NextItem value={row.next[key]} /></dd></div>
                  ))}
                </dl>
              </div>
            )}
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

// «نداء الفجر»: ينزل تلقائيًا بعد الأذان، ويتحدث بأسماء من سجّلوا (التسجيل نفسه في صفحة المبادرة)
export function FajrCallCard({ data }) {
  const girls = Boolean(data.girls);
  return (
    <article className={`${s.card} ${s.fajrCall}`} aria-label={girls ? 'نداء نجمات الفجر' : 'نداء أبطال الفجر'}>
      <img src={girls ? fajrGirls : fajrBoys} alt={girls ? 'من صلّت الفجر في وقته اليوم يا جميلات' : 'من صلى الفجر اليوم يا أبطال؟'} className={s.poster} />
      <strong className={s.callTitle}>{girls ? 'أين أنتنَّ يا نجمات الفجر؟ 🌙' : 'أين هم أبطال الفجر؟ 🌙'}</strong>
      <small className={s.callHint}>{girls ? 'سجّلي بصوتك «صليت الفجر في …» واختاري مكان الصلاة' : 'سجّل بصوتك «صليت الفجر في …» واختار مكان الصلاة'} · {formatDay(data.day)}</small>
      <Link to={`/dashboard/initiatives/${data.initiative}`} className={s.callButton}>
        <Mic size={16} aria-hidden="true" />{girls ? 'سجّلي صلاة الفجر' : 'سجّل صلاة الفجر'}
      </Link>
      {data.heroes?.length > 0 && (
        <section className={s.fajr}>
          <strong><Sunrise size={16} aria-hidden="true" />بارك الله في{girls ? 'كن' : 'كم'} ({data.heroes.length})</strong>
          <p>{data.heroes.join('، ')}</p>
        </section>
      )}
    </article>
  );
}

export function SystemCard({ message }) {
  if (message.kind === 'session_report' && message.payload) return <SessionReportCard report={message.payload} />;
  if (message.kind === 'first_attendees' && message.payload) return <FirstAttendeesCard data={message.payload} />;
  if (message.kind === 'fajr_call' && message.payload) return <FajrCallCard data={message.payload} />;
  return null;
}
