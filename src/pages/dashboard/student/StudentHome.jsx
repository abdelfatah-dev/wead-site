import { Link } from 'react-router-dom';
import { BookOpen, CalendarClock, ChevronLeft, Trophy } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import LoadState from '../../../components/dashboard/LoadState.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { getStudentHome } from '../../../services/api.js';
import { ayahsText, formatDay, relativeDay } from '../../../utils/education.js';
import { HomeworkItem } from '../family/shared.jsx';
import { portionWords } from '../family/helpers.js';
import s from '../family/family.module.css';
import MyAwardsCard from '../../../components/awards/MyAwardsCard.jsx';
import { firstName } from '../../../utils/names.js';

// الصفحة الرئيسية للطالب: الواجب القادم وآخر إنجاز أولًا، بلغة مشجعة وبدون أدوات إدارية
export default function StudentHome() {
  const { data, error, reload, setData } = useLoader(getStudentHome, []);
  if (error || !data) return <LoadState title="الرئيسية" loading={!error} error={error} onRetry={reload} />;
  const { student, lastFollowUp, homework, progress } = data;
  const first = firstName(student.name);
  const replace = (updated) => setData({ ...data, homework: { ...homework, current: homework.current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)) } });

  return (
    <div className={s.page}>
      <section className={s.hero}>
        <div className={s.heroText}>
          <h2>أهلًا يا {first} 👋</h2>
          <p>{student.halaqa ? `${student.halaqa} · المعلم: ${student.teacher || '—'}` : 'لم تُحدد حلقتك بعد'}</p>
          {student.nextSessionDay && <p><CalendarClock size={14} aria-hidden="true" /> الجلسة القادمة: {relativeDay(student.nextSessionDay)}{student.startTime ? ` الساعة ${student.startTime}` : ''}</p>}
        </div>
      </section>

      <div className={s.grid}>
        <Card title="واجبك القادم" className={s.span8} action={<Link className={s.linkBtn} to="/dashboard/homework">كل الواجبات</Link>}>
          {homework.current.length ? (
            <ul className={s.list}>{homework.current.slice(0, 3).map((item) => <HomeworkItem key={item.id} item={item} asStudent onChanged={replace} />)}</ul>
          ) : <EmptyState icon={BookOpen}>لا يوجد واجب مطلوب الآن. أحسنت!</EmptyState>}
        </Card>

        <Card title="آخر إنجاز" className={s.span4}>
          {lastFollowUp?.memorization?.surah ? (
            <p className={s.sentence}>سمّعت {portionWords(lastFollowUp.memorization)} يوم {formatDay(lastFollowUp.day)}. بارك الله فيك!</p>
          ) : lastFollowUp?.review?.surah ? (
            <p className={s.sentence}>راجعت {portionWords(lastFollowUp.review)} يوم {formatDay(lastFollowUp.day)}. استمر!</p>
          ) : <EmptyState>سيظهر هنا آخر ما سمّعته بعد أن ينهي المعلم الجلسة.</EmptyState>}
        </Card>

        <Card title="تقدمك في آخر 30 يومًا" className={s.span8}>
          {progress.last30.sessions ? (
            <div className={`${s.stats} ${s.stats4}`}>
              <div className={s.stat}><small>جلسات حضرتها</small><strong>{progress.last30.attended}</strong></div>
              <div className={s.stat}><small>حفظ جديد</small><strong>{ayahsText(progress.last30.memorizedAyahs)}</strong></div>
              <div className={s.stat}><small>مراجعة</small><strong>{ayahsText(progress.last30.reviewedAyahs)}</strong></div>
              <div className={s.stat}><small>تسميع ممتاز</small><strong>{progress.last30.excellent}</strong></div>
            </div>
          ) : <EmptyState>لم تُسجل جلسات في آخر 30 يومًا.</EmptyState>}
          {progress.lastPosition && <p className={s.note}>وصلت في الحفظ إلى: {progress.lastPosition.text}</p>}
          <Link to="/dashboard/progress" className={s.back}>حفظي وتقدمي <ChevronLeft size={16} aria-hidden="true" /></Link>
        </Card>

        <Card title="إنجازاتي" className={s.span4}>
          {progress.achievements.length ? (
            <ul className={s.list}>{progress.achievements.map((item) => (
              <li key={item.text} className={s.item}><Trophy size={18} color="var(--color-warning)" aria-hidden="true" /><div className={s.itemMain}><strong>{item.text.replace('أتم', 'أتممت')}</strong></div></li>
            ))}</ul>
          ) : <EmptyState icon={Trophy}>أكمل حفظ سورة كاملة لتظهر هنا أول إنجازاتك.</EmptyState>}
        </Card>
        <MyAwardsCard className={s.span12} />
      </div>
    </div>
  );
}
