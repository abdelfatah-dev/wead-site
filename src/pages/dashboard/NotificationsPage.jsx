import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellOff } from 'lucide-react';
import Card from '../../components/dashboard/Card.jsx';
import EmptyState from '../../components/dashboard/EmptyState.jsx';
import { useLoader } from '../../hooks/useLoader.js';
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../../services/api.js';
import { formatDate } from '../../utils/format.js';
import { Pager, Tabs } from './family/shared.jsx';
import s from './family/family.module.css';

const VIEWS = [{ key: 'all', label: 'الكل' }, { key: 'unread', label: 'غير المقروءة' }];

// سجل الإشعارات الكامل (مقسم لصفحات)
export default function NotificationsPage() {
  const navigate = useNavigate();
  const [view, setView] = useState('all');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload, setData } = useLoader(
    () => listNotifications({ page, limit: 20, unread: view === 'unread' ? 'true' : undefined }), [page, view],
  );

  const open = (item) => {
    if (!item.read) markNotificationRead(item.id).then(() => window.dispatchEvent(new Event('waed:notifications-refresh'))).catch(() => {});
    if (item.link && item.link !== '/dashboard/notifications') navigate(item.link);
    else setData({ ...data, data: data.data.map((n) => (n.id === item.id ? { ...n, read: true } : n)), unread: Math.max((data.unread || 1) - (item.read ? 0 : 1), 0) });
  };
  const markAll = async () => {
    await markAllNotificationsRead();
    window.dispatchEvent(new Event('waed:notifications-refresh'));
    reload();
  };

  return (
    <div className={s.page}>
      <div className={s.pageHead}>
        <div>
          <h2>الإشعارات</h2>
          <p>{data?.unread ? `${data.unread} إشعار غير مقروء` : 'كل الإشعارات مقروءة'}</p>
        </div>
        {data?.unread > 0 && <button type="button" className={s.btn} onClick={markAll}>تحديد الكل كمقروء</button>}
      </div>
      <Tabs tabs={VIEWS} value={view} onChange={(next) => { setView(next); setPage(1); }} label="تصفية الإشعارات" />
      <Card>
        {error ? <EmptyState>{error}</EmptyState> : !data ? <EmptyState>جاري التحميل...</EmptyState> : data.data.length ? (
          <ul className={s.list}>
            {data.data.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => open(item)} className={`${s.item} ${item.read ? '' : s.unreadItem}`} style={{ width: '100%', textAlign: 'start', cursor: 'pointer', font: 'inherit' }}>
                  <div className={s.itemMain}>
                    <strong>{item.title}</strong>
                    {item.body && <small>{item.body}</small>}
                    <small>{formatDate(item.createdAt, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}{item.read ? '' : ' · جديد'}</small>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        ) : <EmptyState icon={BellOff}>{view === 'unread' ? 'لا توجد إشعارات غير مقروءة.' : 'لا توجد إشعارات بعد.'}</EmptyState>}
        {data && <Pager page={data.page} pages={data.pages} onChange={setPage} disabled={loading} />}
      </Card>
    </div>
  );
}
