import { useEffect, useMemo, useState } from 'react';
import { Download, ImagePlus, Images, Send, Share2, Trash2 } from 'lucide-react';
import { useDialogs } from '../../dashboard/DialogProvider.jsx';
import { downloadBlob, shareAward } from '../awardShare.js';
import { CARD_KINDS, designsFor } from './designs.js';
import { cardBlob, cardSvg, fileToSquareDataUrl } from './render.js';
import s from '../awards.module.css';

// استوديو كارت الجروب (مربع 1080): المعلم يختار الشكل، ويقدر ينزّل أكتر من شكل.
// kind: نوع الكارت (CARD_KINDS) — model: { halaqa, date, month, people: [{ name, time, img }], stats }
// shareAs: بيانات للمشاركة واسم الملف { title, student: { fullName }, halaqa, period }
export default function CardStudio({ kind, model, shareAs, allowPhoto = false, extraNames = 0 }) {
  const { toast } = useDialogs();
  const designs = designsFor(kind, model.people.length);
  const [designId, setDesignId] = useState(designs[0]?.id);
  const [photo, setPhoto] = useState(null);
  const [more, setMore] = useState(() => Array.from({ length: extraNames }, () => ''));
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState('');

  // صورة من الجهاز (لو المنصة مفيهاش صورة للطالب) — بتتستخدم على الجهاز بس ومش بتترفع
  const finalModel = useMemo(() => {
    const people = model.people.map((p, i) => (i === 0 && photo ? { ...p, img: photo } : p));
    const extra = more.map((n) => n.trim()).filter(Boolean).map((name) => ({ name }));
    return { ...model, people: [...people, ...extra] };
  }, [model, photo, more]);

  useEffect(() => {
    let active = true;
    let url = '';
    cardSvg(designId, finalModel).then((svg) => {
      if (!active) return;
      url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      setPreview(url);
    });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [designId, finalModel]);

  const pickPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('اختر ملف صورة.', 'error'); return; }
    const data = await fileToSquareDataUrl(file);
    if (data) setPhoto(data); else toast('تعذر قراءة الصورة.', 'error');
  };

  const run = async (name, fn) => {
    if (busy) return;
    setBusy(name);
    try { await fn(); } catch (err) { toast(err.message || 'تعذر تنفيذ العملية', 'error'); } finally { setBusy(''); }
  };
  const fileName = (id) => `${CARD_KINDS[kind].label}-${(shareAs.student?.fullName || shareAs.halaqa || '').replace(/\s+/g, '-')}-${id}.png`;
  const download = () => run('download', async () => { downloadBlob(await cardBlob(designId, finalModel), fileName(designId)); toast('تم تنزيل الكارت'); });
  const downloadAll = () => run('all', async () => {
    for (const d of designs) downloadBlob(await cardBlob(d.id, finalModel), fileName(d.id));
    toast(`تم تنزيل ${designs.length} أشكال`);
  });
  const share = (app) => run(app || 'share', async () => shareAward(await cardBlob(designId, finalModel), shareAs, toast, app));
  const hasPhoto = Boolean(finalModel.people[0]?.img);

  return (
    <div className={s.studio}>
      <div className={s.cardPreview}>
        {preview ? <img src={preview} alt={`معاينة ${CARD_KINDS[kind].label}`} /> : <span className={s.hint}>جاري التجهيز…</span>}
      </div>
      <div className={s.controls}>
        <fieldset className={s.fieldset}>
          <legend>شكل الكارت</legend>
          <div className={s.chipRow}>
            {designs.map((d) => (
              <button key={d.id} type="button" className={`${s.chip} ${designId === d.id ? s.chipOn : ''}`} aria-pressed={designId === d.id} onClick={() => setDesignId(d.id)}>{d.label}</button>
            ))}
          </div>
        </fieldset>
        {extraNames > 0 && (
          <fieldset className={s.fieldset}>
            <legend>نجمات أخريات في نفس الكارت (اختياري)</legend>
            {more.map((value, i) => (
              <input key={i} className={s.input} value={value} maxLength={40} placeholder={`اسم النجمة ${i + 2}`}
                onChange={(e) => setMore((cur) => cur.map((v, j) => (j === i ? e.target.value : v)))} />
            ))}
          </fieldset>
        )}
        {allowPhoto && CARD_KINDS[kind].photos && (
          <div className={s.photoBox}>
            <label className={s.photoBtn}>
              <ImagePlus size={16} aria-hidden="true" />{photo ? 'تغيير الصورة' : hasPhoto ? 'صورة تانية من الجهاز' : 'إضافة صورة الطالب'}
              <input type="file" accept="image/*" onChange={pickPhoto} hidden />
            </label>
            {photo && <button type="button" className={s.linkBtn} onClick={() => setPhoto(null)}><Trash2 size={15} aria-hidden="true" />إلغاء الصورة دي</button>}
            <p className={s.hint}>{hasPhoto ? 'الصورة من ملف الطالب.' : 'مفيش صورة للطالب، فهيظهر لوجو واعد مكانها.'} الصورة اللي من الجهاز بتستخدم هنا بس ومش بتترفع.</p>
          </div>
        )}
        <div className={s.actions}>
          <button type="button" className={s.primary} onClick={download} disabled={Boolean(busy)}><Download size={16} aria-hidden="true" />{busy === 'download' ? 'جاري التجهيز…' : 'تنزيل الكارت'}</button>
          {designs.length > 1 && <button type="button" className={s.secondary} onClick={downloadAll} disabled={Boolean(busy)}><Images size={16} aria-hidden="true" />{busy === 'all' ? 'جاري التجهيز…' : `تنزيل كل الأشكال (${designs.length})`}</button>}
          <button type="button" className={s.secondary} onClick={() => share(null)} disabled={Boolean(busy)}><Share2 size={16} aria-hidden="true" />مشاركة</button>
          <button type="button" className={`${s.secondary} ${s.whatsapp}`} onClick={() => share('whatsapp')} disabled={Boolean(busy)}><Send size={16} aria-hidden="true" />واتساب</button>
          <button type="button" className={`${s.secondary} ${s.telegram}`} onClick={() => share('telegram')} disabled={Boolean(busy)}><Send size={16} aria-hidden="true" />تيليجرام</button>
        </div>
      </div>
    </div>
  );
}
