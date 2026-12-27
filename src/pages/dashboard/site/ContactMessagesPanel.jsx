import { useCallback, useEffect, useState } from 'react';
import { Check, MessageCircle, Phone, RefreshCw, RotateCcw } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Select from '../../../components/ui/Select.jsx';
import { listContactMessages, updateContactMessage } from '../../../services/siteApi.js';
import { digits, waLink } from '../../public/publicFormat.js';
import { dateTime } from './joinLabels.js';
import s from './site.module.css';

// رسائل «تواصل مع المركز» من الزوار: الرد باتصال أو واتساب، ثم تُعلَّم «تم الرد»
export default function ContactMessagesPanel() {
  const [status, setStatus] = useState('new');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true, error: '', items: [], pages: 1, waiting: 0 });
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setState((v) => ({ ...v, loading: true, error: '' }));
    try {
      const r = await listContactMessages({ status, page });
      setState({ loading: false, error: '', items: r.data, pages: r.pages, waiting: r.waiting });
    } catch (err) { setState((v) => ({ ...v, loading: false, error: err.message })); }
  }, [status, page]);
  useEffect(() => { load(); }, [load]);

  const mark = async (item) => {
    setBusy(item._id);
    try { await updateContactMessage(item._id, item.status === 'new' ? 'done' : 'new'); await load(); } catch (err) { setState((v) => ({ ...v, error: err.message })); }
    setBusy('');
  };

  return (
    <Card title={`رسائل الزوار${state.waiting ? ` (${state.waiting} بلا رد)` : ''}`} action={<button type="button" className={s.iconBtn} onClick={load} aria-label="تحديث"><RefreshCw size={16} /></button>}>
      <div className={s.filters}>
        <Select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} aria-label="تصفية الرسائل">
          <option value="new">بلا رد</option><option value="done">تم الرد</option><option value="all">الكل</option>
        </Select>
      </div>
      {state.error && <p className={s.error} role="alert">{state.error}</p>}
      {!state.items.length ? <EmptyState>{state.loading ? 'جاري تحميل الرسائل...' : status === 'new' ? 'لا توجد رسائل تنتظر الرد. رسائل الزوار من الموقع والتطبيق تظهر هنا.' : 'لا توجد رسائل.'}</EmptyState> : (
        <ul className={s.requestList}>
          {state.items.map((item) => (
            <li key={item._id} className={s.message}>
              <div className={s.messageHead}>
                <strong>{item.name}</strong>
                <Badge tone={item.status === 'new' ? 'warning' : 'success'}>{item.status === 'new' ? 'بلا رد' : 'تم الرد'}</Badge>
              </div>
              <p>{item.message}</p>
              <small>#{item.number} · {dateTime(item.createdAt)}{item.handledByName ? ` · ردّ عليها ${item.handledByName}` : ''}</small>
              <div className={s.messageActions}>
                <a className={s.btn} href={waLink(item.phone)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} aria-hidden="true" />واتساب</a>
                <a className={s.btn} href={`tel:${digits(item.phone)}`}><Phone size={16} aria-hidden="true" /><bdi dir="ltr">{item.phone}</bdi></a>
                <button type="button" className={s.btn} disabled={busy === item._id} onClick={() => mark(item)}>{item.status === 'new' ? <><Check size={16} aria-hidden="true" />تم الرد</> : <><RotateCcw size={16} aria-hidden="true" />إعادة فتح</>}</button>
              </div>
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
    </Card>
  );
}
