import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Radio } from 'lucide-react';
import { Btn } from '../../../components/ui/Controls.jsx';
import { useAudioPlayer } from '../../../context/AudioPlayerContext.jsx';
import { closeDock, leaveSlot, openSlot, useLiveDock } from '../../../services/liveDock.js';
import l from './live.module.css';

// صفحة الاجتماع: مكان تُعرض فيه الغرفة. الغرفة نفسها في LiveHost فتبقى شغالة بعد مغادرة الصفحة
export default function LiveSlot() {
  const { meetingId } = useParams();
  const { id, on } = useLiveDock();
  const player = useAudioPlayer();
  const ref = useRef(null);
  const busy = on && id !== meetingId;
  useLayoutEffect(() => {
    if (busy) return undefined;
    const el = ref.current;
    openSlot(meetingId, el);
    return () => leaveSlot(el);
  }, [meetingId, busy]);
  // مشغل القرآن العام يتوقف عند دخول الغرفة (لا يختلط بصوت الاجتماع)
  useEffect(() => { if (on) player?.stop?.(); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  if (busy) {
    return (
      <div className={l.centered}>
        <Radio size={34} aria-hidden="true" />
        <h2>أنت في اجتماع آخر الآن</h2>
        <p>غادره أولًا لتدخل هذا الاجتماع.</p>
        <Btn as={Link} to={`/dashboard/live/${id}`}>العودة لاجتماعي</Btn>
        <Btn variant="outline" onClick={closeDock}>مغادرته</Btn>
      </div>
    );
  }
  return <div ref={ref} className={l.slot} />;
}
