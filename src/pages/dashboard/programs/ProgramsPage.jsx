import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, BookOpenText, ExternalLink, Plus, Settings2 } from 'lucide-react';
import CoverArt from '../../../components/ui/CoverArt.jsx';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import {
  cancelEnrollment, createProgramType, getMyPrograms, getParentPrograms, getProgramsOverview, getUserRole,
  listProgramTypes, listPrograms, replyEnrollment, requestProgram, updateProgramType,
} from '../../../services/api.js';
import { scheduleText } from '../../../utils/education.js';
import { Tabs } from '../family/shared.jsx';
import ProgramsReport from './ProgramsReport.jsx';
import { DELIVERY, ENROLLMENT_STATUS, PROGRAM_STATUS, datesText } from './programLabels.js';
import s from '../family/family.module.css';
import p from './programs.module.css';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';

export default function ProgramsPage() {
  const role = getUserRole();
  if (role === 'parent') return <ParentPrograms />;
  if (role === 'student') return <StudentPrograms />;
  return <StaffPrograms admin={role === 'admin'} />;
}

// ===== الإدارة والمعلم والمشرف =====
function StaffPrograms({ admin }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'list';
  const setTab = (value) => setParams(value === 'list' ? {} : { tab: value }, { replace: true });
  const [typesOpen, setTypesOpen] = useState(false);
  return (
    <div className={s.page}>
      <div className={s.pageHead}>
        <div>
          <h2>{admin ? 'البرامج المتخصصة' : 'برامجي'}</h2>
          <p>{admin ? 'البرامج والمجموعات والتسجيل والتوزيع.' : 'البرامج التي تعلّم أو تشرف على إحدى مجموعاتها.'}</p>
        </div>
        {admin && (
          <div className={s.actions}>
            <button type="button" className={s.btn} onClick={() => setTypesOpen(true)}><Settings2 size={16} aria-hidden="true" />أنواع البرامج</button>
            <Link to="/dashboard/programs/new" className={s.btnPrimary}><Plus size={17} aria-hidden="true" />برنامج جديد</Link>
          </div>
        )}
      </div>
      <Tabs tabs={[{ key: 'list', label: 'البرامج' }, { key: 'report', label: 'تقارير البرامج' }]} value={tab} onChange={setTab} label="أقسام البرامج" />
      {tab === 'report' ? <ProgramsReport admin={admin} /> : (
        <>
          {admin && <AdminOverview />}
          <ProgramList />
        </>
      )}
      {typesOpen && <TypesModal onClose={() => setTypesOpen(false)} />}
    </div>
  );
}

function AdminOverview() {
  const { data, error } = useLoader(getProgramsOverview, []);
  if (error) return <Card><EmptyState>{error}</EmptyState></Card>;
  if (!data) return null;
  return (
    <div className={s.grid}>
      <Card title="نظرة عامة" className={s.span6}>
        <div className={`${s.stats} ${s.stats4}`}>
          <div className={s.stat}><small>كل البرامج</small><strong>{data.programs.total}</strong></div>
          <div className={s.stat}><small>جارية</small><strong>{data.programs.byStatus.running}</strong></div>
          <div className={s.stat}><small>مفتوحة للتسجيل</small><strong>{data.programs.byStatus.open}</strong></div>
          <div className={s.stat}><small>الطلاب الملتحقون</small><strong>{data.enrollments.enrolled}</strong></div>
        </div>
      </Card>
      <Card title="يحتاج إلى متابعة" className={s.span6}>
        {data.attention.length ? (
          <div className={p.attention}>
            {data.attention.map((item) => (
              <div key={item.key} className={p.attentionItem}>
                <span><AlertTriangle size={15} aria-hidden="true" style={{ verticalAlign: 'middle', marginInlineEnd: 6, color: 'var(--color-warning)' }} />{item.title}: <b>{item.count}</b></span>
                {item.items?.length > 0 && (
                  <span className={p.row}>
                    {item.items.slice(0, 4).map((entry) => (
                      <Link key={`${entry._id || ''}${entry.program}`} to={`/dashboard/programs/${entry.program}${entry._id ? '?tab=groups' : ''}`}>{entry.name ? `${entry.name} — ${entry.programName}` : entry.programName}</Link>
                    ))}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : <EmptyState>لا شيء يحتاج متابعة الآن.</EmptyState>}
      </Card>
    </div>
  );
}

function ProgramList() {
  const [filters, setFilters] = useState({ status: '', type: '', keyword: '' });
  const types = useLoader(() => listProgramTypes(), []);
  const { data, error } = useLoader(() => listPrograms(filters), [JSON.stringify(filters)]);
  const set = (key) => (event) => setFilters((current) => ({ ...current, [key]: event.target.value }));
  return (
    <Card title="البرامج">
      <div className={s.filters} style={{ marginBottom: 14 }}>
        <input className={`${s.input} ${s.search}`} placeholder="ابحث باسم البرنامج" value={filters.keyword} onChange={set('keyword')} aria-label="بحث" />
        <Select className={s.select} value={filters.status} onChange={set('status')} aria-label="الحالة">
          <option value="">كل الحالات</option>
          {Object.entries(PROGRAM_STATUS).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
        </Select>
        <Select className={s.select} value={filters.type} onChange={set('type')} aria-label="النوع">
          <option value="">كل الأنواع</option>
          {(types.data || []).map((type) => <option key={type._id} value={type._id}>{type.name}</option>)}
        </Select>
      </div>
      {error ? <EmptyState>{error}</EmptyState> : !data ? <EmptyState>جاري التحميل...</EmptyState> : data.length ? (
        <div className={p.cards}>
          {data.map((program) => (
            <Link key={program._id} to={`/dashboard/programs/${program._id}`} className={p.card}>
              <CoverArt image={program.image} seed={program._id} icon={BookOpenText} label={program.type?.name} className={p.cover} height={140} />
              <div className={p.row}>
                <Badge tone={PROGRAM_STATUS[program.status]?.tone}>{PROGRAM_STATUS[program.status]?.label}</Badge>
                <span>{program.type?.name}</span><span>· {DELIVERY[program.deliveryMode]}</span>
              </div>
              <h3>{program.name}</h3>
              <span className={p.row}>{datesText(program)}</span>
              <div className={p.counts}>
                <span className={p.chip}>{program.groupsCount} مجموعة</span>
                <span className={p.chip}>{program.enrolledCount} ملتحق{program.capacity ? ` / ${program.capacity}` : ''}</span>
                {program.pendingCount > 0 && <span className={p.chip} style={{ background: 'var(--color-warning-bg)', color: 'var(--color-warning)' }}>{program.pendingCount} طلب</span>}
                {program.planProgress?.total > 0 && <span className={p.chip}>الخطة {program.planProgress.percent}%</span>}
              </div>
            </Link>
          ))}
        </div>
      ) : <EmptyState>{Object.values(filters).some(Boolean) ? 'لا توجد برامج بهذه التصفية.' : 'لا توجد برامج بعد.'}</EmptyState>}
    </Card>
  );
}

function TypesModal({ onClose }) {
  const { data, error, reload } = useLoader(() => listProgramTypes({ all: 'true' }), []);
  const [name, setName] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });
  const run = async (action) => {
    setState({ busy: true, error: '' });
    try { await action(); reload(); setState({ busy: false, error: '' }); return true; } catch (err) { setState({ busy: false, error: err.message }); return false; }
  };
  const add = async (event) => {
    event.preventDefault();
    if (name.trim() && await run(() => createProgramType({ name: name.trim() }))) setName('');
  };
  return (
    <Modal title="أنواع البرامج" onClose={onClose}>
      <form className={s.actions} onSubmit={add} style={{ marginBottom: 12 }}>
        <input className={`${s.input} ${s.search}`} placeholder="اسم نوع جديد" value={name} onChange={(e) => setName(e.target.value)} aria-label="اسم النوع" maxLength={60} />
        <button type="submit" className={s.btnPrimary} disabled={state.busy || !name.trim()}>إضافة</button>
      </form>
      {state.error && <p className={s.error} role="alert">{state.error}</p>}
      {error ? <EmptyState>{error}</EmptyState> : (
        <ul className={s.list}>
          {(data || []).map((type) => (
            <li key={type._id} className={s.item}>
              <div className={s.itemMain}><strong>{type.name}</strong>{!type.active && <small>معطّل — لا يظهر عند إنشاء برنامج</small>}</div>
              <button type="button" className={`${s.btn} ${s.btnSmall}`} disabled={state.busy} onClick={() => run(() => updateProgramType(type._id, { active: !type.active }))}>
                {type.active ? 'تعطيل' : 'تفعيل'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

// ===== ولي الأمر =====
function EnrollmentCard({ item, onChanged, parent }) {
  const { confirm } = useDialogs();
  const [reply, setReply] = useState('');
  const [state, setState] = useState({ busy: false, error: '', message: '' });
  const status = ENROLLMENT_STATUS[item.status];
  const pending = ['requested', 'under_review'].includes(item.status);
  const act = async (action) => {
    setState({ busy: true, error: '', message: '' });
    try {
      const res = await action();
      setState({ busy: false, error: '', message: res.message });
      onChanged?.();
    } catch (err) { setState({ busy: false, error: err.message, message: '' }); }
  };
  const units = item.program?.units || [];
  return (
    <div className={p.card}>
      <div className={p.row}><Badge tone={status?.tone}>{status?.label}</Badge><span>{item.program?.type}</span><span>· {DELIVERY[item.group?.deliveryMode || item.program?.deliveryMode]}</span></div>
      <h3>{item.program?.name}</h3>
      {item.group ? (
        <>
          <span className={p.row}>المجموعة: {item.group.name}{item.group.teacher ? ` · المعلم: ${item.group.teacher}` : ''}</span>
          <span className={p.row}>{scheduleText(item.group)}{item.group.location ? ` · ${item.group.location}` : ''}</span>
          {item.group.meetingLink && (
            <a className={p.linkOut} href={item.group.meetingLink} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden="true" />دخول الاجتماع</a>
          )}
        </>
      ) : item.status === 'awaiting_group' ? <span className={s.note}>تم القبول، وسيتم تحديد المجموعة قريبًا.</span> : null}
      {units.length > 0 && item.status !== 'requested' && (
        <span className={p.row}>الخطة: {item.program.planProgress.done} من {item.program.planProgress.total} وحدات مكتملة</span>
      )}
      {item.adminMessage && <p className={s.note} style={{ background: 'var(--color-warning-bg)', padding: '8px 10px', borderRadius: 10 }}>رسالة المركز: {item.adminMessage}</p>}
      {parent && item.status === 'under_review' && (
        <div className={s.composer}>
          <textarea className={s.textarea} style={{ minHeight: 70 }} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="اكتب ردك على المركز" maxLength={500} aria-label="الرد" />
          <button type="button" className={`${s.btnPrimary} ${s.btnSmall}`} disabled={state.busy || !reply.trim()} onClick={() => act(() => replyEnrollment(item._id, reply.trim()))}>إرسال الرد</button>
        </div>
      )}
      {parent && pending && (
        <button type="button" className={`${s.linkBtn}`} style={{ color: 'var(--color-danger)', justifySelf: 'start' }} disabled={state.busy}
          onClick={async () => (await confirm({ title: 'سحب طلب التسجيل؟', description: 'سحب طلب التسجيل؟', confirmLabel: 'سحب الطلب' })) && act(() => cancelEnrollment(item._id))}>سحب الطلب</button>
      )}
      {state.error && <p className={s.error} role="alert">{state.error}</p>}
      {state.message && <p className={s.success}>{state.message}</p>}
    </div>
  );
}

function ParentPrograms() {
  const { data, error, reload } = useLoader(getParentPrograms, []);
  const [requesting, setRequesting] = useState(null);
  if (error) return <div className={s.page}><Card><EmptyState>{error}</EmptyState></Card></div>;
  if (!data) return <div className={s.page}><Card><EmptyState>جاري التحميل...</EmptyState></Card></div>;
  const active = (item) => !['withdrawn', 'rejected', 'completed'].includes(item.status);
  return (
    <div className={s.page}>
      <div className={s.pageHead}>
        <div><h2>البرامج</h2><p>برامج أبنائك، والبرامج المتاحة للتسجيل.</p></div>
      </div>
      {data.children.map((child) => {
        const current = child.enrollments.filter(active);
        const past = child.enrollments.filter((item) => !active(item));
        return (
          <Card key={child._id} title={`برامج ${child.fullName}`}>
            {current.length ? <div className={p.cards}>{current.map((item) => <EnrollmentCard key={item._id} item={item} parent onChanged={reload} />)}</div>
              : <EmptyState>غير مسجل في أي برنامج حاليًا.</EmptyState>}
            {past.length > 0 && (
              <details style={{ marginTop: 12 }}>
                <summary className={s.linkBtn}>برامج سابقة ({past.length})</summary>
                <div className={p.cards} style={{ marginTop: 10 }}>{past.map((item) => <EnrollmentCard key={item._id} item={item} />)}</div>
              </details>
            )}
          </Card>
        );
      })}
      <Card title="برامج مفتوحة للتسجيل">
        {data.open.length ? (
          <div className={p.cards}>
            {data.open.map((program) => (
              <div key={program._id} className={p.card}>
                <CoverArt image={program.image} seed={program._id} icon={BookOpenText} label={program.type} className={p.cover} height={140} />
                <div className={p.row}><Badge tone="success">مفتوح للتسجيل</Badge><span>{program.type}</span><span>· {DELIVERY[program.deliveryMode]}</span></div>
                <h3>{program.name}</h3>
                {program.description && <p className={s.note}>{program.description}</p>}
                {program.audience && <span className={p.row}>الفئة: {program.audience}</span>}
                <span className={p.row}>{datesText(program)}</span>
                {program.requirements && <span className={p.row}>الشروط: {program.requirements}</span>}
                {program.full ? <span className={s.note}>اكتمل العدد حاليًا</span> : (
                  <button type="button" className={`${s.btnPrimary} ${s.btnSmall}`} style={{ justifySelf: 'start' }} disabled={!data.children.length} onClick={() => setRequesting(program)}>طلب تسجيل</button>
                )}
              </div>
            ))}
          </div>
        ) : <EmptyState>لا توجد برامج مفتوحة للتسجيل الآن.</EmptyState>}
      </Card>
      {requesting && <RequestModal program={requesting} kids={data.children} onClose={() => setRequesting(null)} onDone={() => { setRequesting(null); reload(); }} />}
    </div>
  );
}

function RequestModal({ program, kids, onClose, onDone }) {
  const [student, setStudent] = useState(kids.length === 1 ? kids[0]._id : '');
  const [note, setNote] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });
  const submit = async (event) => {
    event.preventDefault();
    setState({ busy: true, error: '' });
    try { await requestProgram(program._id, { student, note: note.trim() || undefined }); onDone(); } catch (err) { setState({ busy: false, error: err.message }); }
  };
  return (
    <Modal title={`طلب تسجيل في ${program.name}`} onClose={onClose}>
      <form className={s.form} onSubmit={submit}>
        <label className={s.field}>الابن
          <Select className={s.select} value={student} onChange={(e) => setStudent(e.target.value)} required>
            <option value="">اختر</option>
            {kids.map((kid) => <option key={kid._id} value={kid._id}>{kid.fullName}</option>)}
          </Select>
        </label>
        <label className={s.field}>ملاحظة للمركز <small>(اختياري) مثل مستوى الحفظ الحالي</small>
          <textarea className={s.textarea} style={{ minHeight: 80 }} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </label>
        {state.error && <p className={s.error} role="alert">{state.error}</p>}
        <button type="submit" className={s.btnPrimary} disabled={state.busy || !student}>{state.busy ? 'جاري الإرسال...' : 'إرسال الطلب'}</button>
      </form>
    </Modal>
  );
}

// ===== الطالب =====
function StudentPrograms() {
  const { data, error } = useLoader(getMyPrograms, []);
  return (
    <div className={s.page}>
      <div className={s.pageHead}>
        <div><h2>برامجي</h2><p>البرامج المسجل فيها ومجموعتك ومعلمك.</p></div>
        <Link to="/dashboard/homework" className={s.btn}>واجباتي</Link>
      </div>
      <Card>
        {error ? <EmptyState>{error}</EmptyState> : !data ? <EmptyState>جاري التحميل...</EmptyState> : data.length ? (
          <div className={p.cards}>{data.map((item) => <EnrollmentCard key={item._id} item={item} />)}</div>
        ) : <EmptyState>لست مسجلًا في أي برنامج حاليًا.</EmptyState>}
      </Card>
    </div>
  );
}
