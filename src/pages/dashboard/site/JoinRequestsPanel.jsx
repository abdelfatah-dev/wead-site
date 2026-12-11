import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { listJoinRequests, updateJoinRequest } from '../../../services/siteApi.js';
import s from './site.module.css';

const JOIN_STATUS = {
  new: ['جديد', 'warning'], contacted: ['تم التواصل', 'info'], under_review: ['قيد المراجعة', 'info'],
  accepted: ['مقبول', 'success'], rejected: ['مرفوض', 'danger'], archived: ['مؤرشف', 'neutral'],
};
const FILTERS = [['open', 'المفتوحة'], ['all', 'الكل'], ...Object.entries(JOIN_STATUS).map(([k, [l]]) => [k, l])];
const DELIVERY = { in_person: 'حضوري', online: 'أونلاين', any: 'لا يهم' };
const dateTime = (value) => new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

function RequestDialog({ item, onClose, onSaved }) {
  const { toast, confirm } = useDialogs();
  const [status, setStatus] = useState(item.status);
  const [note, setNote] = useState(item.internalNote || '');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (status === 'rejected' && item.status !== 'rejected'
      && !(await confirm({ title: 'رفض الطلب', description: `هل تريد تغيير حالة طلب ${item.studentName} إلى «مرفوض»؟`, confirmLabel: 'رفض الطلب' }))) return;
    setSaving(true);
    try {
      const result = await updateJoinRequest(item._id, { status, internalNote: note });
      toast(result.message || 'تم تحديث الطلب');
      onSaved(result.data);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal title={`طلب انضمام #${item.number}`} onClose={onClose}>
      <div className={s.dialogBody}>
        <dl className={s.details}>
          <div><dt>الطالب</dt><dd>{item.studentName}{item.studentAge ? ` — ${item.studentAge} سنة` : ''}{item.gender ? ` — ${item.gender === 'male' ? 'ذكر' : 'أنثى'}` : ''}</dd></div>
          <div><dt>ولي الأمر</dt><dd>{item.guardianName}</dd></div>
          <div><dt>الهاتف</dt><dd><a href={`tel:${item.phone}`} dir="ltr">{item.phone}</a></dd></div>
          <div><dt>البرنامج</dt><dd>{item.program?.name || 'لم يحدد'}</dd></div>
          <div><dt>طريقة الدراسة</dt><dd>{DELIVERY[item.deliveryPreference] || '—'}</dd></div>
          <div><dt>تاريخ الطلب</dt><dd>{dateTime(item.createdAt)}</dd></div>
          {item.notes && <div className={s.wide}><dt>ملاحظات ولي الأمر</dt><dd>{item.notes}</dd></div>}
        </dl>
        <label className={s.field}>
          <span className={s.label}>الحالة</span>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="حالة الطلب">
            {Object.entries(JOIN_STATUS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
          </Select>
        </label>
        <label className={s.field}>
          <span className={s.label}>ملاحظة داخلية (لا تظهر لولي الأمر)</span>
          <textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <p className={s.hint}>قبول الطلب لا يُنشئ حسابًا تلقائيًا. أنشئ حساب ولي الأمر والطالب من «إدارة الطلاب» بعد التأكد من البيانات.</p>
        {item.history?.length > 0 && (
          <details className={s.history}>
            <summary>سجل الطلب ({item.history.length})</summary>
            <ul>{item.history.map((h, i) => <li key={i}>{dateTime(h.at)} — {h.byName || '—'}: {h.from ? `${JOIN_STATUS[h.from]?.[0] || h.from} ← ` : ''}{JOIN_STATUS[h.to]?.[0] || h.to}</li>)}</ul>
          </details>
        )}
        <div className={s.actionsEnd}>
          <button type="button" className={s.btn} onClick={onClose} disabled={saving}>إغلاق</button>
          <button type="button" className={s.btnPrimary} onClick={save} disabled={saving}>{saving ? 'جاري الحفظ...' : 'حفظ'}</button>
        </div>
      </div>
    </Modal>
  );
}

export default function JoinRequestsPanel() {
  const [filter, setFilter] = useState('open');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true, error: '', items: [], pages: 1, counts: {} });
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    setState((v) => ({ ...v, loading: true, error: '' }));
    try {
      const result = await listJoinRequests({ status: filter, q: query, page });
      setState({ loading: false, error: '', items: result.data, pages: result.pages, counts: result.counts || {} });
    } catch (err) {
      setState((v) => ({ ...v, loading: false, error: err.message }));
    }
  }, [filter, query, page]);
  useEffect(() => { load(); }, [load]);

  const openCount = ['new', 'contacted', 'under_review'].reduce((sum, k) => sum + (state.counts[k] || 0), 0);

  return (
    <Card title={`طلبات الانضمام${openCount ? ` (${openCount} مفتوح)` : ''}`} action={<button type="button" className={s.iconBtn} onClick={load} aria-label="تحديث"><RefreshCw size={16} /></button>}>
      <div className={s.filters}>
        <form className={s.search} onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(q.trim()); }} role="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم أو الهاتف أو رقم الطلب" aria-label="بحث في الطلبات" />
        </form>
        <Select value={filter} onChange={(e) => { setPage(1); setFilter(e.target.value); }} aria-label="تصفية حسب الحالة">
          {FILTERS.map(([key, label]) => <option key={key} value={key}>{label}{state.counts[key] ? ` (${state.counts[key]})` : ''}</option>)}
        </Select>
      </div>
      {state.error && <p className={s.error} role="alert">{state.error}</p>}
      {state.loading && !state.items.length ? <EmptyState>جاري تحميل الطلبات...</EmptyState> : !state.items.length ? (
        <EmptyState>{query || filter !== 'open' ? 'لا توجد طلبات مطابقة.' : 'لا توجد طلبات انضمام مفتوحة حاليًا. الطلبات المرسلة من الموقع العام تظهر هنا.'}</EmptyState>
      ) : (
        <ul className={s.requestList}>
          {state.items.map((item) => (
            <li key={item._id}>
              <button type="button" className={s.requestRow} onClick={() => setOpen(item)}>
                <span className={s.requestMain}>
                  <strong>#{item.number} · {item.studentName}{item.studentAge ? ` (${item.studentAge})` : ''}</strong>
                  <small>{item.guardianName} · <span dir="ltr">{item.phone}</span>{item.program?.name ? ` · ${item.program.name}` : ''}</small>
                </span>
                <span className={s.requestSide}>
                  <Badge tone={JOIN_STATUS[item.status]?.[1]}>{JOIN_STATUS[item.status]?.[0]}</Badge>
                  <small>{dateTime(item.createdAt)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {state.pages > 1 && (
        <div className={s.pager}>
          <button type="button" className={s.btn} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>السابق</button>
          <span>صفحة {page} من {state.pages}</span>
          <button type="button" className={s.btn} disabled={page >= state.pages} onClick={() => setPage((p) => p + 1)}>التالي</button>
        </div>
      )}
      {open && <RequestDialog item={open} onClose={() => setOpen(null)} onSaved={(data) => { setOpen(null); setState((v) => ({ ...v, items: v.items.map((i) => (i._id === data._id ? data : i)) })); load(); }} />}
    </Card>
  );
}
