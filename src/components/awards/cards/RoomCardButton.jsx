import { useEffect, useMemo, useState } from 'react';
import { Palette } from 'lucide-react';
import Modal from '../../dashboard/Modal.jsx';
import { getUserRole } from '../../../services/api.js';
import CardStudio from './CardStudio.jsx';
import { dayLabel, halaqaLabel, shortName, studentPhotoDataUrl } from './render.js';
import s from '../awards.module.css';

const STAFF = ['admin', 'supervisor', 'teacher'];

// زرار «صمّم الكارت» على بطاقات غرفة الحلقة (أوائل الحاضرين / فرسان ونجمات الشهر) — للطاقم بس
// mode: 'first' | 'month'
export default function RoomCardButton({ mode, data }) {
  const [open, setOpen] = useState(false);
  if (!STAFF.includes(getUserRole())) return null;
  return (
    <>
      <button type="button" className={s.roomCardBtn} onClick={() => setOpen(true)}>
        <Palette size={15} aria-hidden="true" />صمّم الكارت
      </button>
      {open && (
        <Modal title={mode === 'first' ? (data.girls ? 'كارت أوائل الحاضرات' : 'كارت أوائل الحاضرين') : (data.girls ? 'كارت نجمة الشهر' : 'كارت فارس الشهر')} onClose={() => setOpen(false)}>
          <RoomCardBody mode={mode} data={data} />
        </Modal>
      )}
    </>
  );
}

function RoomCardBody({ mode, data }) {
  const girls = Boolean(data.girls);
  const students = useMemo(() => data.students || [], [data.students]);
  const [photos, setPhotos] = useState({});
  const [pick, setPick] = useState(students[0]?.id);

  // صور الولاد من ملفاتهم في المنصة (البنات من غير صور)
  useEffect(() => {
    if (girls) return undefined;
    let active = true;
    Promise.all(students.map(async (st) => [st.id, await studentPhotoDataUrl(st.id, st.photoVersion)]))
      .then((pairs) => { if (active) setPhotos(Object.fromEntries(pairs)); });
    return () => { active = false; };
  }, [students, girls]);

  const kind = mode === 'first' ? (girls ? 'first_attendees_girls' : 'first_attendees') : (girls ? 'month_star' : 'month_knight');
  const model = useMemo(() => {
    const chosen = mode === 'first' ? students.slice(0, 6) : students.filter((st) => st.id === pick);
    const single = mode !== 'first';
    return {
      halaqa: halaqaLabel(data.halaqa),
      date: dayLabel(data.day),
      month: data.month || '',
      people: chosen.map((st) => ({ name: shortName(st.name, single ? 3 : 2), time: st.time || '', img: girls ? null : (photos[st.id] || null) })),
      stats: single && typeof chosen[0]?.average === 'number' ? [['متوسط التقييم', `${Math.round(chosen[0].average * 10) / 10}/50`]] : [],
    };
  }, [mode, students, pick, photos, girls, data]);

  const person = students.find((st) => st.id === pick);
  const shareAs = {
    title: mode === 'first' ? (girls ? 'أوائل الحاضرات' : 'أوائل الحاضرين') : (girls ? 'نجمة الشهر' : 'فارس الشهر'),
    student: { fullName: mode === 'first' ? halaqaLabel(data.halaqa) : (person?.name || '') },
    halaqa: halaqaLabel(data.halaqa),
    period: { from: data.day || '' },
  };

  return (
    <div className={s.designer}>
      {mode === 'month' && students.length > 1 && (
        <label className={s.label}>{girls ? 'النجمة' : 'الفارس'}
          <select className={s.input} value={pick} onChange={(e) => setPick(e.target.value)}>
            {students.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
          </select>
        </label>
      )}
      {mode === 'first' && students.length > 6 && <p className={s.hint}>الكارت بيعرض أول 6 بس.</p>}
      <CardStudio key={pick} kind={kind} model={model} shareAs={shareAs} />
    </div>
  );
}
