import Select from '../ui/Select.jsx';
import { Segmented } from '../ui/Controls.jsx';
import { RIWAYAT, riwayahOf } from '../../utils/riwayat.js';
import { DEFAULT_RECITER, MUSHAF_TYPES, currentReciter, hasSurah, reciterInRiwayah, reciterInType } from './reciters.js';
import s from './ReciterSelect.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
const optionLabel = (r) => [r.name, r.note].filter(Boolean).join(' · ');

// الرواية ثم نوع المصحف (مرتل / مجود / معلم) ثم القراء المطابقون فقط، مع البحث بالاسم.
// surah (اختياري): يعرض من لديه هذه السورة فقط، مع بقاء القارئ الحالي ظاهرًا.
// onChange(id, reciter) — تغيير الرواية يغيّر ترقيم الآيات: النماذج تضبط المقطع بـfitRange.
export default function ReciterSelect({ reciters, value, name, surah, onChange }) {
  const list = reciters || [DEFAULT_RECITER];
  const current = currentReciter(list, value);
  const riwayah = riwayahOf(value);
  const inRiwayah = list.filter((r) => riwayahOf(r.id) === riwayah);
  const available = inRiwayah.filter((r) => hasSurah(r, surah));
  const type = current?.style || 'murattal';
  const shown = available.filter((r) => r.style === type);
  const types = MUSHAF_TYPES.filter((t) => inRiwayah.some((r) => r.style === t.value));
  const riwayat = RIWAYAT.filter((r) => r.value === riwayah || list.some((x) => riwayahOf(x.id) === r.value));
  const id = current?.id || value;
  const pick = (r) => r && onChange(r.id, r);
  const changeRiwayah = (next) => {
    const withSurah = list.filter((r) => hasSurah(r, surah));
    pick(reciterInRiwayah(withSurah, next, current) || reciterInRiwayah(list, next, current));
  };
  return (
    <div className={s.wrap}>
      {riwayat.length > 1 && (
        <Select aria-label="الرواية" value={riwayah} onChange={(e) => changeRiwayah(e.target.value)}>
          {riwayat.map((r) => <option key={r.value} value={r.value}>رواية {r.label}</option>)}
        </Select>
      )}
      {types.length > 1 && (
        <Segmented
          full label="نوع المصحف" value={type}
          onChange={(next) => next !== type && pick(reciterInType(available, next, current))}
          options={types.map((t) => ({ ...t, count: ar(available.filter((r) => r.style === t.value).length) }))}
        />
      )}
      <Select
        aria-label="القارئ" searchable searchPlaceholder="ابحث باسم القارئ…" value={id}
        onChange={(e) => pick(list.find((r) => r.id === e.target.value))}
      >
        {!shown.some((r) => r.id === id) && <option value={id}>{current ? `${optionLabel(current)} (السورة غير متاحة)` : name || 'القارئ المحفوظ'}</option>}
        {shown.map((r) => <option key={r.id} value={r.id}>{optionLabel(r)}</option>)}
      </Select>
    </div>
  );
}
