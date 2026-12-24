import Select from '../ui/Select.jsx';
import { DEFAULT_RECITER, currentReciter, hasSurah, reciterLabel } from './reciters.js';

// اختيار القارئ بالبحث. surah (اختياري): يعرض من سجّل هذه السورة فقط، مع بقاء القارئ الحالي ظاهرًا.
// onChange(id, reciter)
export default function ReciterSelect({ reciters, value, name, surah, onChange }) {
  const list = reciters || [DEFAULT_RECITER];
  const current = currentReciter(list, value);
  const shown = list.filter((r) => hasSurah(r, surah));
  const id = current?.id || value;
  return (
    <Select
      aria-label="القارئ" searchable searchPlaceholder="ابحث باسم القارئ…" value={id}
      onChange={(e) => onChange(e.target.value, list.find((r) => r.id === e.target.value))}
    >
      {!shown.some((r) => r.id === id) && <option value={id}>{current ? `${reciterLabel(current)} (لم يسجل هذه السورة)` : name || 'القارئ المحفوظ'}</option>}
      {shown.map((r) => <option key={r.id} value={r.id}>{reciterLabel(r)}</option>)}
    </Select>
  );
}
