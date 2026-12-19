import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarDays, CheckCircle2, Circle, GraduationCap, Info, Plus, RefreshCw, Target, TrendingUp } from 'lucide-react';
import { listPrograms } from '../../../services/api.js';
import Avatar from '../../../components/dashboard/Avatar.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import CoverArt from '../../../components/ui/CoverArt.jsx';
import { Btn, Segmented } from '../../../components/ui/Controls.jsx';
import { DELIVERY, PROGRAM_STATUS, datesText } from '../programs/programLabels.js';
import { VisitDetail } from './SupervisionTab.jsx';
import { Empty, Skeleton } from './shared.jsx';
import { ar, day, visitNames } from './eduUtils.js';
import s from './EducationV2Page.module.css';
import f from './forms.module.css';

const STAFF_AUDIENCE = ['teacher', 'supervisor'];

function Ring({ value, total }) {
  const pct = total ? value / total : 0;
  const r = 22, c = 2 * Math.PI * r;
  return (
    <span className={f.ring} role="img" aria-label={`${ar(value)} من ${ar(total)} مكتمل`}>
      <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r={r} /><circle cx="26" cy="26" r={r} style={{ strokeDasharray: c, strokeDashoffset: c * (1 - pct) }} /></svg>
      <b>{ar(Math.round(pct * 100))}٪</b>
    </span>
  );
}

// ===== خطط تحسين الأداء (مجمعة من الزيارات الإشرافية) =====
function Plans({ visits, halaqas }) {
  const [open, setOpen] = useState(null);
  const [now] = useState(() => Date.now());
  const plans = useMemo(() => {
    const map = new Map();
    for (const v of visits) {
      for (const a of v.improvement || []) {
        const key = String(v.teacher);
        if (!map.has(key)) map.set(key, { teacher: key, name: visitNames(v, halaqas).teacher, items: [] });
        map.get(key).items.push({ ...a, visit: v });
      }
    }
    return [...map.values()].map((p) => ({
      ...p,
      done: p.items.filter((a) => a.status === 'done').length,
      overdue: p.items.filter((a) => a.status !== 'done' && a.dueAt && new Date(a.dueAt).getTime() < now).length,
      items: p.items.sort((a, b) => (a.status === 'done') - (b.status === 'done') || new Date(a.dueAt || 8.64e15) - new Date(b.dueAt || 8.64e15)),
    })).sort((a, b) => b.overdue - a.overdue || (b.items.length - b.done) - (a.items.length - a.done));
  }, [visits, halaqas, now]);

  if (!plans.length) return <Empty icon={Target} title="لا توجد خطط تحسين حاليًا">تنشأ خطة تحسين المعلم من إجراءات الزيارة الإشرافية، وتظهر هنا لمتابعة تنفيذها ومواعيدها.</Empty>;
  return (
    <>
      <ul className={f.plans}>
        {plans.map((p) => (
          <li key={p.teacher} className={`${s.card} ${f.plan}`}>
            <header className={f.planTop}>
              <Avatar name={p.name} size={46} />
              <div><strong>{p.name}</strong><small>{ar(p.items.length)} إجراء{p.overdue ? '' : p.done === p.items.length ? ' · مكتملة' : ''}</small></div>
              <Ring value={p.done} total={p.items.length} />
            </header>
            {p.overdue > 0 && <p className={f.overdue}><AlertTriangle size={15} aria-hidden="true" />{ar(p.overdue)} إجراء تجاوز موعده</p>}
            <ul className={f.planItems}>
              {p.items.slice(0, 5).map((a, i) => {
                const late = a.status !== 'done' && a.dueAt && new Date(a.dueAt).getTime() < now;
                return (
                  <li key={i} className={a.status === 'done' ? f.itemDone : late ? f.itemLate : ''}>
                    {a.status === 'done' ? <CheckCircle2 size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}
                    <button type="button" onClick={() => setOpen(a.visit)}>{a.action}</button>
                    {a.dueAt && <small><CalendarDays size={13} aria-hidden="true" />{day(a.dueAt)}</small>}
                  </li>
                );
              })}
            </ul>
            {p.items.length > 5 && <small className={f.muted}>+ {ar(p.items.length - 5)} إجراء آخر</small>}
          </li>
        ))}
      </ul>
      {open && <VisitDetail visit={open} halaqas={halaqas} onClose={() => setOpen(null)} />}
    </>
  );
}

// ===== البرامج التدريبية للمعلمين =====
function Training({ role }) {
  const [state, setState] = useState({ loading: true, error: '', list: [] });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    listPrograms()
      .then((rows) => alive && setState({ loading: false, error: '', list: (rows || []).filter((p) => (p.audiences || []).some((a) => STAFF_AUDIENCE.includes(a))) }))
      .catch((e) => alive && setState({ loading: false, error: e.message || 'تعذر تحميل البرامج', list: [] }));
    return () => { alive = false; };
  }, [n]);
  if (state.loading) return <Skeleton rows={2} />;
  if (state.error) return <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>تعذر تحميل البرامج التدريبية</strong><p>{state.error}</p><Btn icon={RefreshCw} onClick={() => { setState((x) => ({ ...x, loading: true })); setN((x) => x + 1); }}>إعادة المحاولة</Btn></div>;
  return (
    <div className={s.stack}>
      {state.list.length ? (
        <ul className={f.programs}>
          {state.list.map((p) => {
            const st = PROGRAM_STATUS[p.status] || {};
            return (
              <li key={p._id}>
                <Link to={`/dashboard/programs/${p._id}`} className={f.program}>
                  <CoverArt seed={p._id} icon={GraduationCap} label={p.type?.name} height={104} />
                  <div className={f.programBody}>
                    <div className={s.rowTitle}><Badge tone={st.tone}>{st.label}</Badge><span className={s.meta}>{DELIVERY[p.deliveryMode]}</span></div>
                    <strong>{p.name}</strong>
                    {p.goal && <p>{p.goal}</p>}
                    <span className={s.meta}><CalendarDays size={14} aria-hidden="true" /> {datesText(p)}</span>
                    {p.planProgress?.total > 0 && (
                      <div className={s.progressRow}><div className={s.bar}><i style={{ width: `${p.planProgress.percent}%` }} /></div><span>الخطة {ar(p.planProgress.percent)}٪</span></div>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty icon={GraduationCap} title="لا توجد برامج تدريبية للمعلمين" action={role === 'admin' ? <Btn as={Link} to="/dashboard/programs/new" icon={Plus}>برنامج جديد</Btn> : null}>
          {role === 'admin' ? 'أنشئ برنامجًا وحدد «المعلمون» أو «المشرفون» ضمن الفئات المستهدفة ليظهر هنا.' : 'ستظهر هنا البرامج التدريبية الموجهة للمعلمين عند إطلاقها.'}
        </Empty>
      )}
      {role === 'admin' && (
        <p className={s.note}><Info size={16} aria-hidden="true" />تسجيل المعلمين في البرامج ومتابعة تقدمهم الفردي غير متاح بعد؛ التسجيل الحالي في البرامج مخصص للطلاب.</p>
      )}
    </div>
  );
}

export default function DevelopmentTab({ role, visits, halaqas }) {
  const staff = ['admin', 'supervisor'].includes(role);
  const [view, setView] = useState(staff ? 'plans' : 'training');
  return (
    <div className={s.stack}>
      {staff && (
        <Segmented label="تطوير المعلمين" value={view} onChange={setView} options={[
          { value: 'plans', label: 'خطط التحسين', icon: TrendingUp },
          { value: 'training', label: 'البرامج التدريبية', icon: GraduationCap },
        ]} />
      )}
      {view === 'plans' && staff ? <Plans visits={visits} halaqas={halaqas} /> : <Training role={role} />}
    </div>
  );
}
