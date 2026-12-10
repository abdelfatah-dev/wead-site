import { safeNext } from '../utils/safeNext.js';

// يستقبل طلب التنقل من Service Worker ويؤكد استلامه عبر MessagePort.
// الـrequestId يربط التأكيد بالنقرة نفسها، فلا تختلط وجهة إشعار قديم بآخر جديد.
export function listenForPushNavigation(navigate, currentLocation = () => window.location.pathname + window.location.search) {
  const onMessage = (event) => {
    if (event.data?.type !== 'waed:navigate') return;
    const { requestId } = event.data;
    const next = safeNext(event.data.url);
    if (next && next !== currentLocation()) navigate(next);
    event.ports?.[0]?.postMessage({ type: 'waed:navigation-ack', requestId, accepted: Boolean(next) });
  };
  navigator.serviceWorker.addEventListener('message', onMessage);
  return () => navigator.serviceWorker.removeEventListener('message', onMessage);
}
