// إشعارات الجهاز (Web Push): الإذن يُطلب فقط بعد ضغط المستخدم على زر التفعيل.
import { pushConfig, pushSubscribe, pushUnsubscribe } from '../services/api.js';
import { serviceWorkerRegistration } from './pwa.js';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const keyBytes = (base64) => {
  const padded = `${base64}${'='.repeat((4 - (base64.length % 4)) % 4)}`.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

export async function currentSubscription() {
  const reg = await serviceWorkerRegistration();
  return reg?.pushManager ? reg.pushManager.getSubscription() : null;
}

export async function enablePush() {
  const config = await pushConfig();
  if (!config.enabled || !config.publicKey) throw new Error('إشعارات الجهاز غير مفعلة على الخادم حاليًا.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('لم يتم السماح بالإشعارات. يمكنك السماح بها من إعدادات المتصفح ثم المحاولة مرة أخرى.');
  const reg = await serviceWorkerRegistration();
  if (!reg) throw new Error('ثبّت التطبيق أو افتح الموقع من جديد ثم حاول مرة أخرى.');
  const subscription = (await reg.pushManager.getSubscription())
    || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(config.publicKey) });
  await pushSubscribe(subscription.toJSON());
  return subscription;
}

export async function disablePush() {
  const subscription = await currentSubscription();
  if (subscription) {
    await pushUnsubscribe(subscription.endpoint).catch(() => {});
    await subscription.unsubscribe().catch(() => {});
  }
}
