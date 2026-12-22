import { CalendarDays, Headphones, Play, RotateCcw } from 'lucide-react';
import Badge from '../../../components/dashboard/Badge.jsx';
import { Btn } from '../../../components/ui/Controls.jsx';
import { surahName } from '../../../utils/quran.js';
import { LISTEN_STATE, ar, day } from './eduUtils.js';
import s from './EducationV2Page.module.css';
import f from './forms.module.css';

// بطاقة واجب استماع مشتركة (الموظفون، الطالب، ولي الأمر)
export function ListeningCard({ item, showStudent, actions, onPlay, playing, preview }) {
  const [label, tone] = LISTEN_STATE[item.state] || LISTEN_STATE.not_started;
  const done = item.completedRepeats || 0;
  const pct = Math.min(100, (done / (item.repeats || 1)) * 100);
  const resumable = !['completed', 'cancelled'].includes(item.state);
  return (
    <li className={`${s.row} ${f.listenRow}`}>
      <span className={s.rowIcon}><Headphones size={20} aria-hidden="true" /></span>
      <div className={s.rowMain}>
        <div className={s.rowTitle}>
          <strong>سورة {surahName(item.surah)} · {ar(item.fromAyah)}–{ar(item.toAyah)}</strong>
          <Badge tone={tone}>{label}</Badge>
        </div>
        <p className={s.meta}>
          {showStudent && item.student?.fullName ? `${item.student.fullName} · ` : ''}
          {item.reciterName || item.reciter}{item.style === 'muallim' ? ' · معلم' : ''}
          {item.dueAt && <> · <CalendarDays size={13} aria-hidden="true" /> {day(item.dueAt)}</>}
        </p>
        <div className={s.progressRow}>
          <div className={s.bar} role="progressbar" aria-valuemin={0} aria-valuemax={item.repeats} aria-valuenow={done} aria-label="التكرارات المكتملة"><i style={{ width: `${pct}%` }} /></div>
          <span>{ar(done)} / {ar(item.repeats)} تكرار{resumable && item.currentAyah && item.currentAyah > item.fromAyah ? ` · توقفت عند الآية ${ar(item.currentAyah)}` : ''}</span>
        </div>
      </div>
      {onPlay && resumable && (
        <Btn variant={preview ? 'outline' : playing ? 'soft' : 'primary'} icon={!preview && item.currentAyah > item.fromAyah ? RotateCcw : Play} onClick={() => onPlay(item)} title={preview ? 'معاينة المقطع — لا تُحتسب للطالب' : undefined}>
          {preview ? 'معاينة' : playing ? 'قيد التشغيل' : item.currentAyah > item.fromAyah ? 'متابعة' : 'استمع'}
        </Btn>
      )}
      {actions}
    </li>
  );
}

export function MoreButton({ list }) {
  if (!list.hasMore) return null;
  return (
    <div className={f.more}>
      <Btn variant="outline" onClick={list.loadMore} disabled={list.more}>{list.more ? 'جاري التحميل…' : `عرض المزيد (${ar(list.items.length)} من ${ar(list.pagination.total)})`}</Btn>
    </div>
  );
}
