import Select from '../ui/Select.jsx';
import { Segmented } from '../ui/Controls.jsx';
import { DEFAULT_RECITER, MUSHAF_TYPES, currentReciter, hasSurah, reciterInType } from './reciters.js';
import s from './ReciterSelect.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
const optionLabel = (r) => [r.name, r.note].filter(Boolean).join(' · ');

// نوع المصحف (مرتل / مجود / معلم) ثم قراء هذا النوع فقط، مع البحث بالاسم.
// surah (اختياري): يعرض من سجّل هذه السورة فقط، مع بقاء القارئ الحالي ظاهرًا.
// onChange(id, reciter)
export default function ReciterSelect({ reciters, value, name, surah, onChange }) {
  const list = reciters || [DEFAULT_RECITER];
  const current = currentReciter(list, value);
  const available = list.filter((r) => hasSurah(r, surah));
  const type = current?.style || 'murattal';
  const shown = available.filter((r) => r.style === type);
  const id = current?.id || value;
  const pick = (r) => r && onChange(r.id, r);
  return (
    <div className={s.wrap}>
      {reciters?.length > 1 && (
        <Segmented
          full label="نوع المصحف" value={type}
          onChange={(next) => next !== type && pick(reciterInType(available, next, current))}
          options={MUSHAF_TYPES.map((t) => ({ ...t, count: ar(available.filter((r) => r.style === t.value).length) }))}
        />
      )}
      <Select
        aria-label="القارئ" searchable searchPlaceholder="ابحث باسم القارئ…" value={id}
        onChange={(e) => pick(list.find((r) => r.id === e.target.value))}
      >
        {!shown.some((r) => r.id === id) && <option value={id}>{current ? `${optionLabel(current)} (لم يسجل هذه السورة)` : name || 'القارئ المحفوظ'}</option>}
        {shown.map((r) => <option key={r.id} value={r.id}>{optionLabel(r)}</option>)}
      </Select>
    </div>
  );
}
