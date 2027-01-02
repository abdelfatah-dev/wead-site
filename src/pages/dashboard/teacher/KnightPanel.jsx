import { useMemo, useState } from 'react';
import { Settings2, Trophy } from 'lucide-react';
import Modal from '../../../components/dashboard/Modal.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { decideKnight } from '../../../services/api.js';
import CardPicker from '../../../components/awards/cards/CardPicker.jsx';
import { pickDesign } from '../../../components/awards/cards/designs.js';
import { shortNames } from '../../../components/awards/cards/render.js';
import { roomKind, roomModel } from '../../../components/awards/cards/roomModels.js';
import { useCardPhotos } from '../../../components/awards/cards/useCardPhotos.js';
import edu from '../../../components/edu/edu.module.css';
import admin from '../AdminDirectoryPage.module.css';
import s from '../../../components/awards/awards.module.css';
import k from './knight.module.css';

const ATTENDED = ['present', 'late'];
const num = (n) => Number(n).toLocaleString('ar-EG');

// «فارس الحلقة»: المنصة بتقترح صاحب أعلى مجموع، والمعلم يأكد أو يغيّر أو يقول «مفيش النهارده».
// الكارت بينزل غرفة الحلقة مع تقرير الجلسة (أو فورًا لو التقرير نزل خلاص).
// زرار جنب «كارت أول الحاضرين»، وكل الاختيارات في نافذة.
export default function KnightPanel({ session, knight, students, onChange }) {
  const [open, setOpen] = useState(false);
  const confirmed = knight.status === 'confirmed';
  if (!confirmed && (!knight.canDecide || !students.some((row) => ATTENDED.includes(row.record?.attendance)))) return null;
  const title = confirmed && knight.selected.length > 1 ? 'كارت فرسان الحلقة' : 'كارت فارس الحلقة';
  return (
    <>
      <button type="button" className={s.roomCardBtn} onClick={() => setOpen(true)}>
        <Trophy size={15} aria-hidden="true" />{title}
        {confirmed ? <span className={k.state}>اتأكد</span> : !knight.status && knight.suggested.length > 0 && <span className={`${k.state} ${k.waiting}`}>مستني تأكيدك</span>}
      </button>
      {open && (
        <Modal title={title} onClose={() => setOpen(false)}>
          <Body session={session} knight={knight} students={students} onChange={onChange} onDone={() => setOpen(false)} />
        </Modal>
      )}
    </>
  );
}

function Body({ session, knight, students, onChange, onDone }) {
  const { toast } = useDialogs();
  const candidates = useMemo(() => students
    .filter((row) => ATTENDED.includes(row.record?.attendance))
    .sort((a, b) => (b.daily?.total ?? -1) - (a.daily?.total ?? -1)), [students]);
  const names = useMemo(() => shortNames(candidates.map((row) => row.student.fullName)), [candidates]);
  const initial = knight.status === 'confirmed' ? knight.selected : knight.suggested;
  const [picked, setPicked] = useState(() => new Set(initial));
  const [busy, setBusy] = useState('');
  const [designId, setDesignId] = useState(knight.design || '');
  const [withPhotos, setWithPhotos] = useState(knight.photos !== false);

  // كل الفرسان في كارت واحد: الأولاد بصورهم، والبنات بالأسماء
  const chosen = useMemo(() => candidates.filter((row) => picked.has(row.student._id)), [candidates, picked]);
  const girls = chosen.filter((row) => row.student.gender === 'female').length > chosen.length / 2;
  const cardData = useMemo(() => ({
    girls, halaqa: session.halaqa?.name, day: session.day,
    students: chosen.map((row) => ({ id: row.student._id, name: row.student.fullName, photoVersion: row.student.photoVersion })),
  }), [chosen, girls, session.halaqa?.name, session.day]);
  const loaded = useCardPhotos(!girls && withPhotos ? cardData.students.map((st) => [st.id, st.photoVersion]) : []);
  const model = useMemo(() => roomModel('knight', cardData, { photos: withPhotos ? loaded || {} : {} }), [cardData, loaded, withPhotos]);
  const kind = roomKind('knight', cardData);
  const design = pickDesign(kind, designId, chosen.length);
  const [editMin, setEditMin] = useState(false);
  const [min, setMin] = useState(knight.minScore ?? '');

  const suggested = new Set(knight.suggested);
  const done = session.status === 'completed';
  const published = session.roomReport === 'published';

  const toggle = (id) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else if (next.size < knight.limit) next.add(id);
    else return toast(`أقصى عدد ${num(knight.limit)} طلاب`, 'error');
    return setPicked(next);
  };

  const save = async (body, key, close = true) => {
    setBusy(key);
    try {
      const result = await decideKnight(session._id, body);
      toast(result.message);
      if (close) onDone();
      onChange();
    } catch (err) {
      toast(err.message, 'error');
    }
    setBusy('');
  };

  const status = knight.status === 'confirmed'
    ? <Badge tone="success">اتأكد</Badge>
    : knight.status === 'skipped' ? <Badge tone="neutral">مفيش النهارده</Badge>
      : knight.canDecide && <Badge tone="warning">مستني تأكيدك</Badge>;

  const where = !done ? 'هينزل غرفة الحلقة مع تقرير الجلسة بعد ما تنهيها.'
    : published ? 'التقرير نزل الغرفة، فالكارت هينزل أول ما تأكد (ولو غيّرته بيتحدث).'
      : 'هينزل غرفة الحلقة مع التقرير بعد المراجعة.';

  return (
    <div className={s.designer}>
      <p className={k.hint}>
        {status}{' '}
        {knight.suggested.length
          ? `المقترح: صاحب أعلى مجموع${knight.minScore ? ` (من ${num(knight.minScore)} لحد ${num(knight.max)})` : ''}. تقدر تغيّره قبل ما ينزل.`
          : knight.minScore ? `مفيش حد وصل للحد الأدنى (${num(knight.minScore)} من ${num(knight.max)}). تقدر تختار بنفسك أو تقول «مفيش النهارده».`
            : 'مفيش اقتراح واضح. اختار بنفسك أو قول «مفيش النهارده».'}
      </p>

      <ul className={k.list}>
        {candidates.map((row, i) => {
          const id = row.student._id;
          return (
            <li key={id}>
              <label className={`${k.row} ${picked.has(id) ? k.on : ''}`}>
                <input type="checkbox" checked={picked.has(id)} disabled={!knight.canDecide} onChange={() => toggle(id)} />
                <span className={k.name}>{names[i]}</span>
                {suggested.has(id) && <span className={k.tag}>مقترح</span>}
                {Number.isFinite(row.daily?.total)
                  ? <strong className={k.score}>{num(row.daily.total)}<small>/{num(knight.max)}</small></strong>
                  : <small className={k.unrated}>لسه ما اتقيّمش</small>}
              </label>
            </li>
          );
        })}
      </ul>

      {knight.canDecide && (
        <>
          {chosen.length > 0 && <CardPicker kind={kind} model={model} design={design} onDesign={setDesignId} photos={withPhotos} onPhotos={girls ? null : setWithPhotos} />}
          <p className={k.where}>{where}</p>
          <div className={edu.row}>
            <button type="button" className={admin.primaryButton} disabled={!chosen.length || Boolean(busy)} onClick={() => save({ students: chosen.map((row) => row.student._id), design, photos: withPhotos }, 'confirm')}>
              <Trophy size={15} aria-hidden="true" />{busy === 'confirm' ? 'جاري الحفظ…' : chosen.length > 1 ? `أكّد الفرسان (${num(chosen.length)})` : 'أكّد الفارس'}
            </button>
            <button type="button" className={admin.secondaryButton} disabled={Boolean(busy)} onClick={() => save({ skip: true }, 'skip')}>
              {busy === 'skip' ? 'جاري الحفظ…' : 'مفيش فارس النهارده'}
            </button>
          </div>
        </>
      )}

      {knight.canSetMin && (
        <div className={k.settings}>
          {!editMin ? (
            <button type="button" className={k.link} onClick={() => setEditMin(true)}>
              <Settings2 size={14} aria-hidden="true" />
              {knight.minScore ? `إعداد الحلقة: الفارس من ${num(knight.minScore)} لحد ${num(knight.max)}` : 'إعداد الحلقة: أي مجموع (حدد حد أدنى)'}
            </button>
          ) : (
            <div className={k.minForm}>
              <label className={edu.fieldLabel}>
                أقل مجموع علشان الطالب يتقترح فارس (من {num(knight.max)})
                <input className={edu.input} type="number" inputMode="numeric" min={1} max={knight.max} value={min}
                  placeholder="فاضي = أي مجموع" onChange={(event) => setMin(event.target.value)} />
              </label>
              <div className={edu.row}>
                <button type="button" className={admin.primaryButton} disabled={Boolean(busy)}
                  onClick={async () => { await save({ minScore: min === '' ? null : Number(min) }, 'min', false); setEditMin(false); }}>
                  {busy === 'min' ? 'جاري الحفظ…' : 'احفظ للحلقة'}
                </button>
                <button type="button" className={admin.secondaryButton} onClick={() => { setMin(knight.minScore ?? ''); setEditMin(false); }}>إلغاء</button>
              </div>
              <small className={k.hint}>مثلًا 45: اللي مجموعه تحت 45 مش هيتقترح فارس. الإعداد بيتطبق على كل جلسات الحلقة.</small>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
