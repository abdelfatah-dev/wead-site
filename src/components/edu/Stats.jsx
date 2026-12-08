import styles from './edu.module.css';

// إحصاءات مختصرة: [[label, value, hint?]]
export default function Stats({ items }) {
  return (
    <div className={styles.stats}>
      {items.map(([label, value, hint]) => (
        <div key={label} className={styles.stat}>
          <small>{label}</small>
          <strong>{value}</strong>
          {hint && <span>{hint}</span>}
        </div>
      ))}
    </div>
  );
}
