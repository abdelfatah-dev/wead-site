import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImagePlus, Save, Send, Share2, Trash2 } from 'lucide-react';
import { useDialogs } from '../dashboard/DialogProvider.jsx';
import {
  PALETTES, TEMPLATES, canvasToBlob, certificateFileName, defaultTexts, drawAward,
} from './certificateTemplates.js';
import { downloadBlob, shareAward } from './awardShare.js';
import CardStudio from './cards/CardStudio.jsx';
import { dayLabel, halaqaLabel, monthLabel, shortName, studentPhotoDataUrl } from './cards/render.js';
import s from './awards.module.css';

// مصمم شهادة التكريم: القالب والألوان المسموحة والنصوص + صورة اختيارية من الجهاز (لا تُرفع للخادم)
function CertificateDesigner({ award, editable = false, onSave }) {
  const { toast } = useDialogs();
  const canvasRef = useRef(null);
  const [templateId, setTemplateId] = useState(award.template?.id || 'classic');
  const [paletteId, setPaletteId] = useState(award.template?.palette || 'teal');
  const defaults = defaultTexts(award);
  const [texts, setTexts] = useState(() => ({
    headline: award.template?.texts?.headline || defaults.headline,
    body: award.template?.texts?.body || defaults.body,
    footer: award.template?.texts?.footer || defaults.footer,
  }));
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const target = document.createElement('canvas');
    drawAward(target, award, { templateId, paletteId, texts, photo }).then(() => {
      if (!active || !canvasRef.current) return;
      const view = canvasRef.current;
      view.width = target.width; view.height = target.height;
      view.getContext('2d').drawImage(target, 0, 0);
    });
    return () => { active = false; };
  }, [award, templateId, paletteId, texts, photo]);

  const pickPhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('اختر ملف صورة.'); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { setPhoto(img); setError(''); URL.revokeObjectURL(url); };
    img.onerror = () => { setError('تعذر قراءة الصورة.'); URL.revokeObjectURL(url); };
    img.src = url;
  };

  const run = async (name, fn) => {
    if (busy) return;
    setBusy(name);
    try { await fn(); } catch (err) { toast(err.message || 'تعذر تنفيذ العملية', 'error'); } finally { setBusy(''); }
  };
  const blob = () => canvasToBlob(canvasRef.current);
  const download = () => run('download', async () => { downloadBlob(await blob(), certificateFileName(award)); toast('تم تنزيل صورة التكريم'); });
  const share = (app) => run(app || 'share', async () => shareAward(await blob(), award, toast, app));
  const save = () => run('save', async () => {
    await onSave({ id: templateId, palette: paletteId, texts });
    toast('تم حفظ التصميم');
  });
  const setText = (key) => (event) => setTexts((current) => ({ ...current, [key]: event.target.value }));

  return (
    <div className={s.designer}>
      <div className={s.preview}>
        <canvas ref={canvasRef} className={s.canvas} role="img" aria-label={`معاينة ${award.title} لـ${award.student?.fullName || ''}`} />
      </div>
      <div className={s.controls}>
        <fieldset className={s.fieldset}>
          <legend>القالب</legend>
          <div className={s.chipRow}>
            {TEMPLATES.map((t) => (
              <button key={t.id} type="button" className={`${s.chip} ${templateId === t.id ? s.chipOn : ''}`} aria-pressed={templateId === t.id} onClick={() => setTemplateId(t.id)}>{t.label}</button>
            ))}
          </div>
        </fieldset>
        <fieldset className={s.fieldset}>
          <legend>الألوان</legend>
          <div className={s.chipRow}>
            {Object.entries(PALETTES).map(([id, p]) => (
              <button key={id} type="button" className={`${s.swatch} ${paletteId === id ? s.swatchOn : ''}`} aria-pressed={paletteId === id} onClick={() => setPaletteId(id)}>
                <span style={{ background: `linear-gradient(135deg, ${p.primary} 55%, ${p.accent} 55%)` }} aria-hidden="true" />{p.label}
              </button>
            ))}
          </div>
        </fieldset>
        {editable && (
          <>
            <label className={s.label}>العنوان<input className={s.input} value={texts.headline} maxLength={60} onChange={setText('headline')} /></label>
            <label className={s.label}>نص التكريم<textarea className={s.input} rows={2} value={texts.body} maxLength={220} onChange={setText('body')} /></label>
            <label className={s.label}>التذييل<input className={s.input} value={texts.footer} maxLength={80} onChange={setText('footer')} /></label>
          </>
        )}
        <div className={s.photoBox}>
          <label className={s.photoBtn}>
            <ImagePlus size={16} aria-hidden="true" />{photo ? 'تغيير الصورة' : 'إضافة صورة الطالب (اختياري)'}
            <input type="file" accept="image/*" onChange={pickPhoto} hidden />
          </label>
          {photo && <button type="button" className={s.linkBtn} onClick={() => setPhoto(null)}><Trash2 size={15} aria-hidden="true" />بدون صورة</button>}
          <p className={s.hint}>الصورة تُستخدم على جهازك فقط لإنتاج التصميم ولا تُرفع أو تُحفظ في المنصة. لا تشارك صور الأطفال إلا بموافقة ولي الأمر.</p>
        </div>
        {error && <p className={s.error} role="alert">{error}</p>}
        <div className={s.actions}>
          {editable && onSave && <button type="button" className={s.secondary} onClick={save} disabled={Boolean(busy)}><Save size={16} aria-hidden="true" />{busy === 'save' ? 'جاري الحفظ…' : 'حفظ التصميم'}</button>}
          <button type="button" className={s.primary} onClick={download} disabled={Boolean(busy)}><Download size={16} aria-hidden="true" />تنزيل PNG</button>
          <button type="button" className={s.secondary} onClick={() => share(null)} disabled={Boolean(busy)}><Share2 size={16} aria-hidden="true" />مشاركة</button>
          <button type="button" className={`${s.secondary} ${s.whatsapp}`} onClick={() => share('whatsapp')} disabled={Boolean(busy)}><Send size={16} aria-hidden="true" />واتساب</button>
          <button type="button" className={`${s.secondary} ${s.telegram}`} onClick={() => share('telegram')} disabled={Boolean(busy)}><Send size={16} aria-hidden="true" />تيليجرام</button>
        </div>
      </div>
    </div>
  );
}

// نوع كارت الجروب من نوع التكريم ونوع الطالب (البنات: نجمة ومن غير صور)
function cardKindFor(award) {
  const girl = award.student?.gender === 'female';
  if (award.type === 'halaqa_knight') return girl ? 'halaqa_star' : 'halaqa_knight';
  if (award.type === 'month_knight') return girl ? 'month_star' : 'month_knight';
  if (award.type === 'first_attendee') return girl ? 'first_attendees_girls' : 'first_attendees';
  return null;
}

function AwardCard({ award, kind }) {
  const [img, setImg] = useState(null);
  const girl = kind.endsWith('_star') || kind.endsWith('_girls');
  useEffect(() => {
    let active = true;
    if (!girl) studentPhotoDataUrl(award.student?.id, award.student?.photoVersion).then((url) => { if (active) setImg(url); });
    return () => { active = false; };
  }, [award.student?.id, award.student?.photoVersion, girl]);
  const model = useMemo(() => {
    const avg = award.scoreSnapshot?.daily?.average;
    return {
      halaqa: halaqaLabel(typeof award.halaqa === 'string' ? award.halaqa : award.halaqa?.name),
      date: dayLabel(award.period?.from),
      month: monthLabel(award.period?.from),
      people: [{ name: shortName(award.student?.fullName, 3), img: girl ? null : img }],
      stats: typeof avg === 'number' ? [['متوسط التقييم', `${Math.round(avg * 10) / 10}/50`]] : [],
    };
  }, [award, img, girl]);
  return <CardStudio kind={kind} model={model} shareAs={award} allowPhoto={!girl} extraNames={kind === 'halaqa_star' ? 2 : 0} />;
}

// كارت الجروب (المربع) هو الأساسي، والشهادة الأفقية متاحة زي ما هي
export default function AwardDesigner(props) {
  const kind = cardKindFor(props.award);
  const [mode, setMode] = useState(kind ? 'card' : 'certificate');
  return (
    <div className={s.designer}>
      {kind && (
        <div className={s.chipRow} role="tablist" aria-label="نوع التصميم">
          <button type="button" role="tab" aria-selected={mode === 'card'} className={`${s.chip} ${mode === 'card' ? s.chipOn : ''}`} onClick={() => setMode('card')}>كارت للجروب (مربع)</button>
          <button type="button" role="tab" aria-selected={mode === 'certificate'} className={`${s.chip} ${mode === 'certificate' ? s.chipOn : ''}`} onClick={() => setMode('certificate')}>شهادة للطباعة</button>
        </div>
      )}
      {mode === 'card' && kind ? <AwardCard award={props.award} kind={kind} /> : <CertificateDesigner {...props} />}
    </div>
  );
}
