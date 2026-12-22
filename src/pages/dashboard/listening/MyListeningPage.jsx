import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Headphones, Info, RefreshCw } from 'lucide-react';
import { listListening } from '../../../services/educationV2Api.js';
import { getUserRole } from '../../../services/api.js';
import { useAudioPlayer } from '../../../context/AudioPlayerContext.jsx';
import { useSelectedChild } from '../../../context/ChildContext.jsx';
import ChildSwitcher from '../../../components/dashboard/ChildSwitcher.jsx';
import { Btn, Segmented } from '../../../components/ui/Controls.jsx';
import { ListeningCard, MoreButton } from '../education/ListeningCard.jsx';
import { Empty, Skeleton } from '../education/shared.jsx';
import { playAssignment, usePaged } from '../education/eduUtils.js';
import s from '../education/EducationV2Page.module.css';
import f from '../education/forms.module.css';

// واجبات الاستماع للطالب (واجباته) ولولي الأمر (لكل ابن عبر مبدّل الأبناء). التشغيل يحتسب الاستماع المتصل فقط.
export default function MyListeningPage() {
  const role = getUserRole();
  const parent = role === 'parent';
  const { child } = useSelectedChild();
  const player = useAudioPlayer();
  const [status, setStatus] = useState('active');
  const fetcher = useCallback((p) => listListening(p), []);
  const params = useMemo(() => ({ status, ...(parent && child ? { student: child.id } : {}) }), [status, parent, child]);
  const list = usePaged(fetcher, params);

  // تحديث البطاقة فور احتساب تقدم جديد من المشغل
  const { replace } = list;
  useEffect(() => {
    const on = (e) => { const d = e.detail?.data; if (d?._id) replace(d); };
    window.addEventListener('waed:listening-progress', on);
    return () => window.removeEventListener('waed:listening-progress', on);
  }, [replace]);

  const playingId = player?.playing ? player?.assignment?.id : null;
  return (
    <div className={s.page}>
      <header className={s.head}>
        <div>
          <h1>واجبات الاستماع</h1>
          <p>{parent ? 'مقاطع أسندها المعلم لابنك ليستمع إليها، مع التقدم في كل واجب.' : 'استمع للمقطع كاملًا بعدد المرات المطلوبة؛ يُحفظ تقدمك وتتابع من حيث توقفت.'}</p>
        </div>
      </header>
      {parent && <ChildSwitcher />}
      <Segmented label="حالة الواجبات" value={status} onChange={setStatus} options={[{ value: 'active', label: 'الجارية' }, { value: 'completed', label: 'المكتملة' }, { value: 'all', label: 'الكل' }]} />
      {list.loading ? <Skeleton /> : list.error ? (
        <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>تعذر تحميل الواجبات</strong><p>{list.error}</p><Btn icon={RefreshCw} onClick={list.reload}>إعادة المحاولة</Btn></div>
      ) : list.items.length ? (
        <>
          <ul className={s.list}>
            {list.items.map((x) => <ListeningCard key={x._id} item={x} playing={playingId === x._id} onPlay={(item) => playAssignment(player, item)} />)}
          </ul>
          <MoreButton list={list} />
        </>
      ) : (
        <Empty icon={status === 'completed' ? CheckCircle2 : Headphones} title={status === 'active' ? 'لا توجد واجبات استماع حالية' : 'لا توجد واجبات بهذه الحالة'}>
          {status === 'active' ? 'عندما يسند المعلم مقطعًا للاستماع سيظهر هنا ويصلك إشعار.' : null}
        </Empty>
      )}
      <p className={s.note}><Info size={16} aria-hidden="true" />تُحتسب المرة عند الاستماع المتصل للمقطع كاملًا. الرجوع للخلف وتغيير السرعة مسموحان، أما القفز للأمام فيجعل تلك المرة لا تُحتسب.</p>
      <span className={f.grow} />
    </div>
  );
}
