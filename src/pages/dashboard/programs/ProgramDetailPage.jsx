import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpenText, ExternalLink, ImagePlus, Pencil, Plus, UserPlus } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import CoverArt from '../../../components/ui/CoverArt.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import {
  addEnrollments, bulkEnrollments, createProgramGroup, getProgram, listStudents, listUsers,
  markProgramUnit, updateProgram, updateProgramGroup,
} from '../../../services/api.js';
import { DAY_NAMES, scheduleText } from '../../../utils/education.js';
import { formatAge, formatDate } from '../../../utils/format.js';
import { selectableRow } from '../../../utils/rowSelect.js';
import PickRow, { PickList } from '../../../components/ui/PickRow.jsx';
import { Tabs } from '../family/shared.jsx';
import { ProgramForm } from './ProgramForm.jsx';
import ProgramsReport from './ProgramsReport.jsx';
import { BULK_ACTIONS, DELIVERY, ENROLLMENT_STATUS, HISTORY_ACTIONS, PROGRAM_STATUS, datesText, statusLabel } from './programLabels.js';
import s from '../family/family.module.css';
import p from './programs.module.css';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';

export default function ProgramDetailPage() {
  const { programId } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const setTab = (value) => setParams(value === 'overview' ? {} : { tab: value }, { replace: true });
  const { data, error, reload } = useLoader(() => getProgram(programId), [programId]);
  const [editing, setEditing] = useState(false);

  if (error) return <div className={s.page}><Link to="/dashboard/programs" className={s.back}><ArrowRight size={16} />البرامج</Link><Card><EmptyState>{error}</EmptyState></Card></div>;
  if (!data) return <div className={s.page}><Card><EmptyState>جاري التحميل...</EmptyState></Card></div>;
  const admin = data.access.admin;
  const pending = data.pendingCount;
  const tabs = [
    { key: 'overview', label: 'نظرة عامة' },
    { key: 'groups', label: 'المجموعات', count: data.groups.length },
    { key: 'enrollments', label: 'الطلاب والتسجيل', count: pending },
    { key: 'plan', label: 'الخطة' },
    { key: 'report', label: 'التقرير' },
  ];

  return (
    <div className={s.page}>
      <Link to="/dashboard/programs" className={s.back}><ArrowRight size={16} aria-hidden="true" />البرامج</Link>
      <div className={s.pageHead}>
        <div>
          <h2>{data.name}</h2>
          <p className={p.row}>
            <Badge tone={PROGRAM_STATUS[data.status]?.tone}>{PROGRAM_STATUS[data.status]?.label}</Badge>
            <span>{data.type?.name}</span><span>· {DELIVERY[data.deliveryMode]}</span><span>· {datesText(data)}</span>
          </p>
        </div>
      </div>
      {!(editing && tab === 'overview') && (data.image || admin) && (
        <div className={p.banner}>
          <CoverArt image={data.image} seed={data._id} icon={BookOpenText} height="100%" />
          {admin && <button type="button" className={p.bannerBtn} onClick={() => { setTab('overview'); setEditing(true); }}><ImagePlus size={16} aria-hidden="true" />{data.imageId ? 'تغيير الصورة' : 'إضافة صورة'}</button>}
        </div>
      )}
      <Tabs tabs={tabs} value={tab} onChange={setTab} label="أقسام البرنامج" />
      {tab === 'overview' && <Overview program={data} admin={admin} editing={editing} setEditing={setEditing} onSaved={reload} />}
      {tab === 'groups' && <Groups program={data} admin={admin} onChanged={reload} />}
      {tab === 'enrollments' && <Enrollments program={data} admin={admin} onChanged={reload} />}
      {tab === 'plan' && <Plan program={data} onChanged={reload} />}
      {tab === 'report' && <ProgramsReport admin={admin} fixedProgram={data._id} />}
    </div>
  );
}

function Overview({ program, admin, editing, setEditing, onSaved }) {
  if (editing) {
    return <Card title="تعديل البرنامج"><ProgramForm program={program} onSaved={() => { setEditing(false); onSaved(); window.scrollTo(0, 0); }} onCancel={() => setEditing(false)} /></Card>;
  }
  const facts = [
    ['الفئة المستهدفة', program.audience], ['الهدف', program.goal], ['شروط الالتحاق', program.requirements],
    ['السعة', program.capacity ? `${program.seatsTaken} من ${program.capacity} مقعد` : 'غير محددة'],
    ['معلمو البرنامج', program.teachers.map((t) => t.name).join('، ')], ['مشرفو البرنامج', program.supervisors.map((t) => t.name).join('، ')],
    ['تسجيل أولياء الأمور', program.parentRegistration ? 'متاح عند فتح التسجيل' : 'غير متاح'],
  ];
  return (
    <div className={s.grid}>
      <Card title="بيانات البرنامج" className={s.span8} action={admin && <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={() => setEditing(true)}><Pencil size={14} aria-hidden="true" />تعديل</button>}>
        {program.description && <p className={s.sentence} style={{ marginBottom: 12 }}>{program.description}</p>}
        <ul className={s.list}>
          {facts.map(([label, value]) => (
            <li key={label} className={s.item}><div className={s.itemMain}><small>{label}</small><strong>{value || '—'}</strong></div></li>
          ))}
        </ul>
      </Card>
      <Card title="بالأرقام" className={s.span4}>
        <div className={s.stats}>
          <div className={s.stat}><small>المجموعات</small><strong>{program.groupsCount}</strong></div>
          <div className={s.stat}><small>الملتحقون</small><strong>{program.enrolledCount}</strong></div>
          <div className={s.stat}><small>طلبات جديدة</small><strong className={program.pendingCount ? s.warn : ''}>{program.pendingCount}</strong></div>
          <div className={s.stat}><small>في انتظار التوزيع</small><strong>{program.enrollmentCounts.awaiting_group || 0}</strong></div>
          <div className={s.stat}><small>تقدم الخطة</small><strong>{program.planProgress.percent === null ? '—' : `${program.planProgress.percent}%`}</strong></div>
        </div>
      </Card>
    </div>
  );
}

// ===== المجموعات =====
function Groups({ program, admin, onChanged }) {
  const [editing, setEditing] = useState(null);
  return (
    <Card title="المجموعات" action={admin && <button type="button" className={`${s.btnPrimary} ${s.btnSmall}`} onClick={() => setEditing({})}><Plus size={15} aria-hidden="true" />مجموعة جديدة</button>}>
      {program.groups.length ? (
        <div className={p.cards}>
          {program.groups.map((group) => (
            <div key={group._id} className={p.card}>
              <div className={p.row}>
                <Badge tone={group.active ? 'success' : 'neutral'}>{group.active ? 'نشطة' : 'متوقفة'}</Badge>
                <span>{DELIVERY[group.deliveryMode]}</span>
                {group.full && <Badge tone="warning">مكتملة العدد</Badge>}
              </div>
              <h3>{group.name}</h3>
              <span className={p.row}>المعلم: {group.teacher?.name || '—'}{group.supervisor ? ` · المشرف: ${group.supervisor.name}` : ''}</span>
              <span className={p.row}>{scheduleText(group)}{group.location ? ` · ${group.location}` : ''}</span>
              <span className={p.row}>{group.enrolledCount} ملتحق{group.capacity ? ` من ${group.capacity}` : ''}{group.suspendedCount ? ` · ${group.suspendedCount} موقوف` : ''}</span>
              {group.meetingLink && <a className={p.linkOut} href={group.meetingLink} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden="true" />رابط الاجتماع</a>}
              {group.deliveryMode !== 'in_person' && !group.meetingLink && <span className={s.warn} style={{ fontSize: 12.5 }}>لم يُضف رابط الاجتماع بعد</span>}
              <div className={s.actions}>
                <Link to={`/dashboard/halaqas/${group._id}`} className={`${s.btn} ${s.btnSmall}`}>الجلسات والحضور</Link>
                {admin && <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={() => setEditing(group)}>تعديل</button>}
              </div>
            </div>
          ))}
        </div>
      ) : <EmptyState>{admin ? 'لا توجد مجموعات بعد. أضف مجموعة ثم وزّع الطلاب عليها.' : 'لا توجد مجموعات ضمن صلاحياتك.'}</EmptyState>}
      {editing && <GroupModal program={program} group={editing._id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onChanged(); }} />}
    </Card>
  );
}

function GroupModal({ program, group, onClose, onSaved }) {
  const teachers = useLoader(() => listUsers({ role: 'teacher', active: 'true' }), []);
  const supervisors = useLoader(() => listUsers({ role: 'supervisor', active: 'true' }), []);
  const [form, setForm] = useState(() => ({
    name: group?.name || '',
    teacher: group?.teacher?._id || '',
    supervisor: group?.supervisor?._id || '',
    deliveryMode: group?.deliveryMode || (program.deliveryMode === 'online' ? 'online' : 'in_person'),
    days: group?.days || [],
    startTime: group?.startTime || '',
    location: group?.location || '',
    meetingLink: group?.meetingLink || '',
    capacity: group?.capacity ?? '',
    active: group?.active ?? true,
  }));
  const [state, setState] = useState({ busy: false, error: '' });
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));
  const toggleDay = (day) => setForm((current) => ({ ...current, days: current.days.includes(day) ? current.days.filter((d) => d !== day) : [...current.days, day].sort() }));
  const submit = async (event) => {
    event.preventDefault();
    setState({ busy: true, error: '' });
    const body = { ...form, supervisor: form.supervisor || null, capacity: form.capacity === '' ? null : Number(form.capacity), meetingLink: form.meetingLink.trim() || null, startTime: form.startTime || null };
    try {
      if (group) await updateProgramGroup(program._id, group._id, body);
      else await createProgramGroup(program._id, body);
      onSaved();
    } catch (err) { setState({ busy: false, error: err.message }); }
  };
  return (
    <Modal title={group ? `تعديل ${group.name}` : 'مجموعة جديدة'} onClose={onClose}>
      <form className={s.form} onSubmit={submit}>
        <label className={s.field}>اسم المجموعة<input className={s.input} value={form.name} onChange={set('name')} required maxLength={100} /></label>
        <label className={s.field}>المعلم
          <Select className={s.select} value={form.teacher} onChange={set('teacher')} required>
            <option value="">اختر المعلم</option>
            {(teachers.data || []).map((user) => <option key={user._id} value={user._id}>{user.name}</option>)}
          </Select>
        </label>
        <label className={s.field}>المشرف
          <Select className={s.select} value={form.supervisor} onChange={set('supervisor')}>
            <option value="">بدون مشرف</option>
            {(supervisors.data || []).map((user) => <option key={user._id} value={user._id}>{user.name}</option>)}
          </Select>
        </label>
        <label className={s.field}>طريقة التقديم
          <Select className={s.select} value={form.deliveryMode} onChange={set('deliveryMode')}>
            {Object.entries(DELIVERY).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
        </label>
        <div className={s.field}>الأيام
          <div className={p.checks}>{DAY_NAMES.map((name, day) => <label key={name} className={s.check}><input type="checkbox" checked={form.days.includes(day)} onChange={() => toggleDay(day)} />{name}</label>)}</div>
        </div>
        <label className={s.field}>وقت البداية<input className={s.input} type="time" value={form.startTime} onChange={set('startTime')} /></label>
        {form.deliveryMode !== 'online' && <label className={s.field}>المكان<input className={s.input} value={form.location} onChange={set('location')} maxLength={120} /></label>}
        {form.deliveryMode !== 'in_person' && (
          <label className={s.field}>رابط الاجتماع <small>رابط https فقط. لا تضع كلمات مرور أو بيانات دخول. يظهر للمعلم والمشرف والطلاب الملتحقين وأولياء أمورهم فقط.</small>
            <input className={s.input} type="url" dir="ltr" value={form.meetingLink} onChange={set('meetingLink')} placeholder="https://" maxLength={500} />
          </label>
        )}
        <label className={s.field}>السعة <small>(اختياري)</small><input className={s.input} type="number" min={1} max={1000} value={form.capacity} onChange={set('capacity')} /></label>
        {group && <label className={s.check}><input type="checkbox" checked={form.active} onChange={set('active')} />المجموعة نشطة</label>}
        {state.error && <p className={s.error} role="alert">{state.error}</p>}
        <button type="submit" className={s.btnPrimary} disabled={state.busy}>{state.busy ? 'جاري الحفظ...' : 'حفظ'}</button>
      </form>
    </Modal>
  );
}

// ===== التسجيلات والعمليات الجماعية =====
function Enrollments({ program, admin, onChanged }) {
  const { confirm } = useDialogs();
  const [filter, setFilter] = useState({ status: '', group: '', q: '' });
  const [selected, setSelected] = useState([]);
  const [adding, setAdding] = useState(false);
  const [bulk, setBulk] = useState({ action: '', group: '', message: '' });
  const [preview, setPreview] = useState(null);
  const [history, setHistory] = useState(null);
  const [state, setState] = useState({ busy: false, error: '', message: '' });

  const rows = useMemo(() => program.enrollments.filter((item) => (!filter.status || item.status === filter.status)
    && (!filter.group || (filter.group === 'none' ? !item.group : item.group?._id === filter.group))
    && (!filter.q || item.student?.fullName.includes(filter.q.trim()))), [program.enrollments, filter]);
  const spec = BULK_ACTIONS.find((item) => item.value === bulk.action);
  const allOn = rows.length > 0 && rows.every((row) => selected.includes(row._id));
  const toggle = (id) => setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  const setF = (key) => (event) => setFilter((current) => ({ ...current, [key]: event.target.value }));

  const body = (extra = {}) => ({ action: bulk.action, ids: selected, group: bulk.group || undefined, message: bulk.message.trim() || undefined, ...extra });
  const runPreview = async () => {
    setState({ busy: true, error: '', message: '' });
    try { setPreview(await bulkEnrollments(program._id, body({ preview: true }))); setState({ busy: false, error: '', message: '' }); } catch (err) { setState({ busy: false, error: err.message, message: '' }); }
  };
  const apply = async (override) => {
    setState({ busy: true, error: '', message: '' });
    try {
      const result = await bulkEnrollments(program._id, body({ override }));
      setPreview(null);
      setSelected([]);
      setState({ busy: false, error: '', message: `تم: ${result.summary.ok} · تم تخطي: ${result.summary.skipped}${result.summary.failed ? ` · فشل: ${result.summary.failed}` : ''}` });
      onChanged();
    } catch (err) { setState({ busy: false, error: err.message, message: '' }); }
  };
  const capacityIssue = preview?.items.some((item) => ['group_full', 'program_full'].includes(item.reason));

  return (
    <Card title="الطلاب والتسجيل" action={admin && <button type="button" className={`${s.btnPrimary} ${s.btnSmall}`} onClick={() => setAdding(true)}><UserPlus size={15} aria-hidden="true" />تسجيل طلاب</button>}>
      <div className={s.filters} style={{ marginBottom: 12 }}>
        <input className={`${s.input} ${s.search}`} placeholder="ابحث باسم الطالب" value={filter.q} onChange={setF('q')} aria-label="بحث" />
        <Select className={s.select} value={filter.status} onChange={setF('status')} aria-label="الحالة">
          <option value="">كل الحالات</option>
          {Object.entries(ENROLLMENT_STATUS).map(([key, item]) => <option key={key} value={key}>{item.label}{program.enrollmentCounts[key] ? ` (${program.enrollmentCounts[key]})` : ''}</option>)}
        </Select>
        <Select className={s.select} value={filter.group} onChange={setF('group')} aria-label="المجموعة">
          <option value="">كل المجموعات</option>
          <option value="none">بدون مجموعة</option>
          {program.groups.map((group) => <option key={group._id} value={group._id}>{group.name}</option>)}
        </Select>
      </div>
      {state.message && <p className={s.success} role="status">{state.message}</p>}
      {rows.length ? (
        <div className={p.tableWrap}>
          <table className={`${p.table} ${p.responsive}`}>
            <thead>
              <tr>
                {admin && <th className={p.selectCell}><input type="checkbox" aria-label="تحديد الكل" checked={allOn} onChange={() => setSelected(allOn ? [] : rows.map((row) => row._id))} /></th>}
                <th>الطالب</th><th>الحالة</th><th>المجموعة</th><th>{admin ? 'ملاحظات' : 'تاريخ الالتحاق'}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row._id} {...(admin ? selectableRow(selected.includes(row._id), () => toggle(row._id)) : {})}>
                  {admin && <td className={p.selectCell}><input type="checkbox" aria-label={`تحديد ${row.student?.fullName}`} checked={selected.includes(row._id)} onChange={() => toggle(row._id)} /></td>}
                  <td><Link to={`/dashboard/students/${row.student?._id}`} style={{ color: 'var(--color-ink)', fontWeight: 600 }}>{row.student?.fullName}</Link>{row.source === 'parent' && <small className={s.note}> · طلب ولي أمر</small>}</td>
                  <td><Badge tone={ENROLLMENT_STATUS[row.status]?.tone}>{statusLabel(row.status)}</Badge></td>
                  <td>{row.group?.name || '—'}</td>
                  <td>
                    {admin ? (
                      <>
                        {row.parentNote && <small className={s.note} style={{ display: 'block' }}>ولي الأمر: {row.parentNote}</small>}
                        {row.adminMessage && <small className={s.note} style={{ display: 'block' }}>رسالة المركز: {row.adminMessage}</small>}
                        <button type="button" className={s.linkBtn} onClick={() => setHistory(row)}>السجل ({row.history?.length || 0})</button>
                      </>
                    ) : (row.joinedAt || '—')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState>{program.enrollments.length ? 'لا توجد نتائج بهذه التصفية.' : 'لا يوجد طلاب مسجلون بعد.'}</EmptyState>}

      {admin && selected.length > 0 && (
        <div className={p.bulkBar} role="region" aria-label="عملية جماعية">
          <strong style={{ fontSize: 13 }}>{selected.length} محدد</strong>
          <Select className={s.select} value={bulk.action} onChange={(e) => { setBulk({ action: e.target.value, group: '', message: '' }); setPreview(null); }} aria-label="العملية">
            <option value="">اختر العملية</option>
            {BULK_ACTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </Select>
          {spec?.group && (
            <Select className={s.select} value={bulk.group} onChange={(e) => setBulk((c) => ({ ...c, group: e.target.value }))} aria-label="المجموعة">
              <option value="">{spec.group === 'optional' ? 'بدون مجموعة (انتظار التوزيع)' : 'اختر المجموعة'}</option>
              {program.groups.filter((g) => g.active).map((g) => <option key={g._id} value={g._id}>{g.name}{g.capacity ? ` (${g.seatsLeft} مقعد متاح)` : ''}</option>)}
            </Select>
          )}
          {spec?.message && <input className={s.input} style={{ flex: '1 1 200px', width: 'auto' }} value={bulk.message} onChange={(e) => setBulk((c) => ({ ...c, message: e.target.value }))} placeholder={spec.message === true ? 'المعلومات المطلوبة من ولي الأمر' : 'سبب الرفض (يظهر لولي الأمر)'} maxLength={500} aria-label="الرسالة" />}
          <button type="button" className={`${s.btnPrimary} ${s.btnSmall}`} style={{ background: 'var(--color-yellow)', borderColor: 'var(--color-yellow)', color: 'var(--color-ink)' }}
            disabled={state.busy || !bulk.action || (spec?.group === 'required' && !bulk.group) || (spec?.message === true && !bulk.message.trim())} onClick={runPreview}>معاينة</button>
          <button type="button" className={`${s.linkBtn}`} style={{ color: '#fff' }} onClick={() => setSelected([])}>إلغاء التحديد</button>
        </div>
      )}
      {state.error && <p className={s.error} role="alert">{state.error}</p>}

      {preview && (
        <Modal title={`معاينة: ${spec?.label}`} onClose={() => setPreview(null)}>
          <p className={s.sentence}>سيتم التنفيذ على <b>{preview.summary.ok}</b> من {preview.summary.total}{preview.summary.skipped ? ` · سيتم تخطي ${preview.summary.skipped}` : ''}.</p>
          <ul className={p.previewList}>
            {preview.items.map((item) => (
              <li key={item.id}><span>{item.name || '—'}</span>{item.status === 'ok' ? <span>{statusLabel(item.from?.status)} ← {statusLabel(item.to)}</span> : <span className={p.skip}>{item.reasonText}</span>}</li>
            ))}
          </ul>
          <div className={s.actions} style={{ marginTop: 14 }}>
            <button type="button" className={s.btnPrimary} disabled={state.busy || !preview.summary.ok} onClick={() => apply(false)}>تنفيذ ({preview.summary.ok})</button>
            {capacityIssue && <button type="button" className={s.btnDanger} disabled={state.busy} onClick={async () => (await confirm({ title: 'تجاوز السعة؟', description: 'تجاوز السعة المحددة لهذا البرنامج/المجموعة؟ سيُسجَّل القرار في السجل.', confirmLabel: 'تسجيل مع تجاوز السعة' })) && apply(true)}>تنفيذ مع تجاوز السعة</button>}
            <button type="button" className={s.btn} onClick={() => setPreview(null)}>رجوع</button>
          </div>
        </Modal>
      )}
      {history && (
        <Modal title={`سجل ${history.student?.fullName}`} onClose={() => setHistory(null)}>
          <ul className={s.timeline}>
            {(history.history || []).slice().reverse().map((entry, index) => (
              <li key={index}><span><b>{HISTORY_ACTIONS[entry.action] || entry.action}</b>{entry.to ? ` → ${statusLabel(entry.to)}` : ''}
                {entry.fromGroup?.name ? ` · من ${entry.fromGroup.name}` : ''}{entry.toGroup?.name ? ` · إلى ${entry.toGroup.name}` : ''}
                {entry.note ? ` · ${entry.note}` : ''} — {entry.byName} · {formatDate(entry.at)}</span></li>
            ))}
          </ul>
        </Modal>
      )}
      {adding && <AddStudentsModal program={program} onClose={() => setAdding(false)} onDone={(message) => { setAdding(false); setState({ busy: false, error: '', message }); onChanged(); }} />}
    </Card>
  );
}

function AddStudentsModal({ program, onClose, onDone }) {
  const { confirm } = useDialogs();
  const [keyword, setKeyword] = useState('');
  const [picked, setPicked] = useState([]);
  const [group, setGroup] = useState('');
  const [preview, setPreview] = useState(null);
  const [state, setState] = useState({ busy: false, error: '' });
  const students = useLoader(() => listStudents({ active: 'true', keyword: keyword.trim() || undefined }), [keyword]);
  const enrolled = new Set(program.enrollments.filter((item) => !['completed', 'withdrawn', 'rejected'].includes(item.status)).map((item) => item.student?._id));
  const list = (students.data || []).filter((student) => !enrolled.has(student._id)).slice(0, 60);
  const toggle = (id) => setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  const run = async (extra) => {
    setState({ busy: true, error: '' });
    try {
      const result = await addEnrollments(program._id, { students: picked, group: group || undefined, ...extra });
      if (extra.preview) { setPreview(result); setState({ busy: false, error: '' }); } else onDone(`تم تسجيل ${result.summary.ok} طالب${result.summary.skipped ? ` · تم تخطي ${result.summary.skipped}` : ''}`);
    } catch (err) { setState({ busy: false, error: err.message }); }
  };
  return (
    <Modal title="تسجيل طلاب في البرنامج" onClose={onClose}>
      {preview ? (
        <>
          <p className={s.sentence}>سيتم تسجيل <b>{preview.summary.ok}</b> من {preview.summary.total}.</p>
          <ul className={p.previewList}>
            {preview.items.map((item) => <li key={item.id}><span>{item.name}</span>{item.status === 'ok' ? <span>{statusLabel(item.to)}</span> : <span className={p.skip}>{item.reasonText}</span>}</li>)}
          </ul>
          <div className={s.actions} style={{ marginTop: 14 }}>
            <button type="button" className={s.btnPrimary} disabled={state.busy || !preview.summary.ok} onClick={() => run({})}>تأكيد التسجيل</button>
            {preview.items.some((item) => ['group_full', 'program_full'].includes(item.reason)) && <button type="button" className={s.btnDanger} disabled={state.busy} onClick={async () => (await confirm({ title: 'تجاوز السعة؟', description: 'تجاوز السعة؟', confirmLabel: 'تسجيل مع تجاوز السعة' })) && run({ override: true })}>تسجيل مع تجاوز السعة</button>}
            <button type="button" className={s.btn} onClick={() => setPreview(null)}>رجوع</button>
          </div>
        </>
      ) : (
        <div className={s.form}>
          <input className={s.input} placeholder="ابحث باسم الطالب" value={keyword} onChange={(e) => setKeyword(e.target.value)} aria-label="بحث عن طالب" />
          <PickList label="الطلاب المتاحون للتسجيل">
            {list.map((student) => (
              <PickRow key={student._id} checked={picked.includes(student._id)} onChange={() => toggle(student._id)} title={student.fullName}
                meta={[student.age ? formatAge(student.age) : null, student.halaqa?.name].filter(Boolean).join(' · ')} />
            ))}
            {students.data && !list.length && <span className={s.note}>لا يوجد طلاب متاحون.</span>}
          </PickList>
          <label className={s.field}>المجموعة
            <Select className={s.select} value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">بدون مجموعة الآن (في انتظار التوزيع)</option>
              {program.groups.filter((g) => g.active).map((g) => <option key={g._id} value={g._id}>{g.name}{g.capacity ? ` (${g.seatsLeft} مقعد متاح)` : ''}</option>)}
            </Select>
          </label>
          {state.error && <p className={s.error} role="alert">{state.error}</p>}
          <button type="button" className={s.btnPrimary} disabled={state.busy || !picked.length} onClick={() => run({ preview: true })}>معاينة ({picked.length})</button>
        </div>
      )}
    </Modal>
  );
}

// ===== الخطة =====
function Plan({ program, onChanged }) {
  const admin = program.access.admin;
  const [editing, setEditing] = useState(false);
  const [state, setState] = useState({ busy: false, error: '' });
  const plan = program.plan || {};
  const units = plan.units || [];
  const mark = async (unit) => {
    setState({ busy: true, error: '' });
    try { await markProgramUnit(program._id, unit._id, !unit.completedAt); onChanged(); setState({ busy: false, error: '' }); } catch (err) { setState({ busy: false, error: err.message }); }
  };
  if (editing) return <Card title="تعديل الخطة"><PlanForm program={program} onSaved={() => { setEditing(false); onChanged(); }} onCancel={() => setEditing(false)} /></Card>;
  const empty = !units.length && !(plan.objectives || []).length;
  return (
    <Card title="الخطة التعليمية" action={admin && <button type="button" className={`${s.btn} ${s.btnSmall}`} onClick={() => setEditing(true)}><Pencil size={14} aria-hidden="true" />{empty ? 'إضافة خطة' : 'تعديل'}</button>}>
      {empty ? <EmptyState>لا توجد خطة بعد.</EmptyState> : (
        <div className={s.form}>
          {(plan.objectives || []).length > 0 && (
            <div className={s.field}>الأهداف<ul style={{ margin: 0, paddingInlineStart: 20, fontWeight: 400, lineHeight: 1.9 }}>{plan.objectives.map((item) => <li key={item}>{item}</li>)}</ul></div>
          )}
          {units.length > 0 && (
            <div className={s.field}>الوحدات والمراحل <small>{program.planProgress.done} من {program.planProgress.total} مكتملة</small>
              <div className={s.bar}><span style={{ width: `${program.planProgress.percent || 0}%` }} /></div>
              <ul className={p.units}>
                {units.map((unit) => (
                  <li key={unit._id} className={`${p.unit} ${unit.completedAt ? p.unitDone : ''}`}>
                    {program.access.canEditPlan && <input type="checkbox" checked={Boolean(unit.completedAt)} disabled={state.busy} onChange={() => mark(unit)} aria-label={`إنجاز ${unit.title}`} />}
                    <div className={s.itemMain}>
                      <strong>{unit.title}{unit.period ? ` · ${unit.period}` : ''}</strong>
                      {unit.topics?.length > 0 && <small>{unit.topics.join('، ')}</small>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {[['الواجبات', plan.homework], ['التقييم', plan.assessment], ['معايير الإكمال', plan.completionCriteria]].filter(([, value]) => value).map(([label, value]) => (
            <div key={label} className={s.field}>{label}<span className={s.note}>{value}</span></div>
          ))}
          {state.error && <p className={s.error} role="alert">{state.error}</p>}
        </div>
      )}
    </Card>
  );
}

function PlanForm({ program, onSaved, onCancel }) {
  const plan = program.plan || {};
  const [objectives, setObjectives] = useState((plan.objectives || []).join('\n'));
  const [units, setUnits] = useState((plan.units || []).map((unit) => ({ _id: unit._id, title: unit.title, period: unit.period || '', topics: (unit.topics || []).join('، ') })));
  const [extra, setExtra] = useState({ homework: plan.homework || '', assessment: plan.assessment || '', completionCriteria: plan.completionCriteria || '' });
  const [state, setState] = useState({ busy: false, error: '' });
  const setUnit = (index, key, value) => setUnits((current) => current.map((unit, i) => (i === index ? { ...unit, [key]: value } : unit)));
  const submit = async (event) => {
    event.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await updateProgram(program._id, {
        plan: {
          objectives: objectives.split('\n').map((item) => item.trim()).filter(Boolean),
          units: units.filter((unit) => unit.title.trim()).map((unit) => ({ ...unit, topics: unit.topics.split(/[،,]/).map((item) => item.trim()).filter(Boolean) })),
          ...extra,
        },
      });
      onSaved();
    } catch (err) { setState({ busy: false, error: err.message }); }
  };
  return (
    <form className={s.form} onSubmit={submit}>
      <label className={s.field}>الأهداف <small>هدف في كل سطر</small>
        <textarea className={s.textarea} style={{ minHeight: 90 }} value={objectives} onChange={(e) => setObjectives(e.target.value)} />
      </label>
      <div className={s.field}>الوحدات / المراحل / الأهداف الأسبوعية
        {units.map((unit, index) => (
          <div key={unit._id || `new-${index}`} className={p.unitEdit}>
            <input className={s.input} value={unit.title} onChange={(e) => setUnit(index, 'title', e.target.value)} placeholder="عنوان الوحدة" maxLength={120} aria-label="عنوان الوحدة" />
            <input className={s.input} value={unit.period} onChange={(e) => setUnit(index, 'period', e.target.value)} placeholder="المدة (مثال: الأسبوع 1-2)" maxLength={60} aria-label="المدة" />
            <input className={s.input} value={unit.topics} onChange={(e) => setUnit(index, 'topics', e.target.value)} placeholder="الموضوعات مفصولة بفاصلة" aria-label="الموضوعات" />
            <button type="button" className={s.linkBtn} style={{ color: 'var(--color-danger)', justifySelf: 'start' }} onClick={() => setUnits((current) => current.filter((_, i) => i !== index))}>حذف الوحدة</button>
          </div>
        ))}
        <button type="button" className={`${s.btn} ${s.btnSmall}`} style={{ justifySelf: 'start' }} onClick={() => setUnits((current) => [...current, { title: '', period: '', topics: '' }])}><Plus size={14} aria-hidden="true" />إضافة وحدة</button>
      </div>
      {[['homework', 'الواجبات'], ['assessment', 'التقييم'], ['completionCriteria', 'معايير الإكمال']].map(([key, label]) => (
        <label key={key} className={s.field}>{label}<input className={s.input} value={extra[key]} onChange={(e) => setExtra((c) => ({ ...c, [key]: e.target.value }))} maxLength={500} /></label>
      ))}
      {state.error && <p className={s.error} role="alert">{state.error}</p>}
      <div className={s.actions}>
        <button type="submit" className={s.btnPrimary} disabled={state.busy}>{state.busy ? 'جاري الحفظ...' : 'حفظ الخطة'}</button>
        <button type="button" className={s.btn} onClick={onCancel}>إلغاء</button>
      </div>
    </form>
  );
}
