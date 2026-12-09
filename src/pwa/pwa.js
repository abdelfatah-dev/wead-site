// حالة التطبيق القابل للتثبيت (PWA): التثبيت، والتحديث، والاتصال. مخزن بسيط يقرأه usePwa.
/* global __CLIENT_VERSION__ */
export const CLIENT_VERSION = typeof __CLIENT_VERSION__ === 'number' ? __CLIENT_VERSION__ : 6;

const state = {
  canInstall: false,
  standalone: false,
  ios: false,
  iosSafari: false,
  updateReady: false,
  mustUpdate: false,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
};
let snapshot = { ...state };
let deferredPrompt = null;
let registration = null;
let updateRequested = false;
let reloading = false;
const listeners = new Set();
const emit = () => { snapshot = { ...state }; listeners.forEach((fn) => fn()); };

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getSnapshot = () => snapshot;

function detect() {
  const ua = navigator.userAgent || '';
  state.ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  state.iosSafari = state.ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  state.standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
}

function watchRegistration(reg) {
  registration = reg;
  const markReady = () => { if (reg.waiting && navigator.serviceWorker.controller) { state.updateReady = true; emit(); } };
  markReady();
  reg.addEventListener('updatefound', () => {
    const worker = reg.installing;
    worker?.addEventListener('statechange', () => { if (worker.state === 'installed') markReady(); });
  });
}

// التحقق من توافق الواجهة مع الـAPI: نسخة أقدم من المطلوب ← طلب تحديث إلزامي
async function checkCompatibility(apiUrl) {
  try {
    const response = await fetch(`${apiUrl}/health`, { cache: 'no-store' });
    const data = await response.json();
    const required = Number(data.minClient);
    if (Number.isFinite(required) && required > CLIENT_VERSION) { state.mustUpdate = true; emit(); }
  } catch { /* غير متصل: لا قرار */ }
}

export function initPwa({ apiUrl }) {
  detect();
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // نعرض زرنا الخاص بدل الشريط التلقائي
    deferredPrompt = event;
    state.canInstall = true;
    emit();
  });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; state.canInstall = false; state.standalone = true; emit(); });
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', () => { detect(); emit(); });
  window.addEventListener('online', () => { state.online = true; emit(); checkCompatibility(apiUrl); });
  window.addEventListener('offline', () => { state.online = false; emit(); });

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      // updateViaCache: none ← المتصفح يتحقق من sw.js دائمًا (لا يعتمد على كاش HTTP)
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then((reg) => {
        watchRegistration(reg);
        const check = () => document.visibilityState === 'visible' && reg.update().catch(() => {});
        setInterval(check, 30 * 60 * 1000);
        document.addEventListener('visibilitychange', check);
      }).catch(() => {});
    });
    // إعادة التحميل فقط بعد موافقة المستخدم على التحديث (لا عند أول تفعيل للـService Worker)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!updateRequested || reloading) return;
      reloading = true;
      window.location.reload();
    });
  }
  checkCompatibility(apiUrl);
  setInterval(() => document.visibilityState === 'visible' && checkCompatibility(apiUrl), 30 * 60 * 1000);
  emit();
}

export async function promptInstall() {
  if (!deferredPrompt) return 'unavailable';
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  state.canInstall = false;
  emit();
  return outcome; // accepted | dismissed
}

// تطبيق التحديث بقرار المستخدم فقط
export function applyUpdate() {
  updateRequested = true;
  if (registration?.waiting) registration.waiting.postMessage('SKIP_WAITING');
  else window.location.reload();
}

export async function serviceWorkerRegistration() {
  if (!('serviceWorker' in navigator)) return null;
  return registration || navigator.serviceWorker.getRegistration();
}
