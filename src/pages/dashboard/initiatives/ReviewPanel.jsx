import { useEffect, useState } from 'react';
import { Check, Eye, X } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { fetchInitiativeProof, listInitiativeEntries, reviewInitiativeEntry } from '../../../services/initiativesApi.js';
import { ENTRY_STATUS, FLAG_LABELS, METHOD_LABELS, shortDay, timeText } from './labels.js';
import admin from '../AdminDirectoryPage.module.css';
import s from './initiatives.module.css';
import { FAJR_PLACE_LABELS } from '../../../utils/education.js';
import Loader from '../../../components/ui/Loader.jsx';

const FILTERS = [['review', 'تحتاج مراجعة'], ['rejected', 'غير معتمدة'], ['approved', 'معتمدة'], ['all', 'الكل']];

function ProofModal({ initiativeId, entry, onClose }) {
  const [state, setState] = useState({ url: null, error: '' });
  useEffect(() => {
    let url = null;
    let active = true;
    fetchInitiativeProof(initiativeId, entry.media.id)
      .then((blob) => { url = URL.createObjectURL(blob); if (active) setState({ url, error: '' }); })
      .catch((err) => active && setState({ url: null, error: err.message }));
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [initiativeId, entry.media.id]);
  return (
    <Modal title={`إثبات ${entry.student.name} — ${shortDay(entry.day)}`} onClose={onClose} size="sm">
      <div className={s.proof}>
        {state.error && <p className={admin.formError}>{state.error}</p>}
        {!state.url && !state.error && <Loader />}
        {state.url && (entry.media.kind === 'image' ? <img src={state.url} alt="صورة المشاركة" /> : <audio src={state.url} controls />)}
      </div>
    </Modal>
  );
}

function RejectModal({ entry, onSubmit, onClose }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (reason.trim().length < 3) { setError('اكتب سبب الرفض.'); return; }
    setSaving(true);
    try { await onSubmit(reason.trim()); } catch (err) { setError(err.message); setSaving(false); }
  };
  return (
    <Modal title={`رفض مشاركة ${entry.student.name}`} onClose={onClose} size="sm">
      <div className={s.stack}>
        <label className={admin.field}>
          سبب الرفض (يظهر لولي الأمر)
          <textarea rows={3} maxLength={300} value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} />
        </label>
        {error && <p className={admin.formError} role="alert">{error}</p>}
        <div className={s.actions}>
          <button type="button" className={admin.secondaryButton} onClick={onClose} disabled={saving}>إلغاء</button>
          <button type="button" className={admin.primaryButton} onClick={submit} disabled={saving}>{saving ? 'جاري الحفظ…' : 'تأكيد الرفض'}</button>
        </div>
      </div>
    </Modal>
  );
}

// قائمة المراجعة: المشكوك فيها أولًا، مع عرض الإثبات للمراجع فقط
export default function ReviewPanel({ initiativeId }) {
  const { toast, confirm } = useDialogs();
  const [filter, setFilter] = useState('review');
  const { data, error, loading, reload } = useLoader(() => listInitiativeEntries(initiativeId, filter === 'all' ? {} : { status: filter }), [initiativeId, filter]);
  const [viewing, setViewing] = useState(null);
  const [rejecting, setRejecting] = useState(null);

  const approve = async (entry) => {
    if (entry.flags.length && !(await confirm({ title: 'اعتماد مشاركة عليها ملاحظات', description: entry.flags.map((f) => FLAG_LABELS[f]).join('، '), confirmLabel: 'اعتماد', tone: 'primary' }))) return;
    try {
      await reviewInitiativeEntry(initiativeId, entry.id, { status: 'approved' });
      toast('تم اعتماد المشاركة');
      reload();
    } catch (err) { toast(err.message, 'error'); }
  };
  const reject = async (reason) => {
    await reviewInitiativeEntry(initiativeId, rejecting.id, { status: 'rejected', reason });
    toast('تم رفض المشاركة وإبلاغ ولي الأمر');
    setRejecting(null);
    reload();
  };

  return (
    <Card title="مراجعة المشاركات">
      <div className={s.stack}>
        <div className={s.chips} role="group" aria-label="تصفية المشاركات">
          {FILTERS.map(([key, label]) => (
            <button key={key} type="button" className={`${s.chip} ${filter === key ? s.chipOn : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
          ))}
        </div>
        {loading && !data && <EmptyState>جاري التحميل…</EmptyState>}
        {error && <EmptyState>{error}</EmptyState>}
        {data && !data.length && <EmptyState>لا توجد مشاركات في هذا التصنيف.</EmptyState>}
        {data?.length > 0 && (
          <ul className={s.list}>
            {data.map((entry) => {
              const [label, tone] = ENTRY_STATUS[entry.status] || [];
              return (
                <li key={entry.id} className={s.item}>
                  <div>
                    <strong>{entry.student.name}</strong>
                    <small>{entry.student.halaqa || '—'} · {shortDay(entry.day)} · {timeText(entry.submittedAt)} · {METHOD_LABELS[entry.method]}{entry.prayerPlace ? ` · ${FAJR_PLACE_LABELS[entry.prayerPlace]}` : ''}{entry.submittedRole === 'parent' ? ' · سجّلها ولي الأمر' : ''}</small>
                    {entry.flags.length > 0 && <span className={s.flags}>{entry.flags.map((f) => <Badge key={f} tone="warning">{FLAG_LABELS[f]}</Badge>)}</span>}
                    {entry.reviewReason && <small>السبب: {entry.reviewReason}</small>}
                  </div>
                  <div className={s.row}>
                    <Badge tone={tone}>{label}</Badge>
                    {entry.media && !entry.media.purged && <button type="button" className={admin.linkButton} onClick={() => setViewing(entry)}><Eye size={15} aria-hidden="true" />الإثبات</button>}
                    {entry.media?.purged && <small>حُذف الإثبات بعد مدة الاحتفاظ</small>}
                    {entry.status !== 'approved' && <button type="button" className={admin.linkButton} onClick={() => approve(entry)}><Check size={15} aria-hidden="true" />اعتماد</button>}
                    {entry.status !== 'rejected' && <button type="button" className={`${admin.linkButton} ${admin.dangerLink}`} onClick={() => setRejecting(entry)}><X size={15} aria-hidden="true" />رفض</button>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {viewing && <ProofModal initiativeId={initiativeId} entry={viewing} onClose={() => setViewing(null)} />}
      {rejecting && <RejectModal entry={rejecting} onSubmit={reject} onClose={() => setRejecting(null)} />}
    </Card>
  );
}
