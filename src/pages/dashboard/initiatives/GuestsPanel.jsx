import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import LoadState from '../../../components/dashboard/LoadState.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { listInitiativeGuests, removeInitiativeGuest } from '../../../services/initiativesApi.js';
import { shortDay } from './labels.js';
import site from '../site/site.module.css';

// زوار الموقع المشاركون في مبادرة مفتوحة للجميع
export default function GuestsPanel({ initiativeId }) {
  const { toast, confirm } = useDialogs();
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoader(() => listInitiativeGuests(initiativeId, page), [initiativeId, page]);
  if ((loading && !data) || error) return <LoadState title="الزوار" loading={loading && !data} error={error} onRetry={reload} />;
  if (!data) return null;
  const remove = async (guest) => {
    if (!(await confirm({ title: 'حذف المشارك', description: `سيُحذف ${guest.name} وكل أيامه من المبادرة.`, confirmLabel: 'حذف' }))) return;
    try { await removeInitiativeGuest(initiativeId, guest.id); toast('حُذف المشارك'); reload(); } catch (err) { toast(err.message, 'error'); }
  };
  return (
    <Card title={`زوار مشاركون (${data.total})`}>
      {!data.data.length ? <EmptyState>لم يشارك أحد من الموقع بعد. انسخ رابط المبادرة من الإعدادات وشاركه.</EmptyState> : (
        <ul className={site.requestList}>
          {data.data.map((g) => (
            <li key={g.id} className={site.guest}>
              <span className={site.requestMain}><strong>{g.name}</strong><small>{g.phone ? <span dir="ltr">{g.phone}</span> : 'بدون رقم'}{g.lastDay ? ` · آخر تسجيل ${shortDay(g.lastDay)}` : ''}</small></span>
              <strong>الأيام: {g.days}</strong>
              <button type="button" className={site.iconDanger} onClick={() => remove(g)} aria-label={`حذف ${g.name}`}><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      )}
      {data.pages > 1 && (
        <div className={site.pager}>
          <button type="button" className={site.btn} disabled={page <= 1} onClick={() => setPage(page - 1)}>السابق</button>
          <span>صفحة {page} من {data.pages}</span>
          <button type="button" className={site.btn} disabled={page >= data.pages} onClick={() => setPage(page + 1)}>التالي</button>
        </div>
      )}
    </Card>
  );
}
