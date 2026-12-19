import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, MessageCircle, X, XCircle } from 'lucide-react';
import styles from './Toast.module.css';

// تنبيه قصير داخل المنصة يختفي تلقائيًا (نجاح/خطأ). يُعلن لقارئ الشاشة عبر role="status".
const ICONS = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info, message: MessageCircle };

export default function Toast({ toast, onDone, duration = 5000 }) {
  const [pauseState, setPauseState] = useState({ toast: null, paused: false });
  const remaining = useRef(duration);
  const paused = pauseState.toast === toast && pauseState.paused;

  useEffect(() => {
    remaining.current = duration;
  }, [toast, duration]);

  useEffect(() => {
    if (!toast || paused) return undefined;
    const started = Date.now();
    const timer = setTimeout(onDone, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - started));
    };
  }, [toast, onDone, paused]);
  if (!toast) return null;
  const type = ICONS[toast.type] ? toast.type : 'success';
  const Icon = ICONS[type];
  const open = () => { toast.onClick?.(); onDone(); };
  return (
    <div
      className={`${styles.toast} ${styles[type]} ${toast.onClick ? styles.actionable : ''} ${paused ? styles.paused : ''}`}
      data-print="hide"
      role={type === 'error' ? 'alert' : 'status'}
      onClick={toast.onClick ? open : undefined}
      onPointerEnter={() => setPauseState({ toast, paused: true })}
      onPointerLeave={() => setPauseState({ toast, paused: false })}
      onPointerDown={() => setPauseState({ toast, paused: true })}
      onPointerUp={() => setPauseState({ toast, paused: false })}
      onFocusCapture={() => setPauseState({ toast, paused: true })}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPauseState({ toast, paused: false }); }}
    >
      <Icon className={styles.icon} size={21} aria-hidden="true" />
      <span className={styles.content}>{toast.title && <strong>{toast.title}</strong>}<span>{toast.text}</span></span>
      <button className={styles.close} type="button" aria-label="إغلاق الإشعار" onClick={(event) => { event.stopPropagation(); onDone(); }}><X size={17} /></button>
      <span className={styles.progress} style={{ '--toast-duration': `${duration}ms` }} aria-hidden="true" />
    </div>
  );
}
