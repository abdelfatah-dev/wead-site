import { useEffect, useState } from 'react';
import { designsFor } from './designs.js';
import { cardSvg } from './render.js';
import s from '../awards.module.css';

// اختيار شكل الكارت ومعاينته قبل الإرسال. onPhotos بيظهر زر «بالصور» (كروت الأولاد بس)
export default function CardPicker({ kind, model, design, onDesign, photos, onPhotos }) {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    let active = true;
    let url = '';
    cardSvg(design, model).then((svg) => {
      if (!active) return;
      url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      setPreview(url);
    });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [design, model]);

  return (
    <>
      <fieldset className={s.fieldset}>
        <legend>شكل الكارت</legend>
        <div className={s.chipRow}>
          {designsFor(kind, model.people.length).map((d) => (
            <button key={d.id} type="button" className={`${s.chip} ${design === d.id ? s.chipOn : ''}`} aria-pressed={design === d.id} onClick={() => onDesign(d.id)}>{d.label}</button>
          ))}
        </div>
      </fieldset>
      {onPhotos && (
        <label className={s.photoToggle}>
          <input type="checkbox" checked={photos} onChange={(event) => onPhotos(event.target.checked)} />اعرض صور الطلاب
        </label>
      )}
      <div className={`${s.cardPreview} ${s.pickerPreview}`}>
        {preview ? <img src={preview} alt="معاينة الكارت" /> : <span className={s.hint}>جاري التجهيز…</span>}
      </div>
    </>
  );
}
