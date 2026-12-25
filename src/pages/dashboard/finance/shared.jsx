import { useState } from 'react';
import Modal from '../../../components/dashboard/Modal.jsx';
import admin from '../AdminDirectoryPage.module.css';
import s from './finance.module.css';
import Loader from '../../../components/ui/Loader.jsx';

export function Badge({ tone, children }) {
  return <span className={s.badge} data-tone={tone}>{children}</span>;
}

export function Stat({ label, value, hint, tone }) {
  return (
    <div className={`${s.stat} ${tone ? s[tone] : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

// نافذة سبب الإلغاء (بدل window.prompt) — السبب مطلوب ويُحفظ في السجل
export function ReasonModal({ title, description, confirmLabel = 'تأكيد الإلغاء', onConfirm, onClose }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (!reason.trim()) { setError('اكتب السبب.'); return; }
    setBusy(true);
    try { await onConfirm(reason.trim()); onClose(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={title} size="sm" onClose={onClose}>
      <form className={s.mini} onSubmit={submit}>
        {description && <p className={s.hint}>{description}</p>}
        <label>السبب (يظهر في سجل العمليات)
          <textarea rows={3} maxLength={300} value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} autoFocus />
        </label>
        {error && <p className={admin.formError} role="alert">{error}</p>}
        <div className={s.actions}>
          <button type="button" className={admin.secondaryButton} onClick={onClose} disabled={busy}>رجوع</button>
          <button type="submit" className={admin.primaryButton} disabled={busy}>{busy ? 'جاري التنفيذ...' : confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

export function PeriodFilter({ value, onChange, children }) {
  return (
    <div className={s.toolbar}>
      <label>من<input type="date" value={value.from} max={value.to} onChange={(e) => onChange({ ...value, from: e.target.value })} /></label>
      <label>إلى<input type="date" value={value.to} min={value.from} onChange={(e) => onChange({ ...value, to: e.target.value })} /></label>
      {children}
    </div>
  );
}

// حالة تحميل/خطأ مختصرة داخل الأقسام
export function Status({ loading, error, onRetry }) {
  if (loading) return <Loader />;
  if (!error) return null;
  return (
    <p className={admin.formError} role="alert">
      {error} {onRetry && <button type="button" className={admin.linkButton} onClick={onRetry}>إعادة المحاولة</button>}
    </p>
  );
}
