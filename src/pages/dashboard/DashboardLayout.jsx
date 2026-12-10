import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import '../../styles/dashboard-tokens.css';
import { ChildProvider } from '../../context/ChildContext.jsx';
import { ChatProvider } from '../../context/ChatContext.jsx';
import { useChat } from '../../context/ChatContext.jsx';
import { useDialogs } from '../../components/dashboard/DialogProvider.jsx';
import { getStoredUser } from '../../services/api.js';
import Sidebar from '../../components/dashboard/Sidebar.jsx';
import Header from '../../components/dashboard/Header.jsx';
import styles from './DashboardLayout.module.css';

function MessageToasts() {
  const { subscribe } = useChat();
  const { toast } = useDialogs();
  const navigate = useNavigate();
  const location = useLocation();
  const seen = useRef(new Set());

  useEffect(() => subscribe((event, data) => {
    if (event !== 'message' || !data?.message?.id || !data.conversationId) return;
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
  }), [location.pathname, navigate, subscribe, toast]);

  return null;
}

export default function DashboardLayout() {
  // على الشاشات المتوسطة تبدأ القائمة مطوية لتوفير مساحة للمحتوى
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 1100);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMobileOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  return (
    <ChildProvider>
      <ChatProvider>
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
      </ChatProvider>
    </ChildProvider>
  );
}

