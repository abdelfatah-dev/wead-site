import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CalendarPlus, Clock, Info, Radio, RefreshCw, Search, Users, Video, X } from 'lucide-react';
import { getUserRole, listStudents } from '../../../services/api.js';
import { cancelMeeting, createMeeting, listMeetings, searchInvitees, startMeeting } from '../../../services/liveApi.js';
import Badge from '../../../components/dashboard/Badge.jsx';
import Select from '../../../components/ui/Select.jsx';
import { Btn, ChipToggle, Field, Input, Segmented, Sheet, Stepper, Switch, TextArea } from '../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { Empty, Skeleton } from '../education/shared.jsx';
import { usePaged, useHalaqas } from '../education/eduUtils.js';
import LiveUsage from './LiveUsage.jsx';
import { END_REASON, STATUS, TYPE, ar, localInput, startsSoon, typesFor, when } from './liveUtils.js';
import s from '../education/EducationV2Page.module.css';
import l from './live.module.css';

const STAFF = ['admin', 'teacher', 'supervisor'];
const ROLE_AUD = [{ value: 'teacher', label: 'المعلمون' }, { value: 'supervisor', label: 'المشرفون' }, { value: 'admin', label: 'الإدارة' }];

function useStudents(halaqa) {
  const [got, setGot] = useState({ halaqa: '', list: [] });
  useEffect(() => {
    let alive = true;
    if (!halaqa) return undefined;
    listStudents({ halaqa, active: 'true', limit: 100 })
      .then((r) => alive && setGot({ halaqa, list: Array.isArray(r) ? r : r?.students || r?.data || [] }))
      .catch(() => alive && setGot({ halaqa, list: [] }));
    return () => { alive = false; };
  }, [halaqa]);
  return halaqa && got.halaqa === halaqa ? got.list : [];
}

function StaffPicker({ value, onChange }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState([]);
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => searchInvitees(q).then((r) => alive && setFound(r || [])).catch(() => {}), 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);
  const picked = new Map(value.map((u) => [u._id, u]));
  return (
    <div className={l.picker}>
      {value.length > 0 && (
        <ul className={l.chips}>
          {value.map((u) => <li key={u._id}>{u.name}<button type="button" aria-label={`إزالة ${u.name}`} onClick={() => onChange(value.filter((x) => x._id !== u._id))}><X size={14} /></button></li>)}
        </ul>
      )}
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم المعلم أو المشرف" aria-label="بحث في الطاقم" />
      <ul className={l.options}>
        {found.filter((u) => !picked.has(u._id)).slice(0, 8).map((u) => (
          <li key={u._id}><button type="button" onClick={() => onChange([...value, u])}>{u.name}<small>{u.role === 'teacher' ? 'معلم' : u.role === 'supervisor' ? 'مشرف' : 'إدارة'}</small></button></li>
        ))}
      </ul>
    </div>
  );
}

function CreateSheet({ role, halaqas, onClose, onDone }) {
  const { toast } = useDialogs();
  const types = typesFor(role);
  const [f, setF] = useState({ title: '', description: '', type: types[0], halaqa: halaqas.length === 1 ? halaqas[0]._id : '', at: localInput(), durationMin: 60, repeatWeeks: 1, students: [], staff: [], audienceRoles: ['teacher'], waitingRoom: types[0] === 'temporary', allowParents: ['halaqa', 'recitation_individual'].includes(types[0]), studentVideo: false, chat: true, restricted: true });
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const students = useStudents(f.halaqa);
  const [busy, setBusy] = useState(false);
  const needsHalaqa = ['halaqa', 'recitation_individual', 'recitation_group'].includes(f.type);
  const needsStudents = f.type.startsWith('recitation');
  const family = needsHalaqa;
  const submit = async () => {
    if (f.title.trim().length < 3) { toast('اكتب عنوانًا واضحًا للاجتماع', 'error'); return; }
    if (needsHalaqa && !f.halaqa) { toast('اختر الحلقة', 'error'); return; }
    if (needsStudents && !f.students.length) { toast('اختر الطالب أو الطلاب', 'error'); return; }
    if (f.type === 'recitation_individual' && f.students.length > 1) { toast('التسميع الفردي لطالب واحد — اختر «تسميع جماعي» لأكثر من طالب', 'error'); return; }
    setBusy(true);
    try {
      const body = {
        title: f.title.trim(), description: f.description.trim() || undefined, type: f.type,
        scheduledStart: new Date(f.at).toISOString(), durationMin: f.durationMin, repeatWeeks: f.repeatWeeks,
        halaqa: needsHalaqa ? f.halaqa : undefined,
        invitedStudents: needsStudents || (f.type === 'temporary' && f.students.length) ? f.students : [],
        invitedUsers: f.staff.map((u) => u._id), audienceRoles: f.type === 'staff' ? f.audienceRoles : [],
        settings: { waitingRoom: f.waitingRoom, allowParents: f.allowParents, studentVideo: f.studentVideo, chat: f.chat, speakingMode: f.restricted ? 'restricted' : 'open' },
      };
      const r = await createMeeting(body);
      toast(r.meta?.count > 1 ? `تمت جدولة ${ar(r.meta.count)} مواعيد وأُرسلت الدعوات` : 'تمت جدولة الاجتماع وأُرسلت الدعوات');
      onDone(r.data);
    } catch (e) { toast(e.message || 'تعذر إنشاء الاجتماع', 'error'); setBusy(false); }
  };
  return (
    <Sheet wide title="اجتماع مباشر جديد" subtitle="يصل المدعوين إشعار بالموعد، وتذكير قبل البدء بربع ساعة" onClose={onClose} footer={(
      <>
        <Btn variant="outline" onClick={onClose}>إلغاء</Btn>
        <Btn icon={CalendarPlus} onClick={submit} disabled={busy}>{busy ? 'جاري الحفظ…' : 'جدولة الاجتماع'}</Btn>
      </>
    )}>
      <Field label="نوع الاجتماع">
        <Select value={f.type} onChange={(e) => set({ type: e.target.value, students: [], restricted: ['halaqa', 'recitation_group'].includes(e.target.value), waitingRoom: e.target.value === 'temporary', allowParents: ['halaqa', 'recitation_individual'].includes(e.target.value) })} aria-label="نوع الاجتماع">
          {types.map((t) => <option key={t} value={t}>{TYPE[t]}</option>)}
        </Select>
      </Field>
      <Field label="العنوان" htmlFor="live-title"><Input id="live-title" value={f.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="مثال: حلقة الفجر — مراجعة جزء عم" /></Field>
      {needsHalaqa && (
        <Field label="الحلقة">
          <Select value={f.halaqa} onChange={(e) => set({ halaqa: e.target.value, students: [] })} aria-label="الحلقة" searchable={halaqas.length > 6}>
            <option value="">اختر الحلقة</option>
            {halaqas.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
          </Select>
        </Field>
      )}
      {(needsStudents || (f.type === 'temporary' && f.halaqa)) && (
        <Field label={f.type === 'recitation_individual' ? 'الطالب' : 'الطلاب'} help={students.length ? null : 'اختر الحلقة أولًا لعرض طلابها'}>
          <ChipToggle label="الطلاب" options={students.map((x) => ({ value: x._id, label: x.fullName }))} value={f.students} onChange={(v) => set({ students: f.type === 'recitation_individual' ? v.slice(-1) : v })} />
        </Field>
      )}
      {f.type === 'temporary' && !f.halaqa && halaqas.length > 0 && (
        <Field label="دعوة طلاب من حلقة (اختياري)">
          <Select value={f.halaqa} onChange={(e) => set({ halaqa: e.target.value, students: [] })} aria-label="حلقة الطلاب">
            <option value="">بدون طلاب</option>
            {halaqas.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
          </Select>
        </Field>
      )}
      {f.type === 'staff' && (
        <Field label="الأدوار المدعوة"><ChipToggle label="الأدوار" options={ROLE_AUD} value={f.audienceRoles} onChange={(v) => set({ audienceRoles: v })} /></Field>
      )}
      {['staff', 'temporary', 'halaqa', 'recitation_group'].includes(f.type) && (
        <Field label={f.type === 'staff' || f.type === 'temporary' ? 'مدعوون من الطاقم' : 'مساعدون من الطاقم (اختياري)'}><StaffPicker value={f.staff} onChange={(v) => set({ staff: v })} /></Field>
      )}
      <div className={l.formGrid}>
        <Field label="الموعد" htmlFor="live-at"><Input id="live-at" type="datetime-local" value={f.at} onChange={(e) => set({ at: e.target.value })} /></Field>
        <Field label="المدة (دقيقة)"><Stepper label="المدة بالدقائق" value={f.durationMin} min={5} max={360} step={5} onChange={(v) => set({ durationMin: v })} /></Field>
        <Field label="تكرار أسبوعي" help="عدد المواعيد بنفس اليوم والساعة"><Stepper label="عدد الأسابيع" value={f.repeatWeeks} min={1} max={12} onChange={(v) => set({ repeatWeeks: v })} /></Field>
      </div>
      <Field label="وصف (اختياري)"><TextArea value={f.description} maxLength={1000} onChange={(e) => set({ description: e.target.value })} /></Field>
      <div className={l.switches}>
        <Switch checked={f.waitingRoom} onChange={(v) => set({ waitingRoom: v })}>غرفة انتظار: لا يدخل أحد إلا بعد قبوله</Switch>
        {family && <Switch checked={f.restricted} onChange={(v) => set({ restricted: v })}>التحدث بإذن المعلم (الطلاب يرفعون أيديهم)</Switch>}
        {family && <Switch checked={f.allowParents} onChange={(v) => set({ allowParents: v })}>السماح لولي الأمر بالحضور مرافقًا لابنه</Switch>}
        {family && <Switch checked={f.studentVideo} onChange={(v) => set({ studentVideo: v })}>السماح بكاميرا الطلاب (الافتراضي صوت فقط لتوفير البيانات)</Switch>}
        <Switch checked={f.chat} onChange={(v) => set({ chat: v })}>دردشة عامة داخل الاجتماع</Switch>
      </div>
      <p className={s.note}><Info size={16} aria-hidden="true" />التسجيل غير مفعل. الدردشة عامة للجميع فقط ولا تُحفظ بعد انتهاء الاجتماع، ولا توجد رسائل خاصة داخل الغرفة.</p>
    </Sheet>
  );
}

function MeetingRow({ m, onStart, onCancel }) {
  const [label, tone] = STATUS[m.status] || STATUS.scheduled;
  const live = m.status === 'live';
  return (
    <li className={l.meeting} data-live={live || undefined}>
      <Link to={`/dashboard/live/${m._id}`} className={l.meetingMain}>
        <span className={`${s.rowIcon} ${live ? s.on : ''}`}>{live ? <Radio size={20} aria-hidden="true" /> : <Video size={20} aria-hidden="true" />}</span>
        <span className={s.rowMain}>
          <span className={s.rowTitle}><strong>{m.title}</strong><Badge tone={tone}>{label}</Badge><Badge tone="neutral">{TYPE[m.type]}</Badge></span>
          <span className={s.meta}><Clock size={13} aria-hidden="true" /> {when(m.scheduledStart)} · {ar(m.durationMin)} دقيقة{m.halaqa?.name ? ` · ${m.halaqa.name}` : ''}{m.host?.name ? ` · ${m.host.name}` : ''}</span>
          {m.endReason && <span className={s.meta}>{END_REASON[m.endReason]}</span>}
          {m.me?.label && !m.me.moderator && <span className={s.meta}>تدخل بصفة: {m.me.label}</span>}
        </span>
      </Link>
      <div className={l.meetingActions}>
        {live && m.me?.canJoin && <Btn as={Link} to={`/dashboard/live/${m._id}`} icon={Radio}>انضم الآن</Btn>}
        {m.status === 'scheduled' && m.me?.moderator && <Btn variant={startsSoon(m) ? 'primary' : 'soft'} onClick={() => onStart(m)}>ابدأ الآن</Btn>}
        {m.status === 'scheduled' && m.me?.moderator && <Btn variant="outline" onClick={() => onCancel(m)}>إلغاء</Btn>}
      </div>
    </li>
  );
}

// لوحة WAED Live: المباشر الآن، القادم، السجل — كل دور يرى ما يخصه فقط (يحدده الخادم)
export default function LivePage() {
  const role = getUserRole();
  const staff = STAFF.includes(role);
  const navigate = useNavigate();
  const { confirm, toast } = useDialogs();
  const halaqas = useHalaqas().list;
  const [tab, setTab] = useState('upcoming');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [open, setOpen] = useState(false);
  const [meta, setMeta] = useState({});
  const fetcher = useCallback(async (p) => { const r = await listMeetings(p); setMeta(r.meta); return r; }, []);
  const params = useMemo(() => ({ tab, ...(q.trim() ? { q: q.trim() } : {}), ...(type ? { type } : {}) }), [tab, q, type]);
  const list = usePaged(fetcher, params);
  // تحديث هادئ كل دقيقة (حالة المباشر والمواعيد)
  useEffect(() => { const t = setInterval(() => list.reload(), 60 * 1000); return () => clearInterval(t); }, [list]);

  // رابط الحلقة الثابت (?halaqa=): يفتح بثها الجاري، أو أقرب ميعاد لها
  const [search, setSearch] = useSearchParams();
  const linked = search.get('halaqa');
  useEffect(() => {
    if (!linked) return undefined;
    let alive = true;
    (async () => {
      try {
        for (const t of ['live', 'upcoming']) {
          const found = (await listMeetings({ tab: t, halaqa: linked, limit: 1 })).data[0];
          if (!alive) return;
          if (found) { navigate(`/dashboard/live/${found._id}`, { replace: true }); return; }
        }
        toast('مفيش بث جاري أو ميعاد قريب للحلقة دي', 'info');
      } catch (e) { if (alive) toast(e.message, 'error'); }
      if (alive) setSearch({}, { replace: true });
    })();
    return () => { alive = false; };
  }, [linked, navigate, setSearch, toast]);

  const onStart = async (m) => {
    try { await startMeeting(m._id); navigate(`/dashboard/live/${m._id}`); } catch (e) { toast(e.message, 'error'); }
  };
  const onCancel = async (m) => {
    if (!(await confirm({ title: 'إلغاء الاجتماع؟', description: `سيصل المدعوين إشعار بإلغاء «${m.title}».`, confirmLabel: 'إلغاء الاجتماع', danger: true }))) return;
    try { await cancelMeeting(m._id); toast('أُلغي الاجتماع'); list.reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className={s.page}>
      <header className={s.head}>
        <div>
          <h1>WAED Live</h1>
          <p>{staff ? 'الحلقات والتسميع واجتماعات الطاقم مباشرة داخل واعد: جدولة، دعوات، إدارة الغرفة، وحضور يراجعه المعلم.' : 'حلقاتك وجلسات التسميع المباشرة. ادخل من هنا عند بدء الجلسة.'}</p>
        </div>
        {staff && <Btn icon={CalendarPlus} onClick={() => setOpen(true)}>اجتماع جديد</Btn>}
      </header>
      {meta.mediaConfigured === false && staff && (
        <p className={s.note}><AlertTriangle size={16} aria-hidden="true" />خادم البث غير مهيأ على هذا الخادم بعد. يمكنك الجدولة، لكن بدء الاجتماعات يتطلب تفعيل خدمة البث من الإدارة.</p>
      )}
      {role === 'admin' && <LiveUsage />}
      <div className={l.toolbar}>
        <Segmented label="عرض" value={tab} onChange={setTab} options={[
          { value: 'live', label: meta.liveCount ? `مباشر الآن (${ar(meta.liveCount)})` : 'مباشر الآن' },
          { value: 'upcoming', label: 'القادمة' },
          { value: 'history', label: 'السابقة' },
        ]} />
        <div className={l.search}>
          <Search size={16} aria-hidden="true" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالعنوان" aria-label="بحث بالعنوان" />
        </div>
        <Select value={type} onChange={(e) => setType(e.target.value)} aria-label="النوع">
          <option value="">كل الأنواع</option>
          {Object.entries(TYPE).filter(([k]) => staff || k !== 'staff').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      {list.loading ? <Skeleton /> : list.error ? (
        <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>تعذر تحميل الاجتماعات</strong><p>{list.error}</p><Btn icon={RefreshCw} onClick={list.reload}>إعادة المحاولة</Btn></div>
      ) : !list.items.length ? (
        <Empty icon={tab === 'live' ? Radio : Users} title={tab === 'live' ? 'لا يوجد بث مباشر الآن' : tab === 'upcoming' ? 'لا توجد اجتماعات قادمة' : 'لا يوجد سجل بعد'} action={staff && tab !== 'history' ? <Btn variant="soft" onClick={() => setOpen(true)}>جدولة اجتماع</Btn> : null}>
          {staff ? 'جدول حلقة مباشرة أو تسميعًا أو اجتماعًا للطاقم، أو ابدأ بثًا من صفحة الجلسة.' : 'عندما يجدول المعلم جلسة مباشرة سيصلك إشعار وتظهر هنا.'}
        </Empty>
      ) : (
        <>
          <ul className={s.list}>{list.items.map((m) => <MeetingRow key={m._id} m={m} onStart={onStart} onCancel={onCancel} />)}</ul>
          {list.hasMore && <Btn variant="outline" onClick={list.loadMore} disabled={list.more}>{list.more ? 'جاري التحميل…' : 'عرض المزيد'}</Btn>}
        </>
      )}
      {open && <CreateSheet role={role} halaqas={halaqas} onClose={() => setOpen(false)} onDone={(m) => { setOpen(false); setTab('upcoming'); list.reload(); if (m?._id && startsSoon(m)) navigate(`/dashboard/live/${m._id}`); }} />}
    </div>
  );
}
