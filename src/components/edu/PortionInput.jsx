import { useId } from 'react';
import { SURAHS, ayahCount } from '../../utils/quran.js';
import styles from './edu.module.css';
import Select from '../ui/Select.jsx';

const toNumber = (value) => (value === '' ? '' : Number(value));

// اختيار مقطع: السورة ثم من آية إلى آية (الحدود حسب عدد آيات السورة)
export default function PortionInput({ value, onChange, disabled = false, label = 'المقطع' }) {
  const id = useId();
  const portion = value || { surah: '', fromAyah: '', toAyah: '' };
  const max = ayahCount(Number(portion.surah)) || 286;

  const set = (patch) => onChange({ ...portion, ...patch });
  const onSurah = (event) => {
    const surah = toNumber(event.target.value);
    // سورة جديدة: نبدأ من أولها
    onChange(surah ? { surah, fromAyah: 1, toAyah: Math.min(ayahCount(surah), 5) } : null);
  };

  return (
    <div className={styles.portion} role="group" aria-label={label}>
      <label htmlFor={`${id}-s`}>
        السورة
        <Select id={`${id}-s`} value={portion.surah ?? ''} onChange={onSurah} disabled={disabled}>
          <option value="">اختر السورة</option>
          {SURAHS.map(([name], index) => <option key={name} value={index + 1}>{index + 1}. {name}</option>)}
        </Select>
      </label>
      <label htmlFor={`${id}-f`}>
        من آية
        <input id={`${id}-f`} type="number" inputMode="numeric" min={1} max={max} value={portion.fromAyah ?? ''} disabled={disabled || !portion.surah}
          onChange={(event) => set({ fromAyah: toNumber(event.target.value) })} />
      </label>
      <label htmlFor={`${id}-t`}>
        إلى آية
        <input id={`${id}-t`} type="number" inputMode="numeric" min={1} max={max} value={portion.toAyah ?? ''} disabled={disabled || !portion.surah}
          onChange={(event) => set({ toAyah: toNumber(event.target.value) })} />
      </label>
    </div>
  );
}
