import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getChatUnread, getUserRole, openChatStream } from '../services/api.js';

// اتصال واحد للتحديث الفوري لكل التطبيق + عدد الرسائل غير المقروءة.
// الصفحات تشترك في الأحداث عبر subscribe. الطالب لا يملك محادثات فلا يُفتح له اتصال.
const ChatContext = createContext({ unread: 0, status: 'idle', subscribe: () => () => {}, refreshUnread: () => {} });
const CHAT_ROLES = ['admin', 'teacher', 'supervisor', 'parent'];

export function ChatProvider({ children }) {
  const role = getUserRole();
  const enabled = CHAT_ROLES.includes(role);
  const [unread, setUnread] = useState(0);
  const [status, setStatus] = useState('idle');
  const listeners = useRef(new Set());
  const timer = useRef(null);

  const refreshUnread = useCallback(() => {
    if (!enabled) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      getChatUnread().then((data) => setUnread(data.unread)).catch(() => {});
    }, 250);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    refreshUnread();
    const close = openChatStream({
      onEvent: (event, data) => {
        listeners.current.forEach((fn) => fn(event, data));
        if (['message', 'unread', 'deleted', 'conversations'].includes(event)) refreshUnread();
        if (event === 'message') window.dispatchEvent(new Event('waed:notifications-refresh'));
      },
      onStatus: (next) => {
        setStatus(next);
        // بعد عودة الاتصال: الصفحات تعيد تحميل ما فاتها
        if (next === 'reconnected') {
          refreshUnread();
          listeners.current.forEach((fn) => fn('resync', {}));
        }
      },
    });
    // احتياط عند فشل الاتصال الفوري: تحديث دوري للعدد
    const poll = setInterval(() => document.visibilityState === 'visible' && refreshUnread(), 60000);
    return () => { close(); clearInterval(poll); clearTimeout(timer.current); };
  }, [enabled, refreshUnread]);

  const subscribe = useCallback((fn) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);

  const value = useMemo(() => ({ unread, status, subscribe, refreshUnread, enabled }), [unread, status, subscribe, refreshUnread, enabled]);
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useChat = () => useContext(ChatContext);
