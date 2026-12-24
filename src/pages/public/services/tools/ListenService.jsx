import { useEffect, useRef, useState } from 'react';
import { Headphones, ListMusic, Play, Repeat } from 'lucide-react';
import Select from '../../../../components/ui/Select.jsx';
import { Btn, Field, Stepper } from '../../../../components/ui/Controls.jsx';
import { ayahCountIn, fitRange, riwayahOf } from '../../../../utils/riwayat.js';
import { SURAHS, surahName } from '../../../../components/quran/quranIndex.js';
import { useAudioPlayer } from '../../../../context/AudioPlayerContext.jsx';
import MushafViewer from '../../../../components/quran/MushafViewer.jsx';
import ReciterSelect from '../../../../components/quran/ReciterSelect.jsx';
import { DEFAULT_RECITER, currentReciter, reciterLabel, useReciters } from '../../../../components/quran/reciters.js';
import ServiceHead from '../ServiceHead.jsx';
import { read, write } from '../serviceData.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);

export default function ListenService() {
  const player = useAudioPlayer();
  const reciters = useReciters();
  const [edition, setEdition] = useState(() => read('reciter', DEFAULT_RECITER.id));
  const [surah, setSurah] = useState(1);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(7);
  const [repeat, setRepeat] = useState(1);
  const countOf = (n) => ayahCountIn(riwayahOf(edition), n);
  const count = countOf(surah);
  const reciter = currentReciter(reciters, edition);
  const name = reciter ? reciterLabel(reciter) : '…';
  const start = () => player.play({ edition: reciter?.id || edition, surah, ayah: Number(from) || 1, toAyah: Number(to) || from, repeats: repeat, reciterName: name });
  const now = player.track;
  // بعد التشغيل من هذه الصفحة: إظهار المصحف حيث تُظلل الآية
  const mushafRef = useRef(null);
  const [opened] = useState(now?.session);
  const session = now?.session;
  useEffect(() => {
    if (session && session !== opened && mushafRef.current?.getBoundingClientRect().top > window.innerHeight * 0.6) mushafRef.current.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [session, opened]);

  return (
    <>
      <ServiceHead kind="listen" />
      <div className={`${h.container} ${t.split}`}>
        <section className={t.panel} aria-labelledby="listen-setup">
          <h2 id="listen-setup" className={t.panelTitle}>اختر المقطع</h2>
          <Field label="القارئ" help={reciters ? 'اختر الرواية ونوع المصحف ثم القارئ. «المعلم» أبطأ ومناسب للحفظ.' : 'جاري تحميل القراء…'}>
            <ReciterSelect reciters={reciters} value={edition} surah={surah} onChange={(v) => { const next = fitRange({ surah, fromAyah: from, toAyah: to }, edition, v); setFrom(next.fromAyah); setTo(next.toAyah); setEdition(v); write('reciter', v); }} />
          </Field>
          <Field label="السورة">
            <Select aria-label="السورة" searchable value={surah} onChange={(e) => { const n = Number(e.target.value); setSurah(n); setFrom(1); setTo(countOf(n)); }} searchPlaceholder="ابحث باسم السورة…">
              {SURAHS.map((x, i) => <option value={i + 1} key={x[0]}>{ar(i + 1)}. {x[0]} — {ar(countOf(i + 1))} آية</option>)}
            </Select>
          </Field>
          <div className={t.trio}>
            <Field label="من الآية"><Stepper label="من الآية" min={1} max={count} value={from} onChange={(v) => { setFrom(v); if (Number(v) > Number(to)) setTo(v); }} /></Field>
            <Field label="إلى الآية"><Stepper label="إلى الآية" min={Number(from) || 1} max={count} value={to} onChange={setTo} /></Field>
            <Field label="التكرار"><Stepper label="مرات التكرار" min={1} max={100} value={repeat} onChange={setRepeat} /></Field>
          </div>
          <Btn large block icon={Play} onClick={start}>تشغيل المقطع</Btn>
          <p className={t.hint}>التلاوات من mp3quran.net، وتظهر الآية مظللة في المصحف أثناء التلاوة، ويستمر المشغل أثناء تنقلك بين خدمات واعد.</p>
        </section>

        <aside className={`${t.panel} ${t.nowCard}`} aria-label="ملخص المقطع">
          <span className={t.nowIcon} aria-hidden="true"><Headphones size={30} /></span>
          {now ? (
            <>
              <p className={t.kicker}>{player.status === 'playing' ? 'يُتلى الآن' : player.status === 'loading' ? 'جاري التحميل' : player.status === 'error' ? 'تعذر التحميل' : 'متوقف مؤقتًا'}</p>
              <h2>سورة {surahName(now.surah)}</h2>
              <p>الآية {ar(now.ayah)} من المقطع {ar(now.fromAyah)}–{ar(now.toAyah)} · {now.reciterName}</p>
              <div className={t.nowActions}>
                <Btn variant="soft" icon={ListMusic} onClick={player.open}>المشغل الكامل</Btn>
              </div>
            </>
          ) : (
            <>
              <p className={t.kicker}>جاهز للتشغيل</p>
              <h2>سورة {surahName(surah)}</h2>
              <p>من الآية {ar(Number(from) || 1)} إلى {ar(Number(to) || 1)} · {name}</p>
              <ul className={t.facts}>
                <li><ListMusic size={16} aria-hidden="true" />{ar(Math.max(1, (Number(to) || 1) - (Number(from) || 1) + 1))} آية في قائمة التشغيل</li>
                <li><Repeat size={16} aria-hidden="true" />{repeat > 1 ? `يتكرر المقطع ${ar(repeat)} مرات` : 'دون تكرار'}</li>
              </ul>
            </>
          )}
        </aside>
        {now && (
          <section ref={mushafRef} className={t.listenMushaf} aria-label="متابعة التلاوة في المصحف">
            <MushafViewer
              key={riwayahOf(now.edition)}
              riwayah={riwayahOf(now.edition)}
              playing={now}
              onAyahSelect={(x) => player.play({ edition: now.edition, reciterName: now.reciterName, surah: x.surah, ayah: x.ayah, toAyah: x.surah === now.surah && x.ayah <= now.toAyah ? now.toAyah : ayahCountIn(riwayahOf(now.edition), x.surah), repeats: 1 })}
            />
          </section>
        )}
      </div>
    </>
  );
}
