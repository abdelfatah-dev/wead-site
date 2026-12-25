import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Check, Pencil, PartyPopper, RotateCcw } from 'lucide-react';
import { Btn, Field, Segmented, Stepper } from '../../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../../components/dashboard/DialogProvider.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { khatmaPlan, read, write } from '../serviceData.js';
import { ar } from '../prayerUtils.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const DURATIONS = [7, 15, 30, 60];
const DATE = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
const DAY = 864e5;
const R = 52, C = 2 * Math.PI * R;

export default function KhatmaService() {
  const { confirm, toast } = useDialogs();
  const saved = read('khatma', null);
  const [plan, setPlan] = useState(() => (saved?.days ? saved : null));
  const [now] = useState(() => Date.now());
  const [editing, setEditing] = useState(!saved?.days);
  const [days, setDays] = useState(saved?.days || 30);
  const [start, setStart] = useState(saved?.page || 1);
  const [sessions, setSessions] = useState(saved?.sessions || 1);
  const preview = khatmaPlan(days, Number(start) || 1, Number(sessions) || 1);

  const persist = (p) => { setPlan(p); write('khatma', p); };
  const create = () => { persist({ page: Number(start) || 1, done: plan && plan.page === Number(start) ? plan.done : 0, days, sessions: Number(sessions) || 1, startedAt: plan?.startedAt && plan.page === Number(start) ? plan.startedAt : Date.now() }); setEditing(false); };

  if (editing || !plan) {
    return (
      <>
        <ServiceHead kind="khatma" />
        <div className={`${h.container} ${t.split}`}>
          <section className={t.panel} aria-labelledby="khatma-setup">
            <h2 id="khatma-setup" className={t.panelTitle}>{plan ? 'تعديل الخطة' : 'أنشئ خطتك في ثلاث خطوات'}</h2>
            <ol className={t.wizard}>
              <li>
                <Field label="١. مدة الختمة">
                  <Segmented full label="مدة الختمة" value={days} onChange={setDays} options={DURATIONS.map((d) => ({ value: d, label: `${ar(d)} يومًا` }))} />
                </Field>
              </li>
              <li>
                <Field label="٢. صفحة البداية" help="ابدأ من الصفحة ١ أو من حيث وصلت.">
                  <Stepper label="صفحة البداية" min={1} max={604} value={start} onChange={setStart} />
                </Field>
              </li>
              <li>
                <Field label="٣. عدد الجلسات يوميًا" help="لتوزيع الورد على أوقات اليوم.">
                  <Stepper label="عدد الجلسات يوميًا" min={1} max={6} value={sessions} onChange={setSessions} />
                </Field>
              </li>
            </ol>
            <div className={t.rowEnd}>
              {plan && <Btn variant="outline" onClick={() => setEditing(false)}>إلغاء</Btn>}
              <Btn large icon={Check} onClick={create}>{plan ? 'حفظ التعديل' : 'ابدأ الخطة'}</Btn>
            </div>
          </section>
          <aside className={`${t.panel} ${t.planPreview}`} aria-label="ملخص الخطة">
            <p className={t.kicker}>وردك اليومي</p>
            <strong className={t.bigNum}>{ar(preview.daily)}<small> صفحة</small></strong>
            <ul className={t.sessionList}>
              {preview.sessions.map((x, i) => <li key={i}><span>الجلسة {ar(i + 1)}</span><strong>{ar(x)} صفحة</strong></li>)}
            </ul>
            <p className={t.hint}>من الصفحة {ar(Number(start) || 1)} حتى ٦٠٤ خلال {ar(days)} يومًا.</p>
          </aside>
        </div>
      </>
    );
  }

  const p = khatmaPlan(plan.days, plan.page, plan.sessions);
  const total = 605 - plan.page;
  const readPages = Math.min(total, plan.done * p.daily);
  const finished = readPages >= total;
  const from = Math.min(604, plan.page + plan.done * p.daily);
  const to = Math.min(604, from + p.daily - 1);
  const pct = total ? readPages / total : 0;
  const sessionRanges = p.sessions.map((n, i) => {
    const a = from + p.sessions.slice(0, i).reduce((x, y) => x + y, 0);
    return [a, Math.min(604, a + n - 1)];
  }).filter(([a, b]) => a <= b);

  const left = Math.max(0, plan.days - plan.done);
  const finish = DATE.format(new Date(now + Math.max(0, left - 1) * DAY));
  const due = plan.startedAt ? Math.floor((now - plan.startedAt) / DAY) + 1 : 0;
  const late = due ? Math.max(0, Math.min(plan.days, due) - 1 - plan.done) : 0;
  const reading = read('quran-position', null)?.page;
  const reached = reading >= from && reading <= to ? reading : 0;

  const complete = () => {
    persist({ ...plan, done: plan.done + 1 });
    toast(`أحسنت! سُجل ورد اليوم ${ar(plan.done + 1)}`);
  };
  const restart = async () => {
    if (await confirm({ title: 'بدء ختمة جديدة؟', description: 'سيُمسح تقدم الخطة الحالية من هذا الجهاز.', confirmLabel: 'بدء من جديد' })) { write('khatma', null); setPlan(null); setEditing(true); setStart(1); }
  };

  return (
    <>
      <ServiceHead kind="khatma">
        <Btn variant="outline" icon={Pencil} onClick={() => setEditing(true)}>تعديل الخطة</Btn>
      </ServiceHead>
      <div className={`${h.container} ${t.split}`}>
        <section className={`${t.panel} ${t.wird}`} aria-live="polite">
          {finished ? (
            <div className={t.finished}>
              <PartyPopper size={40} aria-hidden="true" />
              <h2>تمت الختمة، تقبّل الله منك</h2>
              <p>أنهيت {ar(total)} صفحة في {ar(plan.done)} يومًا.</p>
              <Btn large icon={RotateCcw} onClick={restart}>ختمة جديدة</Btn>
            </div>
          ) : (
            <>
              <p className={t.kicker}>ورد اليوم {ar(plan.done + 1)} من {ar(plan.days)}</p>
              <h2 className={t.wirdRange}>من صفحة {ar(from)} إلى {ar(to)}</h2>
              <ul className={t.sessionList}>
                {sessionRanges.map(([a, b], i) => (
                  <li key={i}><span>الجلسة {ar(i + 1)}</span><Link to={`/services/quran?page=${a}`}>صفحة {ar(a)}{b > a ? ` – ${ar(b)}` : ''}</Link></li>
                ))}
              </ul>
              <div className={t.rowStack}>
                <Btn as={Link} to={`/services/quran?page=${from}`} large icon={BookOpen}>فتح ورد اليوم</Btn>
                <Btn variant="soft" large icon={Check} onClick={complete}>قرأت ورد اليوم</Btn>
              </div>
              {reached > 0 && <p className={t.reached}>وصلت في المصحف إلى صفحة {ar(reached)}، والباقي من الورد {ar(to - reached + 1)}. <Link to={`/services/quran?page=${reached}`}>أكمل القراءة</Link></p>}
              {late > 0 && <p className={t.warn}>فاتك {late === 1 ? 'ورد يوم' : late === 2 ? 'ورد يومين' : `ورد ${ar(late)} أيام`}. اقرأ وردًا إضافيًا متى تيسر، أو عدّل الخطة.</p>}
              <p className={t.hint}>عند آخر صفحة من الورد في المصحف يظهر زر «أتممت الورد». بهذا المعدل تختم {finish} بإذن الله.</p>
            </>
          )}
        </section>

        <aside className={`${t.panel} ${t.planStats}`} aria-label="تقدم الختمة">
          <div className={t.ring}>
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r={R} /><circle cx="60" cy="60" r={R} style={{ strokeDasharray: C, strokeDashoffset: C * (1 - pct) }} /></svg>
            <span><strong>{ar(Math.round(pct * 100))}٪</strong><small>من الختمة</small></span>
          </div>
          <dl className={t.stats}>
            <div><dt>صفحات مقروءة</dt><dd>{ar(readPages)}</dd></div>
            <div><dt>المتبقي</dt><dd>{ar(total - readPages)} صفحة</dd></div>
            <div><dt>أيام مكتملة</dt><dd>{ar(plan.done)} / {ar(plan.days)}</dd></div>
            <div><dt>الورد اليومي</dt><dd>{ar(p.daily)} صفحة</dd></div>
          </dl>
          {!finished && <Btn variant="danger" icon={RotateCcw} onClick={restart}>ختمة جديدة</Btn>}
        </aside>
      </div>
    </>
  );
}
