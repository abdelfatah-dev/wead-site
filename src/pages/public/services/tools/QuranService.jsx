import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, BookmarkPlus, Moon, Share2, Sun, Trash2 } from 'lucide-react';
import MushafViewer from '../../../../components/quran/MushafViewer.jsx';
import AyahPlayBar from '../../../../components/quran/AyahPlayBar.jsx';
import { pageOf, surahName } from '../../../../components/quran/quranIndex.js';
import { IconButton, Sheet } from '../../../../components/ui/Controls.jsx';
import { DEFAULT_RECITER } from '../../../../components/quran/reciters.js';
import { useAudioPlayer } from '../../../../context/AudioPlayerContext.jsx';
import { useDialogs } from '../../../../components/dashboard/DialogProvider.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { read, write } from '../serviceData.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);

export default function QuranService() {
  const player = useAudioPlayer();
  const { toast } = useDialogs();
  const [params] = useSearchParams();
  const [pos, setPos] = useState(() => {
    const page = Number(params.get('page'));
    return Number.isInteger(page) && page >= 1 && page <= 604 ? { page } : read('quran-position', { page: 1 });
  });
  const [selected, setSelected] = useState(pos.surah ? { surah: pos.surah, ayah: pos.ayah } : null);
  const [night, setNight] = useState(() => read('quran-night', false));
  const [marks, setMarks] = useState(() => read('quran-marks', []));
  const [edition, setEdition] = useState(() => read('reciter', DEFAULT_RECITER.id));
  const [showMarks, setShowMarks] = useState(false);

  const select = (x) => {
    setSelected({ surah: x.surah, ayah: x.ayah });
    const p = { page: x.page, surah: x.surah, ayah: x.ayah };
    setPos(p);
    write('quran-position', p);
  };
  const saveMark = () => {
    if (!selected) return;
    const n = { ...selected, page: pageOf(selected.surah, selected.ayah) };
    const v = [...marks.filter((x) => x.surah !== n.surah || x.ayah !== n.ayah), n];
    setMarks(v);
    write('quran-marks', v);
    toast(`حُفظت علامة عند سورة ${surahName(n.surah)} · الآية ${ar(n.ayah)}`);
  };
  const removeMark = (m) => {
    const v = marks.filter((x) => x.surah !== m.surah || x.ayah !== m.ayah);
    setMarks(v);
    write('quran-marks', v);
  };
  const share = () => {
    const url = new URL(window.location.href);
    url.search = selected ? `?page=${pageOf(selected.surah, selected.ayah)}` : `?page=${pos.page}`;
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
        <div className={night ? t.night : undefined}>
          <MushafViewer
            page={pos.page}
            selectedAyah={selected}
            playing={player.track}
            onAyahSelect={select}
            onPageChange={(page) => { setPos((x) => ({ ...x, page })); write('quran-position', { ...pos, page }); }}
          />
        </div>
        <p className={t.note}>صفحات مصحف المدينة النبوية برواية حفص من مجمع الملك فهد لطباعة المصحف الشريف، دون أي تعديل على الرسم.</p>
      </div>

      {showMarks && (
        <Sheet title="العلامات المحفوظة" subtitle="محفوظة على هذا الجهاز فقط" onClose={() => setShowMarks(false)}>
          {marks.length ? (
            <ul className={t.markList}>
              {marks.map((m) => (
                <li key={`${m.surah}:${m.ayah}`}>
                  <button type="button" className={t.markOpen} onClick={() => { setPos({ page: m.page || pageOf(m.surah, m.ayah), surah: m.surah, ayah: m.ayah }); setSelected({ surah: m.surah, ayah: m.ayah }); setShowMarks(false); }}>
                    <Bookmark size={18} aria-hidden="true" />
                    <span><strong>سورة {surahName(m.surah)} · الآية {ar(m.ayah)}</strong><small>صفحة {ar(m.page || pageOf(m.surah, m.ayah))}</small></span>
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
