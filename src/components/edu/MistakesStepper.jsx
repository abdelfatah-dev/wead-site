import { Minus, Plus } from 'lucide-react';
import styles from './edu.module.css';

export default function MistakesStepper({ value, onChange, disabled = false, label = 'عدد الأخطاء', max = 99 }) {
  const current = Number.isInteger(value) ? value : 0;
  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(0, current - 1))} disabled={disabled || current === 0} aria-label="إنقاص">
        <Minus size={16} aria-hidden="true" />
      </button>
      <output aria-live="polite">{current}</output>
      <button type="button" onClick={() => onChange(Math.min(max, current + 1))} disabled={disabled || current >= max} aria-label="زيادة">
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
