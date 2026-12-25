import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, BookmarkPlus, Moon, Share2, Sun, Trash2 } from 'lucide-react';
import MushafViewer from '../../../../components/quran/MushafViewer.jsx';
import AyahPlayBar from '../../../../components/quran/AyahPlayBar.jsx';
import { surahName } from '../../../../components/quran/quranIndex.js';
import { pageOf } from '../../../../components/quran/riwayatIndex.js';
import { riwayahInfo, riwayahOf } from '../../../../utils/riwayat.js';
import { IconButton, Sheet } from '../../../../components/ui/Controls.jsx';
import { DEFAULT_RECITER, useMushafEdition } from '../../../../components/quran/reciters.js';
import { useAudioPlayer } from '../../../../context/AudioPlayerContext.jsx';
import { useDialogs } from '../../../../components/dashboard/DialogProvider.jsx';
import ServiceHead from '../ServiceHead.jsx';
import KhatmaBar from './KhatmaBar.jsx';
import { read, write } from '../serviceData.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
// المواضع والعلامات المحفوظة قبل إضافة الروايات بترقيم حفص
const riwayahIn = (x) => x?.riwayah || 'hafs';
const sameAyah = (x, y) => x.surah === y.surah && x.ayah === y.ayah && riwayahIn(x) === riwayahIn(y);

export default function QuranService() {
  const player = useAudioPlayer();
  const { toast } = useDialogs();
  const [params] = useSearchParams();
  const [pos, setPos] = useState(() => {
    const page = Number(params.get('page'));
    return Number.isInteger(page) && page >= 1 && page <= 604 ? { page } : read('quran-position', { page: 1 });
  });
  const [edition, setEdition] = useMushafEdition(() => read('reciter', DEFAULT_RECITER.id), player.track);
  const riwayah = riwayahOf(edition);
  // التحديد يخص الرواية التي حُدد فيها (الترقيم يختلف)
  const [picked, setSelected] = useState(pos.surah ? { surah: pos.surah, ayah: pos.ayah, riwayah: riwayahIn(pos) } : null);
  const selected = picked && riwayahIn(picked) === riwayah ? picked : null;
  const [night, setNight] = useState(() => read('quran-night', false));
  const [marks, setMarks] = useState(() => read('quran-marks', []));
  const [showMarks, setShowMarks] = useState(false);

  const select = (x) => {
    setSelected({ surah: x.surah, ayah: x.ayah, riwayah });
    const p = { page: x.page, surah: x.surah, ayah: x.ayah, riwayah };
    setPos(p);
    write('quran-position', p);
  };
  const saveMark = () => {
    if (!selected) return;
    const n = { ...selected, page: pageOf(selected.surah, selected.ayah, riwayah) };
    const v = [...marks.filter((x) => !sameAyah(x, n)), n];
    setMarks(v);
    write('quran-marks', v);
    toast(`حُفظت علامة عند سورة ${surahName(n.surah)} · الآية ${ar(n.ayah)}`);
  };
  const removeMark = (m) => {
    const v = marks.filter((x) => !sameAyah(x, m));
    setMarks(v);
    write('quran-marks', v);
  };
  const share = () => {
    const url = new URL(window.location.href);
    url.search = selected ? `?page=${pageOf(selected.surah, selected.ayah, riwayah)}` : `?page=${pos.page}`;
    navigator.share?.({ title: selected ? `سورة ${surahName(selected.surah)} · الآية ${ar(selected.ayah)}` : 'المصحف الإلكتروني — واعد', url: url.toString() }).catch(() => {});
  };

  return (
    <>
      <ServiceHead kind="quran" />
      <div className={`${h.container} ${t.stack}`}>
        <AyahPlayBar selected={selected} edition={edition} onEditionChange={(v) => { setEdition(v); write('reciter', v); }}>
          <IconButton icon={night ? Sun : Moon} label={night ? 'الوضع العادي' : 'الوضع الليلي'} aria-pressed={night} onClick={() => { setNight(!night); write('quran-night', !night); }} />
          <IconButton icon={BookmarkPlus} label="حفظ علامة عند الآية المحددة" disabled={!selected} onClick={saveMark} />
          <IconButton icon={Bookmark} label={`العلامات المحفوظة (${marks.length})`} onClick={() => setShowMarks(true)} />
          {typeof navigator !== 'undefined' && navigator.share && <IconButton icon={Share2} label="مشاركة" onClick={share} />}
        </AyahPlayBar>
        <KhatmaBar page={pos.page} />
        <div className={night ? t.night : undefined}>
          <MushafViewer
            page={pos.page}
            riwayah={riwayah}
            selectedAyah={selected}
            playing={player.track}
            onAyahSelect={select}
            onPageChange={(page) => { setPos((x) => ({ ...x, page })); write('quran-position', { ...pos, page }); }}
          />
        </div>
        <p className={t.note}>صفحات مصحف المدينة النبوية برواية {riwayahInfo(riwayah).label} من مجمع الملك فهد لطباعة المصحف الشريف، دون أي تعديل على الرسم.</p>
      </div>

      {showMarks && (
        <Sheet title="العلامات المحفوظة" subtitle="محفوظة على هذا الجهاز فقط" onClose={() => setShowMarks(false)}>
          {marks.length ? (
            <ul className={t.markList}>
              {marks.map((m) => (
                <li key={`${riwayahIn(m)}:${m.surah}:${m.ayah}`}>
                  <button type="button" className={t.markOpen} onClick={() => { setPos({ page: m.page || pageOf(m.surah, m.ayah), surah: m.surah, ayah: m.ayah, riwayah: riwayahIn(m) }); setSelected({ surah: m.surah, ayah: m.ayah, riwayah: riwayahIn(m) }); setShowMarks(false); }}>
                    <Bookmark size={18} aria-hidden="true" />
                    <span><strong>سورة {surahName(m.surah)} · الآية {ar(m.ayah)}</strong><small>صفحة {ar(m.page || pageOf(m.surah, m.ayah))}{riwayahIn(m) !== 'hafs' && ` · رواية ${riwayahInfo(m.riwayah).short}`}</small></span>
                  </button>
                  <IconButton icon={Trash2} label="حذف العلامة" variant="ghost" onClick={() => removeMark(m)} />
                </li>
              ))}
            </ul>
          ) : (
            <div className={t.empty}><Bookmark size={28} aria-hidden="true" /><p>لا توجد علامات بعد. حدّد آية ثم اضغط زر حفظ العلامة.</p></div>
          )}
        </Sheet>
      )}
    </>
  );
}
