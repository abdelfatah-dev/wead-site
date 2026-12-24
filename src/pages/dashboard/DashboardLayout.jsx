import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import '../../styles/dashboard-tokens.css';
import { ChildProvider } from '../../context/ChildContext.jsx';
import { ChatProvider } from '../../context/ChatContext.jsx';
import { useChat } from '../../context/ChatContext.jsx';
import { useDialogs } from '../../components/dashboard/DialogProvider.jsx';
import { getBadgeCount, getStoredUser, refreshStoredUser } from '../../services/api.js';
import { setAppBadge } from '../../pwa/badge.js';
import Sidebar from '../../components/dashboard/Sidebar.jsx';
import Header from '../../components/dashboard/Header.jsx';
import styles from './DashboardLayout.module.css';
import { AudioPlayerProvider } from '../../context/AudioPlayerContext.jsx';

function MessageToasts() {
  const { subscribe, shouldToast } = useChat();
  const { toast } = useDialogs();
  const navigate = useNavigate();
  const location = useLocation();
  const seen = useRef(new Set());

  useEffect(() => subscribe((event, data) => {
    if (event !== 'message' || !data?.message?.id || !data.conversationId || !shouldToast(data)) return;
    const messageId = String(data.message.id);
    const me = String(getStoredUser()?.id || getStoredUser()?._id || '');
    if (String(data.message.sender?.id) === me || seen.current.has(messageId)) return;
    seen.current.add(messageId);
    if (seen.current.size > 100) seen.current.delete(seen.current.values().next().value);
    const target = `/dashboard/messages/${data.conversationId}`;
    if (location.pathname === target && document.visibilityState === 'visible') return;
    toast({
      type: 'message',
      title: 'رسالة جديدة',
      text: 'لديك رسالة جديدة — اضغط لفتح المحادثة',
      onClick: () => navigate(target),
    });
  }), [location.pathname, navigate, shouldToast, subscribe, toast]);

  return null;
}

function BadgeSync() {
  useEffect(() => {
    let version = 0;
    const sync = () => {
      const current = ++version;
      getBadgeCount().then((data) => { if (current === version) setAppBadge(data.unread); }).catch(() => {});
    };
    const onVisible = () => document.visibilityState === 'visible' && sync();
    sync();
    window.addEventListener('waed:notifications-refresh', sync);
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(onVisible, 60000);
    return () => { version += 1; clearInterval(timer); window.removeEventListener('waed:notifications-refresh', sync); document.removeEventListener('visibilitychange', onVisible); };
  }, []);
  return null;
}

export default function DashboardLayout() {
  // على الشاشات المتوسطة تبدأ القائمة مطوية لتوفير مساحة للمحتوى
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 1100);
  const [mobileOpen, setMobileOpen] = useState(false);
  // صلاحيات محددة جديدة (أو سحبها) تظهر في القائمة دون إعادة تسجيل الدخول
  const [, setUserVersion] = useState(0);
  useEffect(() => {
    refreshStoredUser().then((changed) => changed && setUserVersion((v) => v + 1)).catch(() => {});
  }, []);

  // عرض القائمة الجانبية الحالي ← يتمركز مشغل القرآن المصغّر داخل مساحة المحتوى
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--dash-sidebar', collapsed ? 'var(--sidebar-w-collapsed)' : 'var(--sidebar-w)');
    return () => root.style.removeProperty('--dash-sidebar');
  }, [collapsed]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMobileOpen(false);
    document.addEventListener('keydown', onKey);
    // الصفحة خلف القائمة لا تتحرك أثناء فتحها على الموبايل
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = before; };
  }, [mobileOpen]);

  return (
    <ChildProvider>
      <ChatProvider><AudioPlayerProvider>
      <BadgeSync />
      <MessageToasts />
      <div className={styles.shell}>
        <Sidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          onCloseMobile={() => setMobileOpen(false)}
        />
        {mobileOpen && <div className={styles.overlay} onClick={() => setMobileOpen(false)} aria-hidden="true" />}

        <div className={styles.body}>
          <Header onOpenMenu={() => setMobileOpen(true)} />
          <main className={styles.content}>
            <Outlet />
          </main>
        </div>
      </div>
      </AudioPlayerProvider></ChatProvider>
    </ChildProvider>
  );
}

