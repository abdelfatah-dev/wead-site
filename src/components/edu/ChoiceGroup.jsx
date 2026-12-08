import styles from './edu.module.css';

// أزرار اختيار واحد كبيرة وسهلة على الهاتف (aria-pressed)
export default function ChoiceGroup({ options, value, onChange, tones = {}, label, disabled = false, compact = false, allowClear = false }) {
  return (
    <div
      className={`${styles.choices} ${compact ? styles.compact : ''}`}
      style={{ '--count': options.length }}
      role="group"
      aria-label={label}
    >
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          className={`${styles.choice} ${styles[tones[key] || 'info']}`}
          aria-pressed={value === key}
          disabled={disabled}
          onClick={() => onChange(allowClear && value === key ? null : key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
