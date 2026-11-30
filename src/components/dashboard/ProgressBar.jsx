import styles from './ProgressBar.module.css';

export default function ProgressBar({ value, label }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={styles.track} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={styles.fill} style={{ width: `${v}%` }} />
    </div>
  );
}