import { Link } from 'react-router-dom';
import { Copy, Info, Radio } from 'lucide-react';
import { Btn } from '../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLiveEnabled } from '../../../services/liveStatus.js';
import { isOnline } from '../../../utils/education.js';
import l from './live.module.css';

// حلقة أونلاين/مختلطة: دخول الغرفة ورابطها الثابت (يفتح موعد الحلقة الجاري أو القادم لمن له صلاحية)
export default function OnlineHalaqa({ halaqa }) {
  const { toast } = useDialogs();
  const enabled = useLiveEnabled();
  if (!enabled || !halaqa.active || !isOnline(halaqa) || halaqa.meetingLink) return null;
  const path = `/dashboard/live?halaqa=${halaqa._id}`;
  const ready = Boolean((halaqa.effectiveDays ?? []).length && halaqa.startTime);
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}${path}`); toast('اتنسخ رابط الحلقة'); }
    catch { toast('تعذر النسخ. افتح الحلقة وانسخ العنوان من المتصفح', 'error'); }
  };
  return (
    <div className={l.online}>
      <p className={ready ? l.note : l.warn}><Info size={16} aria-hidden="true" />{ready
        ? 'حلقة أونلاين: ميعادها بيتجهز لوحده في WAED Live، والطلاب وأولياء الأمور بيوصلهم تذكير قبلها بربع ساعة.'
        : 'الحلقة أونلاين لكن أيامها أو وقت بدايتها غير محدد، فمش هيتجهز لها ميعاد تلقائي.'}</p>
      <div className={l.meetingActions}>
        <Btn as={Link} to={path} icon={Radio}>الحلقة المباشرة</Btn>
        <Btn variant="outline" icon={Copy} onClick={copy}>نسخ رابط الحلقة</Btn>
      </div>
    </div>
  );
}
