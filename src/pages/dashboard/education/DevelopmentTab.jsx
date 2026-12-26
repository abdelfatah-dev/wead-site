import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Award, CalendarDays, GraduationCap, Plus, RefreshCw, Save, Target, TrendingUp, UserPlus, Users } from 'lucide-react';
import { addProgramParticipants, getMyTraining, getProgram, listPrograms, listUsers, updateProgramParticipant } from '../../../services/api.js';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import Avatar from '../../../components/dashboard/Avatar.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import CoverArt from '../../../components/ui/CoverArt.jsx';
import Select from '../../../components/ui/Select.jsx';
import { Btn, Field, Segmented, Sheet, Slider, TextArea } from '../../../components/ui/Controls.jsx';
import { DELIVERY, PROGRAM_STATUS, datesText } from '../programs/programLabels.js';
import { ActionToggle, VisitDetail } from './SupervisionTab.jsx';
import { MoreButton } from './ListeningCard.jsx';
import { Empty, Skeleton } from './shared.jsx';
import { ar, day, idOf, visitNames } from './eduUtils.js';
import s from './EducationV2Page.module.css';
import f from './forms.module.css';

const STAFF_AUDIENCE = ['teacher', 'supervisor', 'all'];
const MEMBER_STATUS = { enrolled: ['ملتحق', 'info'], completed: ['أتم البرنامج', 'success'], withdrawn: ['منسحب', 'neutral'] };
const ROLE = { teacher: 'معلم', supervisor: 'مشرف' };

function Ring({ value, total }) {
  const pct = total ? value / total : 0;
  const r = 22, c = 2 * Math.PI * r;
  return (
    <span className={f.ring} role="img" aria-label={`${ar(Math.round(pct * 100))}٪ مكتمل`}>
      <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r={r} /><circle cx="26" cy="26" r={r} style={{ strokeDasharray: c, strokeDashoffset: c * (1 - pct) }} /></svg>
      <b>{ar(Math.round(pct * 100))}٪</b>
    </span>
  );
}

// تحميل مع حالات التحميل/الخطأ وإعادة المحاولة
function useLoad(loader) {
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    loader().then((data) => alive && setState({ loading: false, error: '', data })).catch((e) => alive && setState({ loading: false, error: e.message || 'تعذر التحميل', data: null }));
    return () => { alive = false; };
  }, [loader, n]);
  return { ...state, retry: () => { setState({ loading: true, error: '', data: null }); setN((x) => x + 1); }, set: (data) => setState((x) => ({ ...x, data })) };
}

const LoadError = ({ title, error, retry }) => (
  <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>{title}</strong><p>{error}</p><Btn icon={RefreshCw} onClick={retry}>إعادة المحاولة</Btn></div>
);

// ===== خطط تحسين الأداء (من الزيارات الإشرافية؛ الإنجاز يُحفظ في الخادم) =====
function Plans({ role, visits, halaqas, onVisit }) {
  const [open, setOpen] = useState(null);
  const [now] = useState(() => Date.now());
  const plans = useMemo(() => {
    const map = new Map();
    for (const v of visits) {
      for (const a of v.improvement || []) {
        const key = idOf(v.teacher);
        if (!map.has(key)) map.set(key, { teacher: key, name: visitNames(v, halaqas).teacher, items: [] });
        map.get(key).items.push({ action: a, visit: v });
      }
    }
    return [...map.values()].map((p) => ({
      ...p,
      done: p.items.filter((x) => x.action.status === 'done').length,
      overdue: p.items.filter((x) => x.action.status !== 'done' && x.action.dueAt && new Date(x.action.dueAt).getTime() < now).length,
      items: p.items.sort((a, b) => (a.action.status === 'done') - (b.action.status === 'done') || new Date(a.action.dueAt || 8.64e15) - new Date(b.action.dueAt || 8.64e15)),
    })).sort((a, b) => b.overdue - a.overdue || (b.items.length - b.done) - (a.items.length - a.done));
  }, [visits, halaqas, now]);

  if (!plans.length) return <Empty icon={Target} title={role === 'teacher' ? 'لا توجد خطة تحسين لك حاليًا' : 'لا توجد خطط تحسين حاليًا'}>تنشأ خطة التحسين من إجراءات الزيارة الإشرافية، وتظهر هنا لمتابعة تنفيذها ومواعيدها.</Empty>;
  return (
    <>
      <ul className={f.plans}>
        {plans.map((p) => (
          <li key={p.teacher} className={`${s.card} ${f.plan}`}>
            <header className={f.planTop}>
              <Avatar name={p.name} size={46} />
              <div><strong>{role === 'teacher' ? 'خطتي للتحسين' : p.name}</strong><small>{ar(p.done)} من {ar(p.items.length)} إجراء منجز</small></div>
              <Ring value={p.done} total={p.items.length} />
            </header>
            {p.overdue > 0 && <p className={f.overdue}><AlertTriangle size={15} aria-hidden="true" />{ar(p.overdue)} إجراء تجاوز موعده</p>}
            <ul className={f.actionList}>
              {p.items.map(({ action, visit }) => <li key={action._id}><ActionToggle visit={visit} action={action} onVisit={onVisit} /></li>)}
            </ul>
            <div className={f.planVisits}>
              {[...new Map(p.items.map((x) => [x.visit._id, x.visit])).values()].map((v) => (
                <button key={v._id} type="button" onClick={() => setOpen(v)}>زيارة {day(v.createdAt)}</button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {open && <VisitDetail visit={open} halaqas={halaqas} onClose={() => setOpen(null)} onVisit={onVisit} />}
    </>
  );
}

// ===== متابعة متدرب (الإدارة) =====
const draftOf = (m) => ({ status: m.status, progress: m.progress, rating: m.outcome?.rating || null, notes: m.outcome?.notes || '' });
function MemberRow({ program, member, onSaved }) {
  const { toast } = useDialogs();
  const [draft, setDraft] = useState(() => draftOf(member));
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(member));
  const save = async () => {
    setBusy(true);
    try {
      const saved = await updateProgramParticipant(program._id, member._id, { status: draft.status, progress: draft.progress, outcome: { rating: draft.rating, notes: draft.notes } });
      onSaved(saved);
      setDraft(draftOf(saved));
      toast('حُفظت متابعة المتدرب');
    } catch (e) { toast(e.message || 'تعذر الحفظ', 'error'); }
    setBusy(false);
  };
  const [label, tone] = MEMBER_STATUS[member.status] || MEMBER_STATUS.enrolled;
  return (
    <li className={f.member}>
      <div className={f.memberHead}>
        <Avatar name={member.user?.name || 'م'} size={40} />
        <div><strong>{member.user?.name || 'مستخدم'}</strong><small>{ROLE[member.user?.role] || ''}{member.enrolledAt ? ` · منذ ${day(member.enrolledAt)}` : ''}</small></div>
        <Badge tone={tone}>{label}</Badge>
      </div>
      <Segmented label={`حالة ${member.user?.name || ''}`} value={draft.status} onChange={(status) => setDraft((d) => ({ ...d, status, progress: status === 'completed' ? 100 : d.progress }))} options={Object.entries(MEMBER_STATUS).map(([value, [l]]) => ({ value, label: l }))} />
      <div className={f.progressField}>
        <span>التقدم</span>
        <Slider label="نسبة التقدم" value={draft.progress} min={0} max={100} step={5} valueText={`${draft.progress}٪`} onChange={(progress) => setDraft((d) => ({ ...d, progress }))} />
        <b>{ar(draft.progress)}٪</b>
      </div>
      <details className={f.outcome} open={Boolean(member.outcome?.rating || member.outcome?.notes)}>
        <summary>تقييم النتيجة</summary>
        <div className={f.rating} role="radiogroup" aria-label="تقييم النتيجة">
          {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={draft.rating === n} className={draft.rating && n <= draft.rating ? f.lit : ''} onClick={() => setDraft((d) => ({ ...d, rating: d.rating === n ? null : n }))}>{ar(n)}</button>)}
        </div>
        <TextArea rows={2} value={draft.notes} maxLength={500} placeholder="ملاحظات على أثر البرنامج في أداء المتدرب" aria-label="ملاحظات النتيجة" onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))} />
      </details>
      {dirty && <Btn icon={Save} onClick={save} disabled={busy} className={f.memberSave}>{busy ? 'جاري الحفظ…' : 'حفظ'}</Btn>}
    </li>
  );
}

function ParticipantsSheet({ program, onClose }) {
  const { toast } = useDialogs();
  const load = useCallback(() => getProgram(program._id), [program._id]);
  const detail = useLoad(load);
  const audiences = (program.audiences || []).join();
  const loadUsers = useCallback(async () => {
    const list = audiences.split(',');
    const wanted = list.includes('all') ? ['teacher', 'supervisor'] : ['teacher', 'supervisor'].filter((r) => list.includes(r));
    return (await Promise.all(wanted.map((role) => listUsers({ role, active: 'true' })))).flat();
  }, [audiences]);
  const users = useLoad(loadUsers);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const members = (detail.data?.contextualMembers || []).filter((m) => m.role === 'participant');
  const active = new Set(members.filter((m) => m.status !== 'withdrawn').map((m) => idOf(m.user)));
  const available = (users.data || []).filter((u) => !active.has(String(u._id)));
  const add = async () => {
    if (!pick) return;
    setBusy(true);
    try {
      const res = await addProgramParticipants(program._id, [pick]);
      detail.set({ ...detail.data, contextualMembers: [...(detail.data?.contextualMembers || []).filter((m) => m.role !== 'participant'), ...res.data] });
      setPick('');
      toast(res.added ? 'سُجّل المتدرب في البرنامج' : 'المتدرب مسجل بالفعل');
    } catch (e) { toast(e.message || 'تعذر التسجيل', 'error'); }
    setBusy(false);
  };
  const saved = (m) => detail.set({ ...detail.data, contextualMembers: detail.data.contextualMembers.map((x) => (x._id === m._id ? { ...x, ...m } : x)) });
  return (
    <Sheet wide title="متدربو البرنامج" subtitle={program.name} onClose={onClose}>
      <div className={f.addMember}>
        <Field label="تسجيل معلم أو مشرف">
          <Select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="اختر متدربًا" searchable disabled={users.loading || !available.length}>
            <option value="">{users.loading ? 'جاري التحميل…' : available.length ? 'اختر من القائمة' : 'لا يوجد آخرون متاحون'}</option>
            {available.map((u) => <option key={u._id} value={u._id}>{u.name} — {ROLE[u.role]}</option>)}
          </Select>
        </Field>
        <Btn icon={UserPlus} onClick={add} disabled={!pick || busy}>تسجيل</Btn>
      </div>
      {detail.loading ? <Skeleton rows={2} /> : detail.error ? <LoadError title="تعذر تحميل المتدربين" error={detail.error} retry={detail.retry} /> : members.length ? (
        <ul className={f.members}>{members.map((m) => <MemberRow key={m._id} program={program} member={m} onSaved={saved} />)}</ul>
      ) : <Empty icon={Users} title="لا يوجد متدربون بعد">سجّل المعلمين أو المشرفين المستهدفين ثم تابع تقدمهم وتقييم نتيجتهم.</Empty>}
    </Sheet>
  );
}

function ProgramCard({ program, footer }) {
  const st = PROGRAM_STATUS[program.status] || {};
  return (
    <div className={f.program}>
      <CoverArt image={program.image} seed={program._id} icon={GraduationCap} label={program.type?.name} height={104} />
      <div className={f.programBody}>
        <div className={s.rowTitle}><Badge tone={st.tone}>{st.label}</Badge><span className={s.meta}>{DELIVERY[program.deliveryMode]}</span></div>
        <strong>{program.name}</strong>
        {program.goal && <p>{program.goal}</p>}
        <span className={s.meta}><CalendarDays size={14} aria-hidden="true" /> {datesText(program)}</span>
        {footer}
      </div>
    </div>
  );
}

// الإدارة: البرامج الموجهة للمعلمين/المشرفين مع إدارة المتدربين
function AdminTraining() {
  const load = useCallback(async () => (await listPrograms()).filter((p) => (p.audiences || []).some((a) => STAFF_AUDIENCE.includes(a))), []);
  const list = useLoad(load);
  const [manage, setManage] = useState(null);
  if (list.loading) return <Skeleton rows={2} />;
  if (list.error) return <LoadError title="تعذر تحميل البرامج التدريبية" error={list.error} retry={list.retry} />;
  const count = (p) => (p.contextualMembers || []).filter((m) => m.role === 'participant' && m.status !== 'withdrawn').length;
  return (
    <>
      {list.data.length ? (
        <ul className={f.programs}>
          {list.data.map((p) => (
            <li key={p._id}>
              <ProgramCard program={p} footer={(
                <div className={f.programTools}>
                  <span className={s.meta}><Users size={14} aria-hidden="true" /> {ar(count(p))} متدرب</span>
                  <span className={f.grow} />
                  <Btn as={Link} variant="outline" to={`/dashboard/programs/${p._id}`}>التفاصيل</Btn>
                  <Btn variant="soft" icon={UserPlus} onClick={() => setManage(p)}>المتدربون</Btn>
                </div>
              )} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={GraduationCap} title="لا توجد برامج تدريبية للمعلمين" action={<Btn as={Link} to="/dashboard/programs/new" icon={Plus}>برنامج جديد</Btn>}>
          أنشئ برنامجًا وحدد «المعلمون» أو «المشرفون» ضمن الفئات المستهدفة، ثم سجّل المتدربين وتابع تقدمهم من هنا.
        </Empty>
      )}
      {manage && <ParticipantsSheet program={manage} onClose={() => { setManage(null); list.retry(); }} />}
    </>
  );
}

// المعلم/المشرف: برامجي التدريبية وتقدمي فيها
function MyTraining() {
  const list = useLoad(getMyTraining);
  if (list.loading) return <Skeleton rows={2} />;
  if (list.error) return <LoadError title="تعذر تحميل برامجك التدريبية" error={list.error} retry={list.retry} />;
  if (!list.data.length) return <Empty icon={GraduationCap} title="لست مسجلًا في برامج تدريبية بعد">عند تسجيلك من الإدارة في برنامج تدريبي سيظهر هنا مع تقدمك ونتيجتك.</Empty>;
  return (
    <ul className={f.programs}>
      {list.data.map((p) => {
        const m = p.membership || {};
        const [label, tone] = MEMBER_STATUS[m.status] || MEMBER_STATUS.enrolled;
        return (
          <li key={p._id}>
            <ProgramCard program={p} footer={(
              <div className={f.myProgress}>
                <div className={s.rowTitle}><Badge tone={tone}>{label}</Badge>{m.completedAt && <span className={s.meta}>أُنجز {day(m.completedAt)}</span>}</div>
                <div className={s.progressRow}><div className={s.bar} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.progress || 0} aria-label="تقدمي"><i style={{ width: `${m.progress || 0}%` }} /></div><span>{ar(m.progress || 0)}٪</span></div>
                {m.outcome?.rating && <p className={f.outcomeView}><Award size={15} aria-hidden="true" />تقييم النتيجة {ar(m.outcome.rating)} من ٥{m.outcome.notes ? ` — ${m.outcome.notes}` : ''}</p>}
              </div>
            )} />
          </li>
        );
      })}
    </ul>
  );
}

export default function DevelopmentTab({ role, visits, halaqas, onVisit, more }) {
  const [view, setView] = useState('plans');
  return (
    <div className={s.stack}>
      <Segmented label="تطوير المعلمين" value={view} onChange={setView} options={[
        { value: 'plans', label: role === 'teacher' ? 'خطتي للتحسين' : 'خطط التحسين', icon: TrendingUp },
        { value: 'training', label: role === 'admin' ? 'البرامج التدريبية' : 'برامجي التدريبية', icon: GraduationCap },
      ]} />
      {view === 'plans' ? <Plans role={role} visits={visits} halaqas={halaqas} onVisit={onVisit} /> : role === 'admin' ? <AdminTraining /> : <MyTraining />}
      {view === 'plans' && more?.hasMore && <><p className={f.muted}>الخطط مبنية على الزيارات المحملة؛ حمّل زيارات أقدم لإظهار إجراءاتها.</p><MoreButton list={more} /></>}
    </div>
  );
}
