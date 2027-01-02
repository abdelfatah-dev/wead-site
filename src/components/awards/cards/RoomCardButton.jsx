import { useMemo, useState } from 'react';
import { Palette } from 'lucide-react';
import Modal from '../../dashboard/Modal.jsx';
import { getUserRole } from '../../../services/api.js';
import CardStudio from './CardStudio.jsx';
import { halaqaLabel } from './render.js';
import { roomKind, roomModel, roomPhotoTargets, roomTitle } from './roomModels.js';
import { useCardPhotos } from './useCardPhotos.js';
import s from '../awards.module.css';

const STAFF = ['admin', 'supervisor', 'teacher'];

// زرار «صمّم الكارت» على بطاقات غرفة الحلقة — للطاقم بس
// mode: 'first' | 'month' | 'knight' | 'fajr' | 'report' | 'khatm' (item = الإنجاز)
export default function RoomCardButton({ mode, data, item = null, label = 'صمّم الكارت' }) {
  const [open, setOpen] = useState(false);
  if (!STAFF.includes(getUserRole())) return null;
  return (
    <>
      <button type="button" className={s.roomCardBtn} onClick={() => setOpen(true)}>
        <Palette size={15} aria-hidden="true" />{label}
      </button>
      {open && (
        <Modal title={`كارت ${roomTitle(mode, data, item)}`} onClose={() => setOpen(false)}>
          <RoomCardBody mode={mode} data={data} item={item} />
        </Modal>
      )}
    </>
  );
}

function RoomCardBody({ mode, data, item }) {
  const students = useMemo(() => data.students || [], [data.students]);
  const [pick, setPick] = useState(mode === 'knight' ? '' : students[0]?.id); // الفرسان: كلهم في كارت واحد افتراضيًا
  const photos = useCardPhotos(roomPhotoTargets(mode, data, item));
  const person = students.find((st) => st.id === pick);
  const model = useMemo(() => roomModel(mode, data, { photos: photos || {}, student: person, item }), [mode, data, photos, person, item]);
  const shareAs = {
    title: roomTitle(mode, data, item),
    student: { fullName: mode === 'month' || (mode === 'knight' && !data.girls) ? (person?.name || (students.length === 1 ? students[0].name : halaqaLabel(data.halaqa))) : mode === 'khatm' ? (item?.name || '') : halaqaLabel(data.halaqa) },
    halaqa: halaqaLabel(data.halaqa),
    period: { from: data.day || '' },
  };
  return (
    <div className={s.designer}>
      {(mode === 'month' || (mode === 'knight' && !data.girls)) && students.length > 1 && (
        <label className={s.label}>{data.girls ? 'النجمة' : 'الفارس'}
          <select className={s.input} value={pick} onChange={(e) => setPick(e.target.value)}>
            {mode === 'knight' && <option value="">كل الفرسان في كارت واحد</option>}
            {students.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
          </select>
        </label>
      )}
      {mode === 'first' && students.length > 6 && <p className={s.hint}>الكارت بيعرض أول 6 بس.</p>}
      {mode === 'fajr' && (data.heroes?.length || 0) > 24 && <p className={s.hint}>الكارت بيعرض أول 24 اسم بس.</p>}
      <CardStudio key={pick} kind={roomKind(mode, data, item, person)} model={model} shareAs={shareAs} />
    </div>
  );
}
