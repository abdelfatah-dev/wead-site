import { useMemo, useState } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import {
  Award, CalendarDays, CheckCircle2, ChevronDown, Palette, RotateCcw, Send, Sparkles, Trophy, UserPlus, XCircle,
} from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import AwardDesigner from '../../../components/awards/AwardDesigner.jsx';
import TemplateDefaults from './TemplateDefaults.jsx';
import MonthlyTab from './MonthlyTab.jsx';
import { periodText, TYPE_LABELS } from '../../../components/awards/certificateTemplates.js';
import {
  approveAward, cancelAward, createAward, getAwardCriteria, getNominations, listAwardHalaqas, listAwards,
  publishAward, saveAwardCriteria, searchAwardStudents, updateAward,
} from '../../../services/awardsApi.js';
import s from './awards.module.css';

const TABS = [['', 'الترشيح', Sparkles], ['monthly', 'فرسان الشهر والتقرير الشهري', CalendarDays], ['history', 'سجل التكريمات', Trophy], ['criteria', 'المعايير', Award]];
const STATUS_TONES = { draft: 'muted', approved: 'info', published: 'success', cancelled: 'danger' };
const STATUS_LABELS = { draft: 'مسودة', approved: 'معتمد', published: 'منشور', cancelled: 'ملغى' };
const CRITERIA_KEYS = ['attendance', 'memorization', 'review', 'grades', 'homework'];

const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthRange = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return { from: `${ym}-01`, to: `${ym}-${pad(new Date(y, m, 0).getDate())}` };
};
function presetRange(preset) {
  const now = new Date();
  if (preset === 'last') {
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return monthRange(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  }
  return { from: isoDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: isoDay(now) };
}
const currentMonth = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

export default function AwardsPage() {
  const { section = '' } = useParams();
  const tab = TABS.some(([key]) => key === section) ? section : '';
  return (
    <div className={s.page}>
      <header className={s.heading}>
        <span className={s.headIcon} aria-hidden="true"><Trophy size={22} /></span>
        <div>
          <h2>التكريم</h2>
          <p>فارس الحلقة وفارس الشهر والتكريمات المخصصة — ترشيح من البيانات الفعلية، واعتماد قبل النشر.</p>
        </div>
      </header>
      <nav className={s.tabs} aria-label="أقسام التكريم">
        {TABS.map(([key, label, Icon]) => (
          <NavLink key={key || 'root'} end to={`/dashboard/awards${key ? `/${key}` : ''}`} className={({ isActive }) => `${s.tab} ${isActive ? s.tabOn : ''}`}>
            <Icon size={16} aria-hidden="true" />{label}
          </NavLink>
        ))}
      </nav>
      {tab === '' && <NominateTab />}
      {tab === 'monthly' && <MonthlyTab />}
      {tab === 'history' && <HistoryTab />}
      {tab === 'criteria' && <><CriteriaTab /><TemplateDefaults /></>}
    </div>
  );
}

// ===== الترشيح =====
function NominateTab() {
  const navigate = useNavigate();
  const { confirm, toast } = useDialogs();
  const halaqas = useLoader(listAwardHalaqas, []);
  const [type, setType] = useState('halaqa_knight');
  const [halaqa, setHalaqa] = useState('');
  const [preset, setPreset] = useState('this');
  const [custom, setCustom] = useState(() => presetRange('this'));
  const [month, setMonth] = useState(currentMonth);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [manual, setManual] = useState(false);

  const period = type === 'month_knight' ? monthRange(month) : (preset === 'custom' ? custom : presetRange(preset));
  const request = { type, halaqa: halaqa || undefined, ...period };

  const run = async () => {
    if (type === 'halaqa_knight' && !halaqa) { setError('اختر الحلقة أولًا.'); return; }
    setBusy(true); setError('');
    try {
      setResult({ request, data: await getNominations(request) });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const choose = async (candidate) => {
    const title = TYPE_LABELS[result.request.type];
    const ok = await confirm({
      title: `اختيار ${candidate.student.name}`,
      description: `سيُحفظ ${candidate.student.name} كمسودة «${title}» (${result.request.type === 'first_attendee' ? `وصل أولًا ${candidate.score} مرة` : `${candidate.score} من 100`}). تراجعها وتعتمدها قبل النشر لولي الأمر.`,
      confirmLabel: 'حفظ كمسودة', tone: 'primary',
    });
    if (!ok) return;
    try {
      await createAward({ ...result.request, studentId: candidate.student.id, method: 'auto' });
      toast('تم حفظ التكريم كمسودة');
      navigate('/dashboard/awards/history');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const data = result?.data;
  return (
    <>
      <Card title="احسب الترشيح">
        <div className={s.formGrid}>
          <label className={s.field}>نوع التكريم
            <Select value={type} onChange={(e) => { setType(e.target.value); setResult(null); }} aria-label="نوع التكريم">
              <option value="halaqa_knight">فارس الحلقة</option>
              <option value="month_knight">فارس الشهر</option>
              <option value="first_attendee">أول الحاضرين</option>
            </Select>
          </label>
          <label className={s.field}>الحلقة
            <Select value={halaqa} onChange={(e) => { setHalaqa(e.target.value); setResult(null); }} aria-label="الحلقة" searchable>
              <option value="">{type === 'halaqa_knight' ? 'اختر الحلقة' : 'كل الحلقات (على مستوى المركز)'}</option>
              {(halaqas.data || []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </Select>
          </label>
          {type === 'month_knight' ? (
            <label className={s.field}>الشهر
              <input className={s.input} type="month" value={month} max={currentMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} />
            </label>
          ) : (
            <div className={s.field}>الفترة
              <div className={s.chipRow} role="group" aria-label="الفترة">
                {[['this', 'هذا الشهر'], ['last', 'الشهر الماضي'], ['custom', 'فترة مخصصة']].map(([key, label]) => (
                  <button key={key} type="button" className={`${s.chip} ${preset === key ? s.chipOn : ''}`} aria-pressed={preset === key} onClick={() => setPreset(key)}>{label}</button>
                ))}
              </div>
            </div>
          )}
          {type !== 'month_knight' && preset === 'custom' && (
            <div className={s.dateRow}>
              <label className={s.field}>من<input className={s.input} type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></label>
              <label className={s.field}>إلى<input className={s.input} type="date" value={custom.to} min={custom.from} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></label>
            </div>
          )}
        </div>
        {error && <p className={s.error} role="alert">{error}</p>}
        <div className={s.actions}>
          <button type="button" className={s.secondary} onClick={() => setManual(true)}><UserPlus size={16} aria-hidden="true" />اختيار يدوي / تكريم مخصص</button>
          <button type="button" className={s.primary} onClick={run} disabled={busy}><Sparkles size={16} aria-hidden="true" />{busy ? 'جاري الحساب…' : 'احسب الترشيح'}</button>
        </div>
        <p className={s.hint}>{type === 'first_attendee'
          ? 'يُرتَّب «أول الحاضرين» من أوقات الوصول الموثّقة فقط: يسجلها المعلم بزر «وصل الآن» أثناء جلسة اليوم ويحفظ الخادم الوقت. الترتيب حسب عدد مرات الوصول أولًا ثم متوسط ترتيب الوصول، ولا تدخل فيه معايير الفارس.'
          : 'يُحسب الترشيح من الجلسات المكتملة فقط. المعيار الذي لا توجد له بيانات للطالب لا يُحتسب ضده، ويُعاد توزيع وزنه على باقي المعايير.'}</p>
      </Card>

      {data && (
        <Card title={`المرشحون — ${periodText({ type: data.type, period: data.period })}`}>
          {data.topTie && (
            <p className={s.warn} role="status">تعادل كامل في المركز الأول حتى بعد معايير الحسم (الحضور ثم التقييم ثم الواجبات). اختر الفائز يدويًا من المتعادلين.</p>
          )}
          {data.candidates.length === 0 ? (
            <EmptyState icon={Trophy}>{data.type === 'first_attendee' ? 'لا يوجد وصول موثّق في جلسات مكتملة خلال هذه الفترة. يسجل المعلم الوصول الفردي من صفحة الجلسة أثناء انعقادها.' : 'لا يوجد طلاب مؤهلون في هذه الفترة. تأكد من تسجيل الجلسات وإنهائها، أو راجع الحد الأدنى للجلسات في المعايير.'}</EmptyState>
          ) : (
            <ol className={s.candidates}>
              {data.candidates.map((c) => <CandidateRow key={c.student.id} candidate={c} onChoose={() => choose(c)} />)}
            </ol>
          )}
          {data.ineligible.length > 0 && (
            <details className={s.details}>
              <summary>غير مؤهلين ({data.ineligible.length}) <ChevronDown size={15} aria-hidden="true" /></summary>
              <ul className={s.plainList}>
                {data.ineligible.map((c) => <li key={c.student.id}><strong>{c.student.name}</strong> — {c.ineligibleReason}</li>)}
              </ul>
            </details>
          )}
        </Card>
      )}
      {manual && (
        <ManualAwardModal initial={{ type, halaqa, ...period }} halaqas={halaqas.data || []} onClose={() => setManual(false)}
          onDone={() => { setManual(false); navigate('/dashboard/awards/history'); }} />
      )}
    </>
  );
}

function CandidateRow({ candidate: c, onChoose }) {
  return (
    <li className={`${s.candidate} ${c.rank === 1 ? s.first : ''}`}>
      <div className={s.candHead}>
        <span className={s.rank} aria-label={`الترتيب ${c.rank}`}>{c.rank}</span>
        <div className={s.candName}>
          <strong>{c.student.name}</strong>
          <small>{c.student.halaqa?.name}{c.tie ? ' · متعادل' : ''}{c.tieBroken ? ' · حُسم التعادل بمعايير الحسم' : ''}</small>
        </div>
        {c.metrics?.firsts !== undefined
          ? <span className={s.score}><b>{c.metrics.firsts}</b><small>مرة أولًا</small></span>
          : <span className={s.score}><b>{c.score}</b><small>من 100</small></span>}
      </div>
      <div className={s.bars}>
        {c.breakdown.filter((b) => b.weight > 0).map((b) => (
          <div key={b.key} className={`${s.bar} ${b.counted ? '' : s.barOff}`}>
            <span>{b.label}</span>
            <span className={s.track} aria-hidden="true"><i style={{ width: `${b.value ?? 0}%` }} /></span>
            <small>{b.counted ? `${b.value}% · وزن ${b.effectiveWeight}%` : 'لا بيانات — غير محتسب'}</small>
          </div>
        ))}
      </div>
      <details className={s.details}>
        <summary>أسباب الترشيح <ChevronDown size={15} aria-hidden="true" /></summary>
        <ul className={s.plainList}>{c.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
      </details>
      <div className={s.actions}>
        <button type="button" className={s.primary} onClick={onChoose}><CheckCircle2 size={16} aria-hidden="true" />اختيار فائزًا</button>
      </div>
    </li>
  );
}

function ManualAwardModal({ initial, halaqas, onClose, onDone }) {
  const { toast } = useDialogs();
  const [form, setForm] = useState({ type: initial.type, halaqa: initial.halaqa || '', title: '', reason: '', studentId: '', from: initial.from, to: initial.to });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const students = useLoader(() => searchAwardStudents({ halaqa: form.halaqa || undefined }), [form.halaqa]);
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setError(''); };
  const monthPick = form.type === 'month_knight';

  const submit = async (event) => {
    event.preventDefault();
    if (!form.studentId) { setError('اختر الطالب.'); return; }
    if (form.type === 'custom' && !form.title.trim()) { setError('اكتب عنوان التكريم.'); return; }
    if (form.type !== 'custom' && !form.reason.trim()) { setError('اكتب سبب الاختيار اليدوي.'); return; }
    setSaving(true);
    try {
      await createAward({ ...form, halaqa: form.halaqa || undefined, title: form.title.trim() || undefined, reason: form.reason.trim() || undefined, method: 'manual' });
      toast('تم حفظ التكريم كمسودة');
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="اختيار يدوي / تكريم مخصص" onClose={onClose}>
      <form className={s.formGrid} onSubmit={submit} noValidate>
        <label className={s.field}>النوع
          <Select value={form.type} onChange={(e) => set({ type: e.target.value, ...(e.target.value === 'month_knight' ? monthRange(form.from.slice(0, 7)) : {}) })} aria-label="النوع">
            <option value="halaqa_knight">فارس الحلقة</option>
            <option value="month_knight">فارس الشهر</option>
            <option value="first_attendee">أول الحاضرين</option>
            <option value="custom">تكريم مخصص</option>
          </Select>
        </label>
        {form.type === 'custom' && (
          <label className={s.field}>عنوان التكريم<input className={s.input} value={form.title} maxLength={80} placeholder="مثال: نجم المراجعة" onChange={(e) => set({ title: e.target.value })} /></label>
        )}
        <label className={s.field}>الحلقة
          <Select value={form.halaqa} onChange={(e) => set({ halaqa: e.target.value, studentId: '' })} aria-label="الحلقة" searchable>
            <option value="">{form.type === 'halaqa_knight' ? 'اختر الحلقة' : 'على مستوى المركز'}</option>
            {halaqas.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </Select>
        </label>
        <label className={s.field}>الطالب
          <Select value={form.studentId} onChange={(e) => set({ studentId: e.target.value })} aria-label="الطالب" searchable disabled={students.loading}>
            <option value="">{students.loading ? 'جاري التحميل…' : 'اختر الطالب'}</option>
            {(students.data || []).map((st) => <option key={st.id} value={st.id}>{st.fullName}{st.halaqa && !form.halaqa ? ` — ${st.halaqa}` : ''}</option>)}
          </Select>
        </label>
        {monthPick ? (
          <label className={s.field}>الشهر<input className={s.input} type="month" value={form.from.slice(0, 7)} max={currentMonth()} onChange={(e) => e.target.value && set(monthRange(e.target.value))} /></label>
        ) : (
          <div className={s.dateRow}>
            <label className={s.field}>من<input className={s.input} type="date" value={form.from} max={form.to} onChange={(e) => set({ from: e.target.value })} /></label>
            <label className={s.field}>إلى<input className={s.input} type="date" value={form.to} min={form.from} onChange={(e) => set({ to: e.target.value })} /></label>
          </div>
        )}
        <label className={`${s.field} ${s.full}`}>سبب الاختيار {form.type === 'custom' ? '(اختياري)' : ''}
          <textarea className={s.input} rows={2} maxLength={300} value={form.reason} onChange={(e) => set({ reason: e.target.value })} />
        </label>
        {error && <p className={`${s.error} ${s.full}`} role="alert">{error}</p>}
        <div className={`${s.actions} ${s.full}`}>
          <button type="button" className={s.secondary} onClick={onClose}>إلغاء</button>
          <button type="submit" className={s.primary} disabled={saving}>{saving ? 'جاري الحفظ…' : 'حفظ كمسودة'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ===== السجل =====
function HistoryTab() {
  const { confirm, toast } = useDialogs();
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const { data, error, loading, reload } = useLoader(() => listAwards({ status, type }), [status, type]);
  const [design, setDesign] = useState(null);
  const [cancelling, setCancelling] = useState(null);

  const act = async (award, action) => {
    const steps = {
      approve: { fn: approveAward, title: 'اعتماد التكريم', description: `اعتماد «${award.title}» لـ${award.student?.fullName}؟ يمكن النشر بعد الاعتماد.`, label: 'اعتماد' },
      publish: { fn: publishAward, title: 'نشر التكريم', description: `سيظهر التكريم لولي أمر ${award.student?.fullName} وللطالب داخل المنصة ويصلهم إشعار. لا يُنشر للعامة.`, label: 'نشر' },
    }[action];
    if (!(await confirm({ title: steps.title, description: steps.description, confirmLabel: steps.label, tone: 'primary' }))) return;
    try {
      const result = await steps.fn(award.id);
      toast(result.message || 'تم');
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const saveTemplate = async (award, template) => {
    await updateAward(award.id, { template });
    reload();
  };

  return (
    <Card title="سجل التكريمات">
      <div className={s.filters}>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="الحالة">
          <option value="">كل الحالات</option>
          {Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Select>
        <Select value={type} onChange={(e) => setType(e.target.value)} aria-label="النوع">
          <option value="">كل الأنواع</option>
          {Object.entries(TYPE_LABELS).map(([key, label]) => <option key={key} value={key}>{label === 'تكريم' ? 'تكريم مخصص' : label}</option>)}
        </Select>
      </div>
      {error && <p className={s.error} role="alert">{error} <button type="button" className={s.retry} onClick={reload}><RotateCcw size={14} aria-hidden="true" />إعادة المحاولة</button></p>}
      {loading && !data && <EmptyState>جاري التحميل…</EmptyState>}
      {data && data.length === 0 && <EmptyState icon={Trophy}>لا توجد تكريمات بهذه الشروط.</EmptyState>}
      {data && data.length > 0 && (
        <ul className={s.history}>
          {data.map((award) => (
            <li key={award.id} className={s.historyItem}>
              <div className={s.historyHead}>
                <div className={s.candName}>
                  <strong>{award.title} — {award.student?.fullName || 'طالب'}</strong>
                  <small>{award.halaqa?.name ? `${award.halaqa.name} · ` : ''}{periodText(award)}</small>
                </div>
                <span className={`${s.status} ${s[STATUS_TONES[award.status]]}`}>{STATUS_LABELS[award.status]}</span>
              </div>
              <p className={s.meta}>
                {award.method === 'auto' ? 'ترشيح تلقائي' : 'اختيار يدوي'}
                {award.scoreSnapshot?.score !== undefined && award.scoreSnapshot?.score !== null ? ` · الدرجة ${award.scoreSnapshot.score} من 100` : ''}
                {award.reason ? ` · ${award.reason}` : ''}
              </p>
              {award.status === 'cancelled' && <p className={s.meta}>سبب الإلغاء: {award.cancelReason}</p>}
              {award.scoreSnapshot?.reasons?.length > 0 && (
                <details className={s.details}>
                  <summary>تفاصيل الترشيح <ChevronDown size={15} aria-hidden="true" /></summary>
                  <ul className={s.plainList}>{award.scoreSnapshot.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                </details>
              )}
              {award.status !== 'cancelled' && (
                <div className={s.actions}>
                  <button type="button" className={s.secondary} onClick={() => setDesign(award)}><Palette size={16} aria-hidden="true" />{award.status === 'published' ? 'التصميم' : 'تصميم الشهادة'}</button>
                  {award.status === 'draft' && <button type="button" className={s.primary} onClick={() => act(award, 'approve')}><CheckCircle2 size={16} aria-hidden="true" />اعتماد</button>}
                  {award.status === 'approved' && <button type="button" className={s.primary} onClick={() => act(award, 'publish')}><Send size={16} aria-hidden="true" />نشر لولي الأمر</button>}
                  <button type="button" className={`${s.secondary} ${s.dangerText}`} onClick={() => setCancelling(award)}><XCircle size={16} aria-hidden="true" />إلغاء</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {design && (
        <Modal title={`تصميم: ${design.title} — ${design.student?.fullName || ''}`} onClose={() => setDesign(null)}>
          <AwardDesigner award={design} editable={design.status !== 'published'} onSave={design.status !== 'published' ? (template) => saveTemplate(design, template) : undefined} />
        </Modal>
      )}
      {cancelling && <CancelModal award={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); reload(); }} />}
    </Card>
  );
}

function CancelModal({ award, onClose, onDone }) {
  const { toast } = useDialogs();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (!reason.trim()) { setError('اكتب سبب الإلغاء.'); return; }
    setSaving(true);
    try {
      await cancelAward(award.id, reason.trim());
      toast('تم إلغاء التكريم');
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal title="إلغاء التكريم" size="sm" onClose={onClose}>
      <div className={s.formGrid}>
        <p className={`${s.hint} ${s.full}`}>
          {award.status === 'published' ? 'التكريم منشور: سيختفي من صفحة ولي الأمر والطالب. ' : ''}
          لا يُحذف السجل؛ يبقى في السجل بحالة «ملغى» مع السبب.
        </p>
        <label className={`${s.field} ${s.full}`}>سبب الإلغاء
          <textarea className={s.input} rows={3} maxLength={300} value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} />
        </label>
        {error && <p className={`${s.error} ${s.full}`} role="alert">{error}</p>}
        <div className={`${s.actions} ${s.full}`}>
          <button type="button" className={s.secondary} onClick={onClose}>رجوع</button>
          <button type="button" className={`${s.primary} ${s.dangerBg}`} onClick={submit} disabled={saving}>{saving ? 'جاري الإلغاء…' : 'تأكيد الإلغاء'}</button>
        </div>
      </div>
    </Modal>
  );
}

// ===== المعايير =====
function CriteriaTab() {
  const { data, error, loading, setData } = useLoader(getAwardCriteria, []);
  if (loading && !data) return <Card title="معايير الترشيح"><EmptyState>جاري التحميل…</EmptyState></Card>;
  if (error) return <Card title="معايير الترشيح"><p className={s.error} role="alert">{error}</p></Card>;
  return <CriteriaForm key={JSON.stringify(data)} data={data} onSaved={setData} />;
}

function CriteriaForm({ data, onSaved }) {
  const { toast } = useDialogs();
  const [weights, setWeights] = useState(data.weights);
  const [minSessions, setMinSessions] = useState(data.minSessions);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const sum = useMemo(() => CRITERIA_KEYS.reduce((total, key) => total + (Number(weights[key]) || 0), 0), [weights]);

  const save = async () => {
    setSaving(true); setError('');
    try {
      const result = await saveAwardCriteria({ weights: Object.fromEntries(CRITERIA_KEYS.map((k) => [k, Number(weights[k]) || 0])), minSessions: Number(minSessions) });
      toast(result.message || 'تم الحفظ');
      onSaved(result.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="معايير الترشيح وأوزانها">
      <p className={s.hint}>الأوزان نسبية: تُحوَّل تلقائيًا لنسب من المجموع، وأي معيار بلا بيانات للطالب يُستبعد ويُوزَّع وزنه على الباقي. الحفظ والمراجعة يُقاسان نسبةً لأفضل طالب في نفس الحلقة ونفس الفترة لمراعاة اختلاف المستويات.</p>
      <div className={s.weights}>
        {CRITERIA_KEYS.map((key) => (
          <label key={key} className={s.weightRow}>
            <span>{data.labels?.[key] || key}</span>
            <input type="range" min={0} max={100} step={5} value={weights[key]} onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })} aria-label={`وزن ${data.labels?.[key]}`} />
            <input className={s.num} type="number" inputMode="numeric" min={0} max={100} value={weights[key]} onChange={(e) => setWeights({ ...weights, [key]: e.target.value === '' ? '' : Number(e.target.value) })} aria-label={`قيمة وزن ${data.labels?.[key]}`} />
            <small>{sum ? `${Math.round(((Number(weights[key]) || 0) / sum) * 100)}%` : '—'}</small>
          </label>
        ))}
      </div>
      <p className={s.meta}>مجموع الأوزان: <b>{sum}</b> {sum !== 100 && sum > 0 ? '(لا يلزم أن يساوي 100 — النسب تُحسب من المجموع)' : ''}</p>
      <label className={s.field}>الحد الأدنى للجلسات المسجلة ليكون الطالب مؤهلًا
        <input className={`${s.input} ${s.short}`} type="number" inputMode="numeric" min={1} max={60} value={minSessions} onChange={(e) => setMinSessions(e.target.value)} />
      </label>
      {error && <p className={s.error} role="alert">{error}</p>}
      <div className={s.actions}>
        <button type="button" className={s.secondary} onClick={() => { setWeights(data.defaults.weights); setMinSessions(data.defaults.minSessions); }}><RotateCcw size={16} aria-hidden="true" />القيم المبدئية</button>
        <button type="button" className={s.primary} onClick={save} disabled={saving || sum <= 0}>{saving ? 'جاري الحفظ…' : 'حفظ المعايير'}</button>
      </div>
    </Card>
  );
}
