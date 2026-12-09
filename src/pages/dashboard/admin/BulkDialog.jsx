import { useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert } from 'lucide-react';
import Modal from '../../../components/dashboard/Modal.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { bulkStudents, listHalaqas } from '../../../services/api.js';
import { useLoader } from '../../../hooks/useLoader.js';
import styles from '../AdminDirectoryPage.module.css';

import { BULK_LABELS } from './helpers.js';
import Select from '../../../components/ui/Select.jsx';

// عملية جماعية: (اختيار الحلقة) ← معاينة لكل طالب مع التحذيرات ← تأكيد ← نتيجة لكل سجل
export default function BulkDialog({ action, ids, defaultHalaqa = '', excludeHalaqa = null, onClose, onDone }) {
  const halaqas = useLoader(() => (action === 'assign' ? listHalaqas({ active: 'true' }) : Promise.resolve([])), [action]);
  const [halaqa, setHalaqa] = useState(defaultHalaqa);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [state, setState] = useState({ busy: false, error: '' });
  const needsHalaqa = action === 'assign';

  // المعاينة تتحدث تلقائيًا عند اختيار الحلقة
  useEffect(() => {
    if (needsHalaqa && !halaqa) return undefined;
    let active = true;
    bulkStudents({ action, ids, halaqa: halaqa || undefined, preview: true })
      .then((res) => active && (setPreview(res.data), setState({ busy: false, error: '' })))
      .catch((err) => active && (setPreview(null), setState({ busy: false, error: err.message })));
    return () => { active = false; };
  }, [action, ids, halaqa, needsHalaqa]);

  const confirm = async () => {
    try {
      setState({ busy: true, error: '' });
      const res = await bulkStudents({ action, ids, halaqa: halaqa || undefined });
      setResult({ ...res.data, message: res.message });
      setState({ busy: false, error: '' });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  const list = (result ?? preview)?.items ?? [];
  const eligible = preview?.eligible ?? 0;

  return (
    <Modal title={BULK_LABELS[action]} onClose={() => (result ? onDone(result) : onClose())}>
      <div className={styles.bulkBody}>
        {!result && (
          <p className={styles.hintText}>{ids.length} طالب محدد. راجع المعاينة ثم أكّد. السجلات التعليمية السابقة لا تتأثر.</p>
        )}
        {needsHalaqa && !result && (
          <label className={styles.field}>
            <span>الحلقة <b aria-hidden="true">*</b></span>
            <Select value={halaqa} onChange={(event) => { setHalaqa(event.target.value); setPreview(null); }}>
              <option value="" disabled>اختر الحلقة...</option>
              {(halaqas.data ?? []).filter((h) => h._id !== excludeHalaqa).map((h) => (
                <option key={h._id} value={h._id}>{h.name} — {h.teacher?.name ?? ''} ({h.studentsCount} طالب)</option>
              ))}
            </Select>
          </label>
        )}

        {result ? (
          <p className={styles.bulkResult} role="status"><CheckCircle2 size={18} aria-hidden="true" />{result.message}</p>
        ) : preview && (
          <div className={styles.bulkSummary}>
            <Badge tone="success">سيتم التنفيذ على {preview.eligible}</Badge>
            {preview.skipped > 0 && <Badge tone="warning">لن يُنفّذ على {preview.skipped}</Badge>}
          </div>
        )}
        {!result && preview?.warnings?.map((warning) => (
          <p key={warning} className={styles.bulkWarning}><CircleAlert size={16} aria-hidden="true" />{warning}</p>
        ))}

        {list.length > 0 && (
          <ul className={styles.bulkList}>
            {list.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.name ?? '—'}</strong>
                  <small>{item.from ? `الحلقة الحالية: ${item.from.name}` : 'بدون حلقة'}{item.reasonText ? ` · ${item.reasonText}` : ''}</small>
                </span>
                <Badge tone={item.status === 'done' ? 'success' : item.status === 'eligible' ? 'info' : 'warning'}>
                  {item.status === 'done' ? 'تم' : item.status === 'eligible' ? (item.kind === 'transfer' ? 'نقل' : 'جاهز') : 'تخطي'}
                </Badge>
              </li>
            ))}
          </ul>
        )}

        {state.error && <p className={styles.formError} role="alert">{state.error}</p>}
        <div className={styles.formActions}>
          {result ? (
            <button type="button" className={styles.primaryButton} onClick={() => onDone(result)}>تم</button>
          ) : (
            <>
              <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={state.busy}>إلغاء</button>
              <button type="button" className={styles.primaryButton} onClick={confirm} disabled={state.busy || !preview || eligible === 0}>
                {state.busy ? 'جاري التنفيذ...' : `تأكيد (${eligible})`}
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
