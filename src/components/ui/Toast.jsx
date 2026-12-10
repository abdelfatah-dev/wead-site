import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, MessageCircle, X, XCircle } from 'lucide-react';
import styles from './Toast.module.css';

// تنبيه قصير داخل المنصة يختفي تلقائيًا (نجاح/خطأ). يُعلن لقارئ الشاشة عبر role="status".
const ICONS = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info, message: MessageCircle };

export default function Toast({ toast, onDone, duration = 5000 }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(onDone, duration);
    return () => clearTimeout(timer);
  }, [toast, onDone, duration]);
  if (!toast) return null;
  const type = ICONS[toast.type] ? toast.type : 'success';
  const Icon = ICONS[type];
  const open = () => { toast.onClick?.(); onDone(); };
  return (
    <div className={`${styles.toast} ${styles[type]} ${toast.onClick ? styles.actionable : ''}`} role={type === 'error' ? 'alert' : 'status'} onClick={toast.onClick ? open : undefined}>
      <Icon className={styles.icon} size={21} aria-hidden="true" />
      <span className={styles.content}>{toast.title && <strong>{toast.title}</strong>}<span>{toast.text}</span></span>
      <button className={styles.close} type="button" aria-label="إغلاق الإشعار" onClick={(event) => { event.stopPropagation(); onDone(); }}><X size={17} /></button>
      <span className={styles.progress} style={{ '--toast-duration': `${duration}ms` }} aria-hidden="true" />
    </div>
  );
}
