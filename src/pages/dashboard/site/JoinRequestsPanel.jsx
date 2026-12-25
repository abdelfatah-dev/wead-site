import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Select from '../../../components/ui/Select.jsx';
import { listJoinRequests } from '../../../services/siteApi.js';
import JoinRequestDialog from './JoinRequestDialog.jsx';
import { JOIN_STATUS, dateTime } from './joinLabels.js';
import s from './site.module.css';

const FILTERS = [['open', 'المفتوحة'], ['all', 'الكل'], ...Object.entries(JOIN_STATUS).map(([k, [l]]) => [k, l])];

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
      {open && <JoinRequestDialog key={open._id} item={open} onClose={() => setOpen(null)} onChanged={(data) => { setState((v) => ({ ...v, items: v.items.map((x) => (x._id === data._id ? data : x)) })); load(); }} />}
    </Card>
  );
}
