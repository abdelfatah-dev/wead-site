import { forwardRef, useId } from 'react';
import styles from './TextField.module.css';

/**
 * حقل إدخال عام: تسمية + أيقونة + رسالة خطأ.
 * labelExtra: عنصر يظهر في نفس سطر التسمية (مثل رابط "نسيت كلمة المرور؟")
 * endAction: عنصر في نهاية الحقل (مثل زر إظهار كلمة المرور)
 * hint: نص مساعد ثابت تحت الحقل
 */
const TextField = forwardRef(function TextField(
  { label, icon: Icon, error, hint, labelExtra, endAction, ...inputProps },
  ref
) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        {labelExtra}
      </div>

      <div className={`${styles.control} ${error ? styles.invalid : ''}`}>
        {Icon && <Icon className={styles.icon} size={18} aria-hidden="true" />}
        <input
          ref={ref}
          id={id}
          className={styles.input}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy}
          {...inputProps}
        />
        {endAction}
      </div>

      {hint && !error && <p id={hintId} className={styles.hint}>{hint}</p>}

      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
});

export default TextField;