import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { getLiveOps } from '../../../services/liveApi.js';
import { ar } from './liveUtils.js';
import l from './live.module.css';

const num = (n) => ar(Number(n || 0).toLocaleString('en-US')).replace(/,/g, '٬');

// رصيد البث لهذا الشهر (الإدارة): تقدير من فترات الاتصال المسجلة في واعد
export default function LiveUsage() {
  const [usage, setUsage] = useState(null);
  useEffect(() => { let alive = true; getLiveOps().then((d) => alive && setUsage(d?.usage || null)).catch(() => {}); return () => { alive = false; }; }, []);
  if (!usage) return null;
  const tone = usage.percent >= 100 ? 'bad' : usage.percent >= 80 ? 'warn' : 'ok';
  const reset = new Intl.DateTimeFormat('ar-EG', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(usage.resetsAt));
  return (
    <section className={l.usage} data-tone={tone} aria-label="رصيد البث">
      <div className={l.usageHead}>
        <div><small>المتبقي من رصيد البث هذا الشهر (تقريبي)</small><strong>{num(usage.remaining)} دقيقة</strong></div>
        <a href="https://cloud.livekit.io" target="_blank" rel="noopener noreferrer">الرقم الرسمي في LiveKit<ExternalLink size={14} aria-hidden="true" /></a>
      </div>
      <div className={l.usageBar} role="progressbar" aria-label="المستهلك" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, usage.percent)}><span style={{ inlineSize: `${Math.min(100, usage.percent)}%` }} /></div>
      <p className={l.muted}>
        استُهلك {num(usage.used)} من {num(usage.limit)} دقيقة ({ar(usage.percent)}٪) في {num(usage.meetings)} بث.
        {usage.meetingsLeft !== null && ` بنفس المتوسط يكفي حوالي ${num(usage.meetingsLeft)} بث كمان.`} يتجدد أول {reset}.
      </p>
      {usage.top.length > 0 && <p className={l.muted}>الأكثر استهلاكًا: {usage.top.map((t) => `${t.name} (${num(t.minutes)})`).join('، ')}</p>}
      <p className={l.muted}>كل شخص داخل البث بيتحسب عليه وقته: ١٠ أشخاص لمدة ساعة = ٦٠٠ دقيقة.</p>
    </section>
  );
}
