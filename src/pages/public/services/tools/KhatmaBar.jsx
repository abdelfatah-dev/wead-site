import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Target } from 'lucide-react';
import { Btn } from '../../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../../components/dashboard/DialogProvider.jsx';
import { khatmaPlan, read, write } from '../serviceData.js';
import { ar } from '../prayerUtils.js';
import t from './tools.module.css';

// شريط ورد الختمة داخل المصحف: يظهر فقط والقارئ داخل صفحات ورده الحالي
export default function KhatmaBar({ page }) {
  const { toast } = useDialogs();
  const [plan, setPlan] = useState(() => read('khatma', null));
  if (!plan?.days) return null;
  const { daily } = khatmaPlan(plan.days, plan.page, plan.sessions || 1);
  const from = plan.page + plan.done * daily;
  const to = Math.min(604, from + daily - 1);
  if (from > 604 || page < from || page > to) return null;
  const complete = () => {
    const next = { ...plan, done: plan.done + 1 };
    write('khatma', next);
    setPlan(next);
    toast(`أحسنت! سُجل ورد اليوم ${ar(next.done)}`);
  };
  return (
    <div className={t.wirdBar}>
      <Target size={20} aria-hidden="true" />
      <Link to="/services/khatma"><strong>ورد الختمة</strong><small>صفحة {ar(page - from + 1)} من {ar(to - from + 1)}</small></Link>
      <span className={t.progress} aria-hidden="true"><i style={{ width: `${((page - from + 1) / (to - from + 1)) * 100}%` }} /></span>
      {page === to && <Btn icon={Check} onClick={complete}>أتممت الورد</Btn>}
    </div>
  );
}
