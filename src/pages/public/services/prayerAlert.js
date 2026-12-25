import { useEffect, useState } from 'react';
import { feedback } from './feedback.js';
import { read, write } from './storage.js';

const supported = () => typeof Notification !== 'undefined';

// تنبيه دخول الوقت والصفحة مفتوحة: إشعار من المتصفح إن سُمح به + نغمة قصيرة
export function usePrayerAlert(next) {
  const [on, setOn] = useState(() => read('prayer-alert', false));
  const [blocked, setBlocked] = useState(() => supported() && Notification.permission === 'denied');
  const { at, name } = next;
  useEffect(() => {
    if (!on) return undefined;
    const timer = setTimeout(() => {
      feedback('complete', { haptics: true, sound: true });
      if (supported() && Notification.permission === 'granted') {
        // على الهاتف لا يعمل إلا عبر الـService Worker
        navigator.serviceWorker?.ready.then((r) => r.showNotification(`حان وقت ${name}`, { body: 'واعد · مواقيت الصلاة', icon: '/icons/icon-192.png', tag: 'waed-prayer', dir: 'rtl', lang: 'ar' })).catch(() => {});
      }
    }, Math.min(Math.max(0, at - Date.now()), 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [on, at, name]);
  const toggle = async () => {
    if (!on && supported() && Notification.permission !== 'granted') {
      const result = await Notification.requestPermission().catch(() => 'denied');
      setBlocked(result === 'denied');
    }
    write('prayer-alert', !on);
    setOn(!on);
  };
  return { on, blocked, toggle };
}
