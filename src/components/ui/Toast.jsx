import { useEffect } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import styles from './Toast.module.css';

// تنبيه قصير داخل المنصة يختفي تلقائيًا (نجاح/خطأ). يُعلن لقارئ الشاشة عبر role="status".
export default function Toast({ toast, onDone, duration = 3000 }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(onDone, duration);
    return () => clearTimeout(timer);
  }, [toast, onDone, duration]);
  if (!toast) return null;
  const Icon = toast.type === 'error' ? XCircle : CheckCircle2;
  return (
    <div className={`${styles.toast} ${toast.type === 'error' ? styles.error : ''}`} role={toast.type === 'error' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <span>{toast.text}</span>
    </div>
  );
}
