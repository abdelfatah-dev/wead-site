import { Mic, Sunrise, Users } from 'lucide-react';

const HEMMA_RESULTS = { done: ['أنجز ✓', 'done'], partial: ['جزئي', 'partial'], not_done: ['لم ينجز', 'notDone'] };
import { Link } from 'react-router-dom';
import logo from '../../../assets/logo.png';
import fajrBoys from '../../../assets/fajr-boys.webp';
import fajrGirls from '../../../assets/fajr-girls.webp';
import StudentPhoto from '../../../components/edu/StudentPhoto.jsx';
import AutoCard from '../../../components/awards/cards/AutoCard.jsx';
import RoomCardButton from '../../../components/awards/cards/RoomCardButton.jsx';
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
          <strong><Sunrise size={16} aria-hidden="true" />{report.girls ? 'نجمات الفجر النهارده' : 'أبطال الفجر النهارده'}</strong>
          <p>{report.fajrHeroes.join('، ')}</p>
        </section>
      )}
      {report.achievements?.length > 0 && (
        <section className={s.khatm}>
          <strong>🎉 مبارك الختم</strong>
          {report.achievements.map((item) => (
            <div key={`${item.student}-${item.title}`} className={s.khatmItem}>
              <AutoCard mode="khatm" data={report} item={item}>
                <p>{item.name} — {item.title}</p>
              </AutoCard>
              <RoomCardButton mode="khatm" data={report} item={item} label="أشكال تانية" />
            </div>
          ))}
        </section>
      )}
      <RoomCardButton mode="report" data={report} label="صورة التقرير" />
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
      <AutoCard mode="first" data={data}>
        <ul className={s.faces}>
          {data.students.map((student) => (
            <li key={student.id}>
              <StudentPhoto id={student.id} version={student.photoVersion} name={student.name} size={64} />
              <span>{student.name.split(' ').slice(0, 2).join(' ')}</span>
            </li>
          ))}
        </ul>
      </AutoCard>
      <p className={s.cheer}>بارك الله فيكم، وصلتوا في الميعاد 👏</p>
      <RoomCardButton mode="first" data={data} />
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
          <AutoCard mode="fajr" data={data}>
            <p>{data.heroes.join('، ')}</p>
          </AutoCard>
          <RoomCardButton mode="fajr" data={data} label="أشكال تانية" />
        </section>
      )}
    </article>
  );
}

// «فرسان/نجمات الشهر»: تنزل لما شؤون الطلاب تنشر التكريم، وتتحدث مع كل نشر جديد في نفس الشهر
export function MonthKnightsCard({ data }) {
  const girls = Boolean(data.girls);
  return (
    <article className={`${s.card} ${s.first}`} aria-label={`${girls ? 'نجمات' : 'فرسان'} شهر ${data.month} في حلقة ${data.halaqa}`}>
      <header className={s.head}>
        <img src={logo} alt="" className={s.logo} />
        <div>
          <strong>🏆 {girls ? 'نجمات' : 'فرسان'} شهر {data.month}</strong>
          <small>حلقة {data.halaqa}</small>
        </div>
      </header>
      <div className={s.monthCards}>
        {data.students.map((student) => (
          <AutoCard key={student.id} mode="month" data={data} student={student}>
            <div className={s.monthFace}>
              <StudentPhoto id={student.id} version={student.photoVersion} name={student.name} size={72} />
              <span>{student.name.split(' ').slice(0, 2).join(' ')}</span>
            </div>
          </AutoCard>
        ))}
      </div>
      <p className={s.cheer}>{girls ? 'مبارك يا نجمات، أداء متميز طول الشهر 🌟' : 'مبارك يا فرسان، أداء متميز طول الشهر 🌟'}</p>
      <RoomCardButton mode="month" data={data} />
    </article>
  );
}

// «فارس/فرسان الحلقة»: المعلم بيأكده بعد الجلسة، وبينزل مع تقرير الجلسة
export function HalaqaKnightsCard({ data }) {
  const girls = Boolean(data.girls);
  const students = data.students || [];
  return (
    <article className={`${s.card} ${s.first}`} aria-label={`${data.title} في حلقة ${data.halaqa}`}>
      <header className={s.head}>
        <img src={logo} alt="" className={s.logo} />
        <div>
          <strong>🏆 {data.title}</strong>
          <small>حلقة {data.halaqa} · {formatDay(data.day)}</small>
        </div>
      </header>
      <div className={s.monthCards}>
        {girls ? (
          <AutoCard mode="knight" data={data}>
            <p>{students.map((st) => st.name.split(' ').slice(0, 2).join(' ')).join('، ')}</p>
          </AutoCard>
        ) : students.map((student) => (
          <AutoCard key={student.id} mode="knight" data={data} student={student}>
            <div className={s.monthFace}>
              <StudentPhoto id={student.id} version={student.photoVersion} name={student.name} size={72} />
              <span>{student.name.split(' ').slice(0, 2).join(' ')}</span>
            </div>
          </AutoCard>
        ))}
      </div>
      <p className={s.cheer}>ما شاء الله، أداء متميز في حلقة النهارده 🌟</p>
      <RoomCardButton mode="knight" data={data} />
    </article>
  );
}

// «لوحة الشرف»: أول 10 في الحلقة في مبادرة (أسماء مختصرة، من غير صور)
export function InitiativeBoardCard({ data }) {
  const medal = (rank) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}.`);
  return (
    <article className={`${s.card} ${s.first}`} aria-label={`لوحة شرف ${data.initiative} في حلقة ${data.halaqa}`}>
      <header className={s.head}>
        <img src={logo} alt="" className={s.logo} />
        <div>
          <strong>🏅 لوحة شرف {data.initiative}</strong>
          <small>حلقة {data.halaqa} · {data.rangeLabel}</small>
        </div>
      </header>
      <ol className={s.rows}>
        {(data.top || []).map((row) => (
          <li key={row.rank} className={`${s.row} ${s.boardRow}`}>
            <span className={s.boardMedal}>{medal(row.rank)}</span>
            <strong>{row.name}</strong>
            <small>{new Intl.NumberFormat('ar-EG').format(row.points)} نقطة{row.streak > 1 ? ` · ${new Intl.NumberFormat('ar-EG').format(row.streak)} يوم ورا بعض` : ''}</small>
          </li>
        ))}
      </ol>
      <p className={s.cheer}>{data.girls ? 'ما شاء الله يا بنات، كملوا كده 🌟' : 'ما شاء الله يا أبطال، كملوا كده 🌟'}</p>
    </article>
  );
}

// «يوم الهمة»: المطلوب من كل طالب، وبعد اليوم تظهر النتيجة جنب كل اسم
export function HemmaDayCard({ data }) {
  return (
    <article className={`${s.card} ${s.hemma}`} aria-label={`${data.title} ${data.day}`}>
      <header className={s.head}>
        <img src={logo} alt="" className={s.logo} />
        <div>
          <strong>💪 {data.title}</strong>
          <small>{formatDay(data.day)}</small>
        </div>
      </header>
      {data.note && <p className={s.hemmaNote}>{data.note}</p>}
      <ul className={s.hemmaList}>
        {data.items.map((item, index) => {
          const result = HEMMA_RESULTS[item.result];
          return (
            <li key={`${item.name}-${index}`}>
              <strong>{item.name}</strong>
              <span>{item.task}</span>
              {result && <em className={s[result[1]]}>{result[0]}</em>}
            </li>
          );
        })}
      </ul>
      <p className={s.cheer}>{data.girls ? 'همتكن عالية بإذن الله 💪' : 'همتكم عالية بإذن الله 💪'}</p>
    </article>
  );
}

export function SystemCard({ message }) {
  if (message.kind === 'session_report' && message.payload) return <SessionReportCard report={message.payload} />;
  if (message.kind === 'first_attendees' && message.payload) return <FirstAttendeesCard data={message.payload} />;
  if (message.kind === 'fajr_call' && message.payload) return <FajrCallCard data={message.payload} />;
  if (message.kind === 'month_knights' && message.payload) return <MonthKnightsCard data={message.payload} />;
  if (message.kind === 'halaqa_knights' && message.payload) return <HalaqaKnightsCard data={message.payload} />;
  if (message.kind === 'hemma_day' && message.payload) return <HemmaDayCard data={message.payload} />;
  if (message.kind === 'initiative_board' && message.payload) return <InitiativeBoardCard data={message.payload} />;
  return null;
}
