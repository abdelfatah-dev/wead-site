import { Suspense, lazy, useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import Loader from '../../../components/ui/Loader.jsx';
import { hasSession } from '../../../services/api.js';
import { closeDock, useLiveDock } from '../../../services/liveDock.js';

const LiveRoomPage = lazy(() => import('./LiveRoomPage.jsx'));

/*
 * الغرفة ترسم مرة واحدة داخل صندوق ينتقل بين مكان صفحتها وجسم المستند (نافذة عائمة)،
 * فلا ينقطع الاتصال ولا يُعاد طلب الأجهزة مع التنقل.
 */
export default function LiveHost() {
  const { id, slot, on, pip } = useLiveDock();
  const { pathname } = useLocation();
  const [box] = useState(() => Object.assign(document.createElement('div'), { style: 'display: contents' }));
  // على الموبايل الغرفة المتصلة تغطي الشاشة كلها، فمكانها جسم المستند مباشرة
  const home = slot && !pip && !(on && window.matchMedia('(max-width: 860px)').matches) ? slot : null;
  useLayoutEffect(() => {
    if (!id) return;
    (home || document.body).appendChild(box);
    box.querySelectorAll('video').forEach((v) => v.play().catch(() => {})); // نقل العنصر يوقف الفيديو
  }, [box, home, id]);
  useEffect(() => () => box.remove(), [box]);
  useEffect(() => { if (!hasSession()) closeDock(); }, [pathname]);
  if (!id) return null;
  return createPortal(<Suspense fallback={slot ? <Loader page text="جاري فتح الغرفة" /> : null}><LiveRoomPage key={id} meetingId={id} mini={!slot} pip={pip} /></Suspense>, box);
}
