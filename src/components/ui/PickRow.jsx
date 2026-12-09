import styles from './PickRow.module.css';

// صف اختيار طالب: الصف كله label (ضغطة في أي مكان تحدد)، والـcheckbox الأصلي هو عنصر لوحة المفاتيح وقارئ الشاشة
export default function PickRow({ checked, onChange, title, meta, disabled = false }) {
  return (
    <label className={`${styles.row} ${checked ? styles.checked : ''} ${disabled ? styles.disabled : ''}`}>
      <input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} />
      <span className={styles.text}>
        <strong className={styles.title}>{title}</strong>
        {meta && <small className={styles.meta}>{meta}</small>}
      </span>
    </label>
  );
}

export function PickList({ children, label }) {
  return <div className={styles.list} role="group" aria-label={label}>{children}</div>;
}
