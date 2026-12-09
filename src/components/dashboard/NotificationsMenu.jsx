import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, BellOff } from 'lucide-react';
import { formatDate } from '../../utils/format.js';
import useDismiss from '../../hooks/useDismiss.js';
import { getUnreadCount, listNotifications, markAllNotificationsRead, markNotificationRead } from '../../services/api.js';
import EmptyState from './EmptyState.jsx';
import styles from './NotificationsMenu.module.css';

const POLL_MS = 60 * 1000;

// جرس الإشعارات: العدد يتحدث عند التنقل وكل دقيقة (بدون WebSocket)، والقائمة تُحمّل عند الفتح فقط
export default function NotificationsMenu() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const refreshCount = useCallback(() => {
    getUnreadCount().then((data) => setUnread(data.unread)).catch(() => {});
  }, []);

  useEffect(() => {
    refreshCount();
    const timer = setInterval(() => document.visibilityState === 'visible' && refreshCount(), POLL_MS);
    // الرسائل الجديدة (التحديث الفوري للمحادثات) تحدّث عدد الإشعارات فورًا
    window.addEventListener('waed:notifications-refresh', refreshCount);
    return () => { clearInterval(timer); window.removeEventListener('waed:notifications-refresh', refreshCount); };
  }, [pathname, refreshCount]);

  useEffect(() => {
    if (!open) return;
    listNotifications({ limit: 8 })
      .then((result) => { setItems(result.data); setUnread(result.unread); setError(''); })
      .catch((err) => setError(err.message));
  }, [open]);

  const openItem = async (item) => {
    if (!item.read) {
      setItems((list) => list.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
      setUnread((n) => Math.max(n - 1, 0));
      markNotificationRead(item.id).catch(() => {});
    }
    close();
    navigate(item.link || '/dashboard/notifications');
  };

  const markAll = async () => {
    await markAllNotificationsRead().catch(() => {});
    setItems((list) => list?.map((n) => ({ ...n, read: true })) ?? list);
    setUnread(0);
  };

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={unread ? `الإشعارات، ${unread} غير مقروءة` : 'الإشعارات'}
      >
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && <span className={styles.count}>{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && (
        <div className={styles.panel} role="region" aria-label="الإشعارات">
          <header className={styles.head}>
            <strong>الإشعارات</strong>
            {unread > 0 && (
              <button type="button" className={styles.markAll} onClick={markAll}>
                تحديد الكل كمقروء
              </button>
            )}
          </header>

          {error ? <EmptyState>{error}</EmptyState> : items === null ? <EmptyState>جاري التحميل...</EmptyState> : items.length === 0 ? (
            <EmptyState icon={BellOff}>لا توجد إشعارات حاليًا</EmptyState>
          ) : (
            <ul className={styles.list}>
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" className={`${styles.item} ${n.read ? '' : styles.unread}`} onClick={() => openItem(n)}>
                    <span className={styles.dot} aria-hidden="true" />
                    <span>
                      <span className={styles.text}>{n.title}</span>
                      {n.body && <span className={styles.body}>{n.body}</span>}
                      <small className={styles.date}>{formatDate(n.createdAt, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link to="/dashboard/notifications" className={styles.all} onClick={close}>كل الإشعارات</Link>
        </div>
      )}
    </div>
  );
}
