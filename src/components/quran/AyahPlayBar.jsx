import { useEffect, useState } from 'react';
import { BookOpenCheck, Headphones, MousePointerClick, Play, SlidersHorizontal } from 'lucide-react';
import Select from '../ui/Select.jsx';
import { Btn, Field, IconButton, Sheet, Stepper } from '../ui/Controls.jsx';
import { getReciters } from '../../services/educationV2Api.js';
import { useAudioPlayer } from '../../context/AudioPlayerContext.jsx';
import { ayahCount, surahName } from './quranIndex.js';
import s from './AyahPlayBar.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
const FALLBACK = [{ id: 'ar.alafasy', name: 'مشاري العفاسي' }];

/*
 * شريط أدوات المصحف: الآية المحددة + زر التشغيل + إعدادات الاستماع (القارئ، نطاق الآيات، التكرار) في نافذة.
 *   <AyahPlayBar selected={{ surah, ayah }} edition onEditionChange>{أزرار إضافية}</AyahPlayBar>
 */
export default function AyahPlayBar({ selected, edition, onEditionChange, children }) {
  const player = useAudioPlayer();
  const [reciters, setReciters] = useState(null);
  const [repeats, setRepeats] = useState(1);
  const [span, setSpan] = useState(1); // عدد الآيات المتتالية بدءًا من الآية المحددة
  const [open, setOpen] = useState(false);
  useEffect(() => { getReciters().then((x) => setReciters(x?.length ? x : FALLBACK)).catch(() => setReciters(FALLBACK)); }, []);

  const reciter = (reciters || []).find((r) => r.id === edition);
  const reciterName = reciter?.name || (reciters ? edition : '…');
  const maxSpan = selected ? ayahCount(selected.surah) - selected.ayah + 1 : 1;
  const span1 = Math.min(Number(span) || 1, maxSpan);
  const playing = player.track && selected && player.track.surah === selected.surah && player.track.ayah === selected.ayah;
  const start = () => {
    if (!selected) return;
    player.play({ surah: selected.surah, ayah: selected.ayah, toAyah: selected.ayah + span1 - 1, edition, reciterName: reciter?.name || edition, repeats });
  };

  return (
    <div className={s.bar}>
      <div className={s.status} aria-live="polite">
        {selected ? (
          <>
            <span className={s.ayahBadge} aria-hidden="true"><BookOpenCheck size={18} /></span>
            <span className={s.statusText}>
              <strong>سورة {surahName(selected.surah)} · الآية {ar(selected.ayah)}</strong>
              <small>{span1 > 1 ? `حتى الآية ${ar(selected.ayah + span1 - 1)} · ` : ''}{repeats > 1 ? `تكرار ${ar(repeats)} مرات · ` : ''}{reciterName}</small>
            </span>
          </>
        ) : (
          <>
            <span className={`${s.ayahBadge} ${s.muted}`} aria-hidden="true"><MousePointerClick size={18} /></span>
            <span className={s.statusText}>
              <strong>اختر آية من الصفحة</strong>
              <small>اضغط على أي آية لتحديدها ثم شغّلها بصوت {reciterName}</small>
            </span>
          </>
        )}
      </div>
      <div className={s.actions}>
        {children}
        <IconButton icon={SlidersHorizontal} label="إعدادات الاستماع" onClick={() => setOpen(true)} />
        <Btn icon={playing ? Headphones : Play} disabled={!selected} onClick={playing ? player.open : start} className={s.play}>
          {playing ? 'يُتلى الآن' : <>تشغيل الآية<span className={s.wideOnly}> المحددة</span></>}
        </Btn>
      </div>

      {open && (
        <Sheet
          title="إعدادات الاستماع"
          subtitle="تُحفظ على هذا الجهاز وتُطبق عند التشغيل التالي"
          onClose={() => setOpen(false)}
          footer={<Btn block large icon={Play} disabled={!selected} onClick={() => { start(); setOpen(false); }}>{selected ? 'تشغيل الآن' : 'اختر آية أولًا'}</Btn>}
        >
          <Field label="القارئ" help="ابحث بالاسم؛ المعلم يكرر الآية بتأنٍّ مناسب للحفظ.">
            <Select aria-label="القارئ" searchable value={edition} onChange={(e) => onEditionChange(e.target.value)} searchPlaceholder="ابحث باسم القارئ…">
              {(reciters || FALLBACK).map((r) => <option key={r.id} value={r.id}>{r.name}{r.style === 'muallim' ? ' · معلم' : r.style ? ' · مرتل' : ''}</option>)}
            </Select>
          </Field>
          <div className={s.pair}>
            <Field label="عدد الآيات" help={selected ? `من الآية ${ar(selected.ayah)} حتى ${ar(selected.ayah + span1 - 1)}` : 'بدءًا من الآية المحددة'}>
              <Stepper label="عدد الآيات المتتالية" min={1} max={maxSpan} value={span} onChange={setSpan} />
            </Field>
            <Field label="مرات التكرار" help="للمقطع كاملًا (حتى ١٠٠)">
              <Stepper label="مرات التكرار" min={1} max={100} value={repeats} onChange={setRepeats} />
            </Field>
          </div>
        </Sheet>
      )}
    </div>
  );
}
