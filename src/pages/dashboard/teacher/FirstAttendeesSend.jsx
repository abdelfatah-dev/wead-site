import { useEffect, useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import Modal from '../../../components/dashboard/Modal.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { designsFor } from '../../../components/awards/cards/designs.js';
import { cardSvg } from '../../../components/awards/cards/render.js';
import { roomKind, roomModel } from '../../../components/awards/cards/roomModels.js';
import { useCardPhotos } from '../../../components/awards/cards/useCardPhotos.js';
import { sendFirstAttendees } from '../../../services/api.js';
import s from '../../../components/awards/awards.module.css';

const MAX = 6;
const time = (value) => (value ? new Date(value).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) : '');

// المعلم يشوف الكارت قبل ما يتبعت: يختار الطلاب والتصميم وبالصور أو من غير، ويبعته فورًا
export default function FirstAttendeesSend({ session, rows }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={s.roomCardBtn} onClick={() => setOpen(true)}>
        <Send size={15} aria-hidden="true" />كارت أول الحاضرين
      </button>
      {open && (
        <Modal title="كارت أول الحاضرين" onClose={() => setOpen(false)}>
          <Body session={session} rows={rows} onDone={() => setOpen(false)} />
        </Modal>
      )}
    </>
  );
}

function Body({ session, rows, onDone }) {
  const { toast } = useDialogs();
  const arrived = useMemo(() => rows.filter((row) => row.record?.arrivedAt)
    .sort((a, b) => new Date(a.record.arrivedAt) - new Date(b.record.arrivedAt)), [rows]);
  const [picked, setPicked] = useState(() => arrived.slice(0, MAX).map((row) => row.student._id));
  const [withPhotos, setWithPhotos] = useState(true);
  const [designId, setDesignId] = useState('');
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);

  const chosen = useMemo(() => arrived.filter((row) => picked.includes(row.student._id)), [arrived, picked]);
  const girls = chosen.filter((row) => row.student.gender === 'female').length > chosen.length / 2;
  const data = useMemo(() => ({
    girls, halaqa: session.halaqa?.name, day: session.day,
    students: chosen.map((row) => ({ id: row.student._id, name: row.student.fullName, photoVersion: row.student.photoVersion, time: time(row.record.arrivedAt) })),
  }), [chosen, girls, session]);
  const photos = useCardPhotos(!girls && withPhotos ? data.students.map((st) => [st.id, st.photoVersion]) : []);
  const designs = designsFor(roomKind('first', data));
  const design = (designs.find((d) => d.id === designId) || designs[0])?.id;
  const model = useMemo(() => roomModel('first', data, { photos: withPhotos ? photos || {} : {} }), [data, photos, withPhotos]);

  useEffect(() => {
    if (!chosen.length) return undefined;
    let active = true;
    let url = '';
    cardSvg(design, model).then((svg) => {
      if (!active) return;
      url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      setPreview(url);
    });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [design, model, chosen.length]);

  const toggle = (id) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < MAX ? [...cur, id] : cur));
  const send = async () => {
    setBusy(true);
    try {
      await sendFirstAttendees(session._id, { students: chosen.map((row) => row.student._id), design, photos: withPhotos });
      toast('اتبعت لغرفة الحلقة');
      onDone();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  };

  if (!arrived.length) return <p className={s.hint}>لسه مفيش حد اتسجل وصوله.</p>;
  return (
    <div className={s.designer}>
      <fieldset className={s.fieldset}>
        <legend>الطلاب على الكارت (لحد {MAX})</legend>
        <div className={s.chipRow}>
          {arrived.map((row) => (
            <button key={row.student._id} type="button" className={`${s.chip} ${picked.includes(row.student._id) ? s.chipOn : ''}`}
              aria-pressed={picked.includes(row.student._id)} onClick={() => toggle(row.student._id)}>
              {row.student.fullName} · {time(row.record.arrivedAt)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className={s.fieldset}>
        <legend>شكل الكارت</legend>
        <div className={s.chipRow}>
          {designs.map((d) => (
            <button key={d.id} type="button" className={`${s.chip} ${design === d.id ? s.chipOn : ''}`} aria-pressed={design === d.id} onClick={() => setDesignId(d.id)}>{d.label}</button>
          ))}
          {!girls && (
            <button type="button" className={`${s.chip} ${withPhotos ? s.chipOn : ''}`} aria-pressed={withPhotos} onClick={() => setWithPhotos((v) => !v)}>بالصور</button>
          )}
        </div>
      </fieldset>
      <div className={s.cardPreview}>
        {chosen.length && preview ? <img src={preview} alt="معاينة الكارت" /> : <span className={s.hint}>{chosen.length ? 'جاري التجهيز…' : 'اختار طالب واحد على الأقل.'}</span>}
      </div>
      <button type="button" className={s.primary} onClick={send} disabled={busy || !chosen.length}>
        <Send size={16} aria-hidden="true" />{busy ? 'جاري الإرسال…' : 'ابعت لغرفة الحلقة'}
      </button>
    </div>
  );
}
