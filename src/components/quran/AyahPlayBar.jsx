import { lazy, Suspense, useState } from 'react';
import { BookOpenCheck, Headphones, ListEnd, MousePointerClick, Play, ScrollText, SlidersHorizontal } from 'lucide-react';
import { Btn, Field, IconButton, Sheet, Stepper } from '../ui/Controls.jsx';
import ReciterSelect from './ReciterSelect.jsx';
import { currentReciter, reciterLabel, useReciters } from './reciters.js';
import { useAudioPlayer } from '../../context/AudioPlayerContext.jsx';
import { surahName } from './quranIndex.js';
import { ayahCountIn, riwayahOf } from '../../utils/riwayat.js';
import s from './AyahPlayBar.module.css';
import Loader from '../ui/Loader.jsx';

const TafsirReader = lazy(() => import('../tafsir/TafsirReader.jsx'));

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);

/*
 * شريط أدوات المصحف: الآية المحددة + زر التشغيل + إعدادات الاستماع (القارئ، نطاق الآيات، التكرار) في نافذة.
 *   <AyahPlayBar selected={{ surah, ayah }} edition onEditionChange>{أزرار إضافية}</AyahPlayBar>
 */
export default function AyahPlayBar({ selected, edition, onEditionChange, children }) {
  const player = useAudioPlayer();
  const reciters = useReciters();
  const [repeats, setRepeats] = useState(1);
  const [span, setSpan] = useState(1); // عدد الآيات المتتالية بدءًا من الآية المحددة
  const [open, setOpen] = useState(false);
  const [tafsir, setTafsir] = useState(null); // { surah, ayah } أثناء فتح نافذة التفسير
  // كتب التفسير بترقيم حفص (وشعبة بنفس الترقيم)
  const canExplain = ['hafs', 'shubah'].includes(riwayahOf(edition));

  const reciter = currentReciter(reciters, edition);
  const reciterName = reciter ? reciterLabel(reciter) : '…';
  const maxSpan = selected ? ayahCountIn(riwayahOf(edition), selected.surah) - selected.ayah + 1 : 1;
  const span1 = Math.min(Number(span) || 1, maxSpan);
  const playing = player.track && selected && riwayahOf(player.track.edition) === riwayahOf(edition) && player.track.surah === selected.surah && player.track.ayah === selected.ayah;
  const start = (count = span1) => {
    if (!selected) return;
    player.play({ surah: selected.surah, ayah: selected.ayah, toAyah: selected.ayah + count - 1, edition: reciter?.id || edition, reciterName: reciter ? reciterLabel(reciter) : '', repeats });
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
        {canExplain && <Btn variant="soft" icon={ScrollText} disabled={!selected} onClick={() => setTafsir({ surah: selected.surah, ayah: selected.ayah })} className={s.explain}>التفسير</Btn>}
        {selected && !playing && maxSpan > 1 && <Btn variant="soft" icon={ListEnd} onClick={() => start(maxSpan)} className={s.play}>لآخر السورة</Btn>}
        <Btn icon={playing ? Headphones : Play} disabled={!selected} onClick={playing ? player.open : () => start()} className={s.play}>
          {playing ? 'يُتلى الآن' : <>تشغيل الآية<span className={s.wideOnly}> المحددة</span></>}
        </Btn>
      </div>

      {tafsir && (
        <Sheet wide title="التفسير" subtitle="اختر الكتاب، وتنقل بين الآيات من الأسفل" onClose={() => setTafsir(null)}>
          <Suspense fallback={<Loader text="جاري فتح التفسير" />}><TafsirReader surah={tafsir.surah} ayah={tafsir.ayah} onChange={setTafsir} /></Suspense>
        </Sheet>
      )}
      {open && (
        <Sheet
          title="إعدادات الاستماع"
          subtitle="تُحفظ على هذا الجهاز وتُطبق عند التشغيل التالي"
          onClose={() => setOpen(false)}
          footer={<Btn block large icon={Play} disabled={!selected} onClick={() => { start(); setOpen(false); }}>{selected ? 'تشغيل الآن' : 'اختر آية أولًا'}</Btn>}
        >
          <Field label="القارئ" help="تغيير الرواية يفتح مصحفها المطبوع. «المعلم» أبطأ ومناسب للحفظ.">
            <ReciterSelect reciters={reciters} value={edition} surah={selected?.surah} onChange={onEditionChange} />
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
