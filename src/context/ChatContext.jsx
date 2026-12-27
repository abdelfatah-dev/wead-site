import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getBadgeCount, getChatUnread, getNotificationPreferences, getStoredUser, getUserRole, listConversations, markChatDelivered, openChatStream } from '../services/api.js';
import { setAppBadge } from '../pwa/badge.js';

// اتصال واحد للتحديث الفوري لكل التطبيق + عدد الرسائل غير المقروءة.
// الصفحات تشترك في الأحداث عبر subscribe. الطالب لا يملك محادثات فلا يُفتح له اتصال.
const ChatContext = createContext({ unread: 0, status: 'idle', subscribe: () => () => {}, refreshUnread: () => {}, shouldToast: () => true });
const CHAT_ROLES = ['admin', 'teacher', 'supervisor', 'parent'];

export function ChatProvider({ children }) {
  const role = getUserRole();
  const enabled = CHAT_ROLES.includes(role);
  const [unread, setUnread] = useState(0);
  const [status, setStatus] = useState('idle');
  const listeners = useRef(new Set());
  const timer = useRef(null);
  const requestVersion = useRef(0);
  const [preferences, setPreferences] = useState(null);
  const [muted, setMuted] = useState(() => new Map());

  const refreshUnread = useCallback(() => {
    if (!enabled) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const version = ++requestVersion.current;
      Promise.all([getChatUnread(), getBadgeCount()]).then(([chat, badge]) => {
        if (version !== requestVersion.current) return;
        setUnread(chat.unread);
        setAppBadge(badge.unread);
      }).catch(() => {});
    }, 250);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    Promise.all([getNotificationPreferences(), listConversations()]).then(([prefs, conversations]) => {
      setPreferences(prefs);
      setMuted(new Map(conversations.data.filter((item) => item.muted).map((item) => [String(item.id), { until: item.mutedUntil, forever: item.muteForever }])));
    }).catch(() => {});
    const onPreferences = (event) => setPreferences(event.detail);
    const onMute = (event) => setMuted((current) => {
      const next = new Map(current);
      if (event.detail.muted) next.set(String(event.detail.conversationId), { until: event.detail.mutedUntil, forever: event.detail.muteForever }); else next.delete(String(event.detail.conversationId));
      return next;
    });
    window.addEventListener('waed:notification-preferences', onPreferences);
    window.addEventListener('waed:chat-mute-changed', onMute);
    return () => {
      window.removeEventListener('waed:notification-preferences', onPreferences);
      window.removeEventListener('waed:chat-mute-changed', onMute);
    };
  }, [enabled]);

  const shouldToast = useCallback((data) => {
    const mute = muted.get(String(data?.conversationId));
    if (mute?.forever || (mute?.until && new Date(mute.until).getTime() > Date.now())) return false;
    if (data?.category && preferences?.[data.category] === false) return false;
    const quiet = preferences?.quietHours;
    if (!quiet?.enabled || quiet.start === quiet.end) return true;
    const now = new Date();
    const value = now.getHours() * 60 + now.getMinutes();
    const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
    const start = minutes(quiet.start); const end = minutes(quiet.end);
    return !(start < end ? value >= start && value < end : value >= start || value < end);
  }, [muted, preferences]);

  useEffect(() => {
    if (!enabled) return undefined;
    refreshUnread();
    const me = String(getStoredUser()?.id || getStoredUser()?._id || '');
    let ack = null;
    const delivered = () => { clearTimeout(ack); ack = setTimeout(() => markChatDelivered().catch(() => {}), 400); };
    const close = openChatStream({
      onEvent: (event, data) => {
        if (event === 'message' && String(data.message?.sender?.id) !== me) delivered();
        listeners.current.forEach((fn) => fn(event, data));
        if (['message', 'unread', 'deleted', 'conversations'].includes(event)) refreshUnread();
        if (event === 'message') window.dispatchEvent(new Event('waed:notifications-refresh'));
      },
      onStatus: (next) => {
        setStatus(next);
        if (next === 'connected' || next === 'reconnected') delivered();
        // بعد عودة الاتصال: الصفحات تعيد تحميل ما فاتها
        if (next === 'reconnected') {
          refreshUnread();
          listeners.current.forEach((fn) => fn('resync', {}));
        }
      },
    });
    // احتياط عند فشل الاتصال الفوري: تحديث دوري للعدد
    const poll = setInterval(() => document.visibilityState === 'visible' && refreshUnread(), 60000);
    return () => { close(); clearInterval(poll); clearTimeout(timer.current); clearTimeout(ack); };
  }, [enabled, refreshUnread]);

  const subscribe = useCallback((fn) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);

  const value = useMemo(() => ({ unread, status, subscribe, refreshUnread, enabled, shouldToast }), [unread, status, subscribe, refreshUnread, enabled, shouldToast]);
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useChat = () => useContext(ChatContext);
