import { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal from './Modal.jsx';
import styles from './ConfirmDialog.module.css';

// نافذة تأكيد داخلية بهوية واعد (بديل window.confirm). أثناء التنفيذ لا تُغلق بالخلفية أو Escape.
export default function ConfirmDialog({ title, description, confirmLabel, cancelLabel = 'إلغاء', busy = false, busyLabel = 'جاري الحذف...', error = '', onConfirm, onCancel, tone = 'danger' }) {
  const cancelRef = useRef(null);
  const boxRef = useRef(null);

  // التركيز على "إلغاء" (الخيار الآمن) بعد أن يضع Modal التركيز على النافذة
  useEffect(() => {
    const id = requestAnimationFrame(() => cancelRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, []);

  // Tab يدور داخل النافذة فقط
  const onKeyDown = (event) => {
    if (event.key !== 'Tab') return;
    const items = [...(boxRef.current?.closest('[role="dialog"]')?.querySelectorAll('button:not([disabled])') || [])];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };

  return (
    <Modal title={title} size="sm" onClose={() => { if (!busy) onCancel(); }}>
      <div ref={boxRef} className={styles.box} onKeyDown={onKeyDown}>
        <div className={styles.message}>
          <span className={`${styles.icon} ${tone === 'danger' ? styles.danger : ''}`} aria-hidden="true"><AlertTriangle size={20} /></span>
          <p>{description}</p>
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.actions}>
          <button ref={cancelRef} type="button" className={styles.cancel} onClick={onCancel} disabled={busy}>{cancelLabel}</button>
          <button type="button" className={`${styles.confirm} ${tone === 'danger' ? styles.confirmDanger : ''}`} onClick={onConfirm} disabled={busy} aria-busy={busy}>
            {busy && <span className={styles.spinner} aria-hidden="true" />}
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
