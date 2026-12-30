import { useId, useState } from 'react';
import { SURAHS, ayahCount, isWholeSurah, spansSurahs, wholeSurah } from '../../utils/quran.js';
import styles from './edu.module.css';
import Select from '../ui/Select.jsx';

const toNumber = (value) => (value === '' ? '' : Number(value));
const surahOptions = SURAHS.map(([name], index) => <option key={name} value={index + 1}>{index + 1}. {name}</option>);

// اختيار مقطع: السورة كاملة تلقائيًا، وتحديد الآيات اختياري. allowSpan: من سورة لسورة (المراجعة البعيدة)
export default function PortionInput({ value, onChange, disabled = false, label = 'المقطع', allowSpan = false, allowMore = false }) {
  const extra = value?.extra || [];
  if (!allowMore) return <RangeInput value={value} onChange={onChange} disabled={disabled} label={label} allowSpan={allowSpan} />;
  // المقاطع المتفرقة: كل مقطع إضافي زي اللي فوقه
  const setExtra = (list) => onChange({ ...value, extra: list });
  return (
    <>
      <RangeInput value={value} disabled={disabled} label={label} allowSpan={allowSpan}
        onChange={(next) => onChange(next ? { ...next, extra } : null)} />
      {extra.map((item, index) => (
        <div key={index} className={styles.extraRange}>
          <RangeInput value={item} disabled={disabled} label={`${label} (مقطع ${index + 2})`} allowSpan={allowSpan}
            onChange={(next) => setExtra(extra.map((old, i) => (i === index ? next || { surah: '' } : old)))} />
          <button type="button" className={styles.rangeToggle} onClick={() => setExtra(extra.filter((_, i) => i !== index))}>حذف المقطع</button>
        </div>
      ))}
      {value?.surah && !disabled && extra.length < 10 && (
        <button type="button" className={styles.rangeToggle} onClick={() => setExtra([...extra, { surah: '' }])}>+ إضافة سورة أو نطاق</button>
      )}
    </>
  );
}

function RangeInput({ value, onChange, disabled, label, allowSpan }) {
  const id = useId();
  const portion = value || { surah: '', fromAyah: '', toAyah: '' };
  const max = ayahCount(Number(portion.surah)) || 286;
  const span = spansSurahs(portion);
  const [opened, setOpened] = useState(false);
  const ranged = !span && Boolean(portion.surah) && (opened || !isWholeSurah(portion));

  const set = (patch) => onChange({ ...portion, ...patch });
  const pick = (surah, toSurah) => {
    const [first, last] = toSurah && toSurah < surah ? [toSurah, surah] : [surah, toSurah];
    const whole = wholeSurah(first);
    return last && last > first
      ? { ...portion, ...whole, toSurah: last, toAyah: ayahCount(last) }
      : { ...portion, ...whole, toSurah: undefined };
  };
  const onSurah = (event) => {
    const surah = toNumber(event.target.value);
    setOpened(false);
    onChange(surah ? pick(surah) : null);
  };

  return (
    <div role="group" aria-label={label}>
      <div className={styles.portion}>
        <label htmlFor={`${id}-s`}>
          {span ? 'من سورة' : 'السورة'}
          <Select id={`${id}-s`} value={portion.surah ?? ''} onChange={onSurah} disabled={disabled}>
            <option value="">اختر السورة</option>
            {surahOptions}
          </Select>
        </label>
        {allowSpan && portion.surah && !ranged && (
          <label htmlFor={`${id}-e`}>
            إلى سورة
            <Select id={`${id}-e`} value={portion.toSurah || portion.surah} onChange={(event) => onChange(pick(Number(portion.surah), Number(event.target.value)))} disabled={disabled}>
              {surahOptions}
            </Select>
          </label>
        )}
        {ranged && (
          <>
            <label htmlFor={`${id}-f`}>
              من آية
              <input id={`${id}-f`} type="number" inputMode="numeric" min={1} max={max} value={portion.fromAyah ?? ''} disabled={disabled}
                onChange={(event) => set({ fromAyah: toNumber(event.target.value) })} />
            </label>
            <label htmlFor={`${id}-t`}>
              إلى آية
              <input id={`${id}-t`} type="number" inputMode="numeric" min={1} max={max} value={portion.toAyah ?? ''} disabled={disabled}
                onChange={(event) => set({ toAyah: toNumber(event.target.value) })} />
            </label>
          </>
        )}
      </div>
      {portion.surah && !span && !disabled && (
        <button type="button" className={styles.rangeToggle}
          onClick={() => { setOpened(!ranged); if (ranged) onChange(pick(Number(portion.surah))); }}>
          {ranged ? 'السورة كاملة' : 'حدّد من آية لآية'}
        </button>
      )}
    </div>
  );
}
