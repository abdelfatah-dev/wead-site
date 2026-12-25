import { useState } from 'react';
import { BookOpen, ChevronDown } from 'lucide-react';
import Card from '../dashboard/Card.jsx';
import { getMemorizationMap } from '../../services/api.js';
import { useLoader } from '../../hooks/useLoader.js';
import { formatDay } from '../../utils/education.js';
import m from './memorizationMap.module.css';
import Loader from '../ui/Loader.jsx';

const pct = (done, total) => (total ? Math.round((done / total) * 100) : 0);
const num = (n) => Number(n || 0).toLocaleString('ar-EG');
const level = (p) => (p >= 100 ? 'full' : p >= 50 ? 'half' : p > 0 ? 'some' : 'none');
const JUZ_LABEL = { 30: 'عمّ', 29: 'تبارك', 28: 'قد سمع' };

// خريطة الحفظ: 30 جزء ملوّنين حسب نسبة الحفظ، وتحت كل جزء سوره بنسبتها وآخر مراجعة.
// مبنية من مقاطع الحفظ المسجلة في المنصة (المقاطع اللي تقييمها «يحتاج إعادة» مش محسوبة).
export default function MemorizationMap({ studentId }) {
  const { data, error, loading } = useLoader(() => getMemorizationMap(studentId), [studentId]);
  const [open, setOpen] = useState(null);
  if (loading && !data) return <Card title="خريطة الحفظ"><Loader /></Card>;
  if (error || !data) return null;
  const total = pct(data.memorizedAyahs, data.totalAyahs);
  const surahsOf = (juz) => data.surahs.filter((s) => s.juz <= juz && (s.juzEnd || s.juz) >= juz);
  return (
    <Card title="خريطة الحفظ">
      <div className={m.summary}>
        <div className={m.ring} style={{ '--p': `${total}%` }} aria-label={`نسبة الحفظ ${total}%`}><strong>{num(total)}٪</strong><small>من المصحف</small></div>
        <ul className={m.stats}>
          <li><BookOpen size={16} aria-hidden="true" /><strong>{num(data.memorizedAyahs)}</strong> آية محفوظة</li>
          <li><strong>{num(data.completeJuzs)}</strong> جزء كامل</li>
          <li><strong>{num(data.completeSurahs)}</strong> سورة كاملة</li>
          {data.student.memorizedJuz > 0 && <li className={m.note}>المسجّل في ملف الطالب: {num(data.student.memorizedJuz)} جزء</li>}
        </ul>
      </div>
      <div className={m.legend} aria-hidden="true"><span className={m.full}>كامل</span><span className={m.half}>أكتر من النص</span><span className={m.some}>بدأ فيه</span><span className={m.none}>لسه</span></div>
      <ol className={m.grid} aria-label="الأجزاء">
        {[...data.juzs].reverse().map((j) => {
          const p = pct(j.memorized, j.total);
          return (
            <li key={j.juz}>
              <button type="button" className={`${m.juz} ${m[level(p)]} ${open === j.juz ? m.on : ''}`} aria-expanded={open === j.juz} onClick={() => setOpen(open === j.juz ? null : j.juz)}>
                <span className={m.jn}>{JUZ_LABEL[j.juz] || num(j.juz)}</span>
                <span className={m.jp}>{num(p)}٪</span>
              </button>
            </li>
          );
        })}
      </ol>
      {open && (
        <div className={m.detail}>
          <h3><ChevronDown size={16} aria-hidden="true" />الجزء {num(open)}</h3>
          <ul className={m.surahs}>
            {surahsOf(open).map((s) => {
              const p = pct(s.memorized, s.total);
              return (
                <li key={s.surah}>
                  <span className={m.sname}>{s.name}</span>
                  <span className={m.bar}><span className={m[level(p)]} style={{ width: `${Math.max(p, p ? 4 : 0)}%` }} /></span>
                  <span className={m.sp}>{num(s.memorized)}/{num(s.total)}</span>
                  <small className={m.when}>{s.lastReview ? `آخر مراجعة ${formatDay(s.lastReview)}` : s.lastMemorized ? `اتحفظت ${formatDay(s.lastMemorized)}` : ''}</small>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <p className={m.muted}>الخريطة من مقاطع الحفظ المسجلة في المنصة بس. الحفظ القديم قبل المنصة مش ظاهر هنا.</p>
    </Card>
  );
}
