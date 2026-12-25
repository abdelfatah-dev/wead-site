import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Headphones, Share2 } from 'lucide-react';
import Select from '../../../../components/ui/Select.jsx';
import { Btn, Field, Stepper } from '../../../../components/ui/Controls.jsx';
import TafsirReader from '../../../../components/tafsir/TafsirReader.jsx';
import { SURAHS, ayahCount, pageOf, surahName } from '../../../../components/quran/quranIndex.js';
import { DEFAULT_RECITER, currentReciter, hasSurah, reciterLabel, useReciters } from '../../../../components/quran/reciters.js';
import { riwayahOf } from '../../../../utils/riwayat.js';
import { useAudioPlayer } from '../../../../context/AudioPlayerContext.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { read, write } from '../serviceData.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
const valid = (surah, ayah) => Number.isInteger(surah) && surah >= 1 && surah <= 114 && Number.isInteger(ayah) && ayah >= 1 && ayah <= ayahCount(surah);

// رابط مباشر: /services/tafsir?surah=2&ayah=255&book=saadi
export default function TafsirService() {
  const player = useAudioPlayer();
  const reciters = useReciters();
  const [params, setParams] = useSearchParams();
  const [pos, setPos] = useState(() => {
    const linked = { surah: Number(params.get('surah')), ayah: Number(params.get('ayah') || 1) };
    if (valid(linked.surah, linked.ayah)) return linked;
    const saved = read('tafsir-position', null);
    return valid(saved?.surah, saved?.ayah) ? saved : { surah: 1, ayah: 1 };
  });
  const [book] = useState(() => params.get('book'));
  const go = (next) => {
    if (!valid(next.surah, next.ayah)) return;
    setPos(next);
    write('tafsir-position', next);
    setParams((p) => { const q = new URLSearchParams(p); q.set('surah', next.surah); q.set('ayah', next.ayah); return q; }, { replace: true, preventScrollReset: true });
  };
  const share = () => {
    const url = new URL(window.location.href);
    navigator.share?.({ title: `تفسير سورة ${surahName(pos.surah)} · الآية ${ar(pos.ayah)} — واعد`, url: url.toString() }).catch(() => {});
  };
  // القارئ المحفوظ لو بحفص (ترقيم التفسير) ولديه السورة، وإلا القارئ الافتراضي
  const saved = currentReciter(reciters, read('reciter', DEFAULT_RECITER.id));
  const reciter = saved && riwayahOf(saved.id) === 'hafs' && hasSurah(saved, pos.surah) ? saved : DEFAULT_RECITER;
  const listen = () => player.play({ edition: reciter.id, reciterName: reciterLabel(reciter), surah: pos.surah, ayah: pos.ayah, toAyah: pos.ayah, repeats: 1 });

  return (
    <>
      <ServiceHead kind="tafsir" />
      <div className={`${h.container} ${t.tafsir}`}>
        <aside className={`${t.panel} ${t.tafsirPick}`} aria-label="اختيار الآية">
          <Field label="السورة">
            <Select aria-label="السورة" searchable searchPlaceholder="ابحث باسم السورة…" value={pos.surah} onChange={(e) => go({ surah: Number(e.target.value), ayah: 1 })}>
              {SURAHS.map((x, i) => <option key={x[0]} value={i + 1}>{ar(i + 1)}. {x[0]} — {ar(x[1])} آية</option>)}
            </Select>
          </Field>
          <Field label="الآية"><Stepper label="الآية" min={1} max={ayahCount(pos.surah)} value={pos.ayah} onChange={(v) => go({ surah: pos.surah, ayah: Number(v) })} /></Field>
          <div className={t.tafsirLinks}>
            <Btn variant="soft" icon={Headphones} onClick={listen}>استمع للآية</Btn>
            <Btn variant="outline" as={Link} to={`/services/quran?page=${pageOf(pos.surah, pos.ayah)}`} icon={BookOpen}>افتح في المصحف</Btn>
            {typeof navigator !== 'undefined' && navigator.share && <Btn variant="outline" icon={Share2} onClick={share}>مشاركة</Btn>}
          </div>
        </aside>
        <section className={t.panel} aria-label="التفسير">
          <TafsirReader surah={pos.surah} ayah={pos.ayah} onChange={go} initialBook={book} onBookChange={(id) => setParams((p) => { const q = new URLSearchParams(p); q.set('surah', pos.surah); q.set('ayah', pos.ayah); q.set('book', id); return q; }, { replace: true, preventScrollReset: true })} />
        </section>
        <p className={`${t.note} ${t.tafsirNote}`}>نصوص التفاسير منقولة كما هي من <a href="https://github.com/spa5k/tafsir_api" target="_blank" rel="noopener noreferrer">Tafsir API</a> و<a href="https://alquran.cloud" target="_blank" rel="noopener noreferrer">AlQuran Cloud</a> و<a href="https://quran.com" target="_blank" rel="noopener noreferrer">Quran.com</a>، ونص الآية من <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer">Tanzil</a>. في مسائل الأحكام ارجع لأهل العلم.</p>
      </div>
    </>
  );
}
