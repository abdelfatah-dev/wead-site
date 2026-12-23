import { useEffect, useState } from 'react';
import { Award, Flame, Headphones, Info, Medal, Sunrise } from 'lucide-react';
import { getAchievements } from '../../services/platformApi.js';
import a from './achievements.module.css';

const ICONS = { streak: Flame, initiative: Sunrise, listening: Headphones, awards: Award };
const NEXT_LABEL = { streak: 'أيام متتالية', initiativeDays: 'يوم مشاركة', listening: 'واجب استماع', awards: 'تكريم' };
const num = (n) => Number(n || 0).toLocaleString('ar-EG');

// إنجازات الطالب: محطات محسوبة على الخادم من بيانات معتمدة فقط، تظهر للطالب وأسرته والطاقم المختص — لا ترتيب علني.
export default function Achievements({ studentId, compact }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!studentId) return undefined;
    let alive = true;
    getAchievements(studentId).then((d) => alive && setData(d)).catch(() => alive && setData(false));
    return () => { alive = false; };
  }, [studentId]);
  if (!data) return null;
  const { stats, achievements, next } = data;
  return (
    <section className={a.box} aria-labelledby={`ach-${studentId}`}>
      <h2 id={`ach-${studentId}`} className={a.title}><Medal size={18} aria-hidden="true" />الإنجازات</h2>
      <div className={a.stats}>
        <span><Flame size={16} aria-hidden="true" />أطول سلسلة <strong>{num(stats.longestStreak)}</strong> يوم</span>
        <span><Sunrise size={16} aria-hidden="true" />أيام المبادرات <strong>{num(stats.approvedDays)}</strong></span>
        <span><Headphones size={16} aria-hidden="true" />استماع مكتمل <strong>{num(stats.listeningCompleted)}</strong></span>
        <span><Award size={16} aria-hidden="true" />تكريمات <strong>{num(stats.awards)}</strong></span>
      </div>
      {achievements.length ? (
        <ul className={a.list}>
          {achievements.map((x) => { const Icon = ICONS[x.group] || Medal; return <li key={x.key}><Icon size={16} aria-hidden="true" />{x.title}</li>; })}
        </ul>
      ) : <p className={a.muted}>لا توجد إنجازات بعد — أول محطة قريبة.</p>}
      {!compact && (
        <p className={a.muted}>
          المحطة التالية: {Object.entries(next).filter(([, v]) => v).map(([k, v]) => `${num(v)} ${NEXT_LABEL[k]}`).join(' · ') || 'أُنجزت كل المحطات'}
        </p>
      )}
      {!compact && data.note && <p className={a.note}><Info size={14} aria-hidden="true" />{data.note}</p>}
    </section>
  );
}
