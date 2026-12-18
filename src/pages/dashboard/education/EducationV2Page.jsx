import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Archive, CheckCircle2, ChevronDown, ClipboardList, Eye, FileText, Headphones, History, Info, LayoutGrid,
  MonitorSmartphone, Play, RefreshCw, Send, ShieldCheck, Workflow, Zap,
} from 'lucide-react';
import {
  getAutomationFollowUp, getAutomationRules, getForms, getListening, getSupervision, updateAutomationRule, updateForm,
} from '../../../services/educationV2Api.js';
import { getUserRole } from '../../../services/api.js';
import { surahName } from '../../../utils/quran.js';
import { useAudioPlayer } from '../../../context/AudioPlayerContext.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { Btn, Segmented } from '../../../components/ui/Controls.jsx';
import s from './EducationV2Page.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n ?? 0).replace(/\d/g, (d) => DIGITS[d]);
const day = (d) => (d ? new Date(d).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const PURPOSE = { pre_session: 'معايير قبل الحلقة', post_session: 'تقييم بعد الحلقة', supervision: 'متابعة إشرافية', general: 'عام' };
const FORM_STATUS = { draft: ['مسودة', 'neutral'], published: ['منشور', 'success'], archived: ['مؤرشف', 'warning'] };
const AUDIENCE = { teacher: 'المعلمون', supervisor: 'المشرفون', halaqa: 'الحلقات', program: 'البرامج' };
const EVENTS = {
  'session.completed': 'اكتمال جلسة', 'student_report.approved': 'اعتماد تقرير طالب', 'attendance.completed': 'اكتمال التحضير',
  'evaluation.approved': 'اعتماد تقييم', 'initiative.ended': 'انتهاء مبادرة', 'program.completed': 'اكتمال برنامج', 'award.approved': 'اعتماد تكريم',
};
const ACTIONS = {
  'listening.create': 'إنشاء واجب استماع', 'notification.send': 'إرسال إشعار', 'summary.publish': 'نشر ملخص',
  'private_report.send': 'إرسال تقرير خاص', 'award.nominate': 'ترشيح لتكريم', 'supervision_task.create': 'إنشاء مهمة إشرافية',
};
const RUN_STATUS = { pending: ['بانتظار التنفيذ', 'info'], running: ['قيد التنفيذ', 'info'], failed: ['فشل', 'danger'], succeeded: ['نجح', 'success'] };

function listeningState(x) {
  if (x.completedAt || x.completedRepeats >= x.repeats) return ['مكتمل', 'success', 'done'];
  if (x.dueAt && new Date(x.dueAt) < new Date()) return ['متأخر', 'danger', 'active'];
  if (x.completedRepeats > 0 || x.currentTime > 0) return ['قيد الاستماع', 'info', 'active'];
  return ['لم يبدأ', 'neutral', 'active'];
}

function Empty({ icon: Icon, title, children }) {
  return (
    <div className={s.empty}>
      <span><Icon size={26} aria-hidden="true" /></span>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

function Skeleton() {
  return <div className={s.skeleton} aria-hidden="true"><i /><i /><i /></div>;
}

// ===== نظرة عامة =====
function Overview({ role, data, go }) {
  const tiles = [
    { tab: 'listening', icon: Headphones, label: 'واجبات الاستماع', value: data.listening.length, note: `${ar(data.listening.filter((x) => listeningState(x)[2] === 'done').length)} مكتمل` },
    { tab: 'forms', icon: ClipboardList, label: 'النماذج والتقييم', value: data.forms.length, note: `${ar(data.forms.filter((x) => x.status === 'published').length)} منشور` },
    ...(['admin', 'supervisor'].includes(role) ? [{ tab: 'supervision', icon: Eye, label: 'المتابعة الإشرافية', value: data.visits.length, note: `${ar(data.visits.reduce((n, v) => n + (v.improvement || []).filter((i) => i.status !== 'done').length, 0))} إجراء تحسين مفتوح` }] : []),
    ...(role === 'admin' ? [{ tab: 'automation', icon: Workflow, label: 'قواعد الأتمتة', value: data.rules.length, note: `${ar(data.rules.filter((x) => x.enabled).length)} مفعلة` }] : []),
  ];
  const attention = [
    role === 'admin' && data.runs.filter((r) => r.status === 'failed').length && { icon: AlertTriangle, tone: 'danger', text: `${ar(data.runs.filter((r) => r.status === 'failed').length)} عملية أتمتة فشلت وتحتاج مراجعة`, tab: 'automation' },
    role === 'admin' && data.forms.filter((f) => f.status === 'draft').length && { icon: FileText, tone: 'warning', text: `${ar(data.forms.filter((f) => f.status === 'draft').length)} نموذج ما زال مسودة ولم يُنشر`, tab: 'forms' },
    data.listening.filter((x) => listeningState(x)[0] === 'متأخر').length && { icon: Headphones, tone: 'warning', text: `${ar(data.listening.filter((x) => listeningState(x)[0] === 'متأخر').length)} واجب استماع تجاوز موعده`, tab: 'listening' },
  ].filter(Boolean);
  return (
    <div className={s.stack}>
      <div className={s.tiles}>
        {tiles.map((t) => (
          <button key={t.tab} type="button" className={s.tile} onClick={() => go(t.tab)}>
            <span className={s.tileIcon}><t.icon size={22} aria-hidden="true" /></span>
            <span className={s.tileLabel}>{t.label}</span>
            <strong>{ar(t.value)}</strong>
            <small>{t.note}</small>
          </button>
        ))}
      </div>
      <section className={s.card} aria-labelledby="attention">
        <h2 id="attention" className={s.cardTitle}>يحتاج انتباهك</h2>
        {attention.length ? (
          <ul className={s.attention}>
            {attention.map((a) => (
              <li key={a.text}>
                <span className={`${s.attIcon} ${s[a.tone]}`}><a.icon size={18} aria-hidden="true" /></span>
                <span>{a.text}</span>
                <Btn variant="soft" onClick={() => go(a.tab)}>عرض</Btn>
              </li>
            ))}
          </ul>
        ) : <Empty icon={CheckCircle2} title="لا توجد عناصر معلقة">كل شيء على ما يرام حاليًا.</Empty>}
      </section>
      <p className={s.note}><Info size={16} aria-hidden="true" />اكتمال تشغيل واجب الاستماع يسجل التشغيل الفعلي فقط، ولا يُعد إثباتًا للفهم أو الأداء؛ يبقى تقييم المعلم منفصلًا.</p>
    </div>
  );
}

// ===== واجبات الاستماع =====
function Listening({ items }) {
  const player = useAudioPlayer();
  const [filter, setFilter] = useState('active');
  const shown = items.filter((x) => filter === 'all' || listeningState(x)[2] === filter);
  if (!items.length) return <Empty icon={Headphones} title="لا توجد واجبات استماع">تُنشأ الواجبات من المعلم أو تلقائيًا عبر قواعد الأتمتة عند تفعيلها.</Empty>;
  return (
    <div className={s.stack}>
      <Segmented label="تصفية الواجبات" value={filter} onChange={setFilter} options={[
        { value: 'active', label: 'الجارية', count: ar(items.filter((x) => listeningState(x)[2] === 'active').length) },
        { value: 'done', label: 'المكتملة', count: ar(items.filter((x) => listeningState(x)[2] === 'done').length) },
        { value: 'all', label: 'الكل', count: ar(items.length) },
      ]} />
      {shown.length ? (
        <ul className={s.list}>
          {shown.map((x) => {
            const [label, tone] = listeningState(x);
            const pct = Math.min(100, ((x.completedRepeats || 0) / (x.repeats || 1)) * 100);
            return (
              <li key={x._id} className={s.row}>
                <span className={s.rowIcon}><Headphones size={20} aria-hidden="true" /></span>
                <div className={s.rowMain}>
                  <div className={s.rowTitle}><strong>سورة {surahName(x.surah)} · {ar(x.fromAyah)}–{ar(x.toAyah)}</strong><Badge tone={tone}>{label}</Badge></div>
                  <p className={s.meta}>{x.reciterName || x.reciter}{x.style === 'muallim' ? ' · معلم' : ''} · الموعد {day(x.dueAt)}</p>
                  <div className={s.progressRow}>
                    <div className={s.bar} role="progressbar" aria-valuemin={0} aria-valuemax={x.repeats} aria-valuenow={x.completedRepeats || 0} aria-label="التكرارات المكتملة"><i style={{ width: `${pct}%` }} /></div>
                    <span>{ar(x.completedRepeats || 0)} / {ar(x.repeats)} تكرار</span>
                  </div>
                </div>
                <Btn variant="outline" icon={Play} onClick={() => player?.play({ edition: x.reciter, reciterName: x.reciterName, surah: x.surah, ayah: x.fromAyah, toAyah: x.toAyah, repeats: 1 })}>استماع</Btn>
              </li>
            );
          })}
        </ul>
      ) : <Empty icon={CheckCircle2} title="لا توجد واجبات في هذا التصنيف" />}
    </div>
  );
}

// ===== النماذج =====
function Forms({ role, items, onChange }) {
  const { confirm, toast } = useDialogs();
  const [status, setStatus] = useState('all');
  const [busy, setBusy] = useState('');
  const shown = items.filter((x) => status === 'all' || x.status === status);
  const setFormStatus = async (form, next) => {
    if (next === 'archived' && !(await confirm({ title: 'أرشفة النموذج؟', description: `لن يظهر "${form.name}" للمعلمين بعد الأرشفة، وتبقى الاستجابات السابقة محفوظة.`, confirmLabel: 'أرشفة' }))) return;
    setBusy(form._id);
    try {
      const updated = await updateForm(form._id, { status: next });
      onChange(items.map((x) => (x._id === form._id ? { ...x, ...updated } : x)));
      toast(next === 'published' ? 'نُشر النموذج' : next === 'archived' ? 'أُرشف النموذج' : 'أُعيد النموذج إلى المسودات');
    } catch (e) { toast(e.message || 'تعذر تحديث النموذج', 'error'); }
    setBusy('');
  };
  if (!items.length) return <Empty icon={ClipboardList} title="لا توجد نماذج بعد">{role === 'admin' ? 'النماذج الجديدة تبدأ كمسودة، وتُحفظ نسخة لكل تعديل في الأسئلة.' : 'ستظهر هنا النماذج المنشورة المطلوبة منك.'}</Empty>;
  return (
    <div className={s.stack}>
      {role === 'admin' && (
        <Segmented label="حالة النموذج" value={status} onChange={setStatus} options={[
          { value: 'all', label: 'الكل', count: ar(items.length) },
          ...Object.entries(FORM_STATUS).map(([k, [l]]) => ({ value: k, label: l, count: ar(items.filter((x) => x.status === k).length) })),
        ]} />
      )}
      {shown.length ? (
        <ul className={s.grid}>
          {shown.map((f) => {
            const [label, tone] = FORM_STATUS[f.status] || ['—', 'neutral'];
            const fields = (f.versions?.find((v) => v.version === f.currentVersion)?.sections || []).reduce((n, sec) => n + (sec.fields?.length || 0), 0);
            return (
              <li key={f._id} className={s.formCard}>
                <div className={s.rowTitle}><strong>{f.name}</strong><Badge tone={tone}>{label}</Badge></div>
                <p className={s.meta}>{PURPOSE[f.purpose] || PURPOSE.general} · الإصدار {ar(f.currentVersion)}{fields ? ` · ${ar(fields)} سؤال` : ''}</p>
                <div className={s.chips}>
                  {f.mandatory && <span className={s.chipStrong}>إلزامي</span>}
                  {(f.audience || []).map((a) => <span key={a}>{AUDIENCE[a] || a}</span>)}
                  <span>آخر تحديث {day(f.updatedAt)}</span>
                </div>
                {role === 'admin' && (
                  <div className={s.cardActions}>
                    {f.status === 'draft' && <Btn variant="primary" icon={Send} disabled={busy === f._id} onClick={() => setFormStatus(f, 'published')}>نشر</Btn>}
                    {f.status === 'published' && <Btn variant="outline" icon={Archive} disabled={busy === f._id} onClick={() => setFormStatus(f, 'archived')}>أرشفة</Btn>}
                    {f.status === 'archived' && <Btn variant="outline" icon={History} disabled={busy === f._id} onClick={() => setFormStatus(f, 'draft')}>إعادة كمسودة</Btn>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : <Empty icon={ClipboardList} title="لا توجد نماذج بهذه الحالة" />}
    </div>
  );
}

// ===== المتابعة الإشرافية =====
function Supervision({ items }) {
  const [open, setOpen] = useState(null);
  if (!items.length) return <Empty icon={Eye} title="لا توجد زيارات إشرافية بعد">يسجل المشرف الزيارات الميدانية أو المتابعة أونلاين، مع فصل الملاحظات الداخلية عما يراه المعلم.</Empty>;
  return (
    <ul className={s.list}>
      {items.map((v) => {
        const actions = v.improvement || [];
        const openActions = actions.filter((i) => i.status !== 'done').length;
        const expanded = open === v._id;
        return (
          <li key={v._id} className={`${s.row} ${s.visit}`}>
            <button type="button" className={s.visitHead} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : v._id)}>
              <span className={s.rowIcon}>{v.mode === 'field' ? <ShieldCheck size={20} aria-hidden="true" /> : <MonitorSmartphone size={20} aria-hidden="true" />}</span>
              <span className={s.rowMain}>
                <span className={s.rowTitle}><strong>{v.mode === 'field' ? 'زيارة ميدانية' : 'متابعة أونلاين'}</strong>{actions.length > 0 && <Badge tone={openActions ? 'warning' : 'success'}>{openActions ? `${ar(openActions)} إجراء مفتوح` : 'الإجراءات مكتملة'}</Badge>}</span>
                <span className={s.meta}>{day(v.createdAt)}{v.observations ? ` · ${v.observations.slice(0, 80)}${v.observations.length > 80 ? '…' : ''}` : ''}</span>
              </span>
              <ChevronDown size={18} className={s.chev} aria-hidden="true" />
            </button>
            {expanded && (
              <div className={s.visitBody}>
                {[['الملاحظات', v.observations], ['التوصيات', v.recommendations], ['ما يراه المعلم', v.visibleToTeacher]].filter(([, x]) => x).map(([k, x]) => <div key={k}><h3>{k}</h3><p>{x}</p></div>)}
                {v.internalNotes && <div className={s.internal}><h3>ملاحظات داخلية · لا تظهر للمعلم</h3><p>{v.internalNotes}</p></div>}
                {actions.length > 0 && (
                  <div>
                    <h3>خطة التحسين</h3>
                    <ul className={s.checklist}>
                      {actions.map((a, i) => <li key={i} className={a.status === 'done' ? s.done : ''}><CheckCircle2 size={16} aria-hidden="true" />{a.action}{a.dueAt && <small> · حتى {day(a.dueAt)}</small>}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ===== الأتمتة =====
function Automation({ rules, runs, onRules }) {
  const { confirm, toast } = useDialogs();
  const [busy, setBusy] = useState('');
  const toggle = async (rule) => {
    const next = !rule.enabled;
    if (next && !(await confirm({ title: 'تفعيل القاعدة؟', description: `ستُنفّذ "${ACTIONS[rule.action] || rule.action}" تلقائيًا عند "${EVENTS[rule.event] || rule.event}".`, confirmLabel: 'تفعيل', tone: 'primary' }))) return;
    setBusy(rule._id);
    try {
      await updateAutomationRule(rule._id, { enabled: next });
      onRules(rules.map((r) => (r._id === rule._id ? { ...r, enabled: next } : r)));
      toast(next ? 'فُعّلت القاعدة' : 'أُوقفت القاعدة');
    } catch (e) { toast(e.message || 'تعذر تحديث القاعدة', 'error'); }
    setBusy('');
  };
  return (
    <div className={s.stack}>
      <section className={s.card} aria-labelledby="rules">
        <h2 id="rules" className={s.cardTitle}>القواعد <small>القواعد الجديدة متوقفة افتراضيًا، والتنفيذ لا يتكرر لنفس الحدث.</small></h2>
        {rules.length ? (
          <ul className={s.list}>
            {rules.map((r) => (
              <li key={r._id} className={s.row}>
                <span className={`${s.rowIcon} ${r.enabled ? s.on : ''}`}><Zap size={20} aria-hidden="true" /></span>
                <div className={s.rowMain}>
                  <div className={s.rowTitle}><strong>{r.name}</strong></div>
                  <p className={s.flow}><span>عند {EVENTS[r.event] || r.event}</span><span aria-hidden="true">←</span><span>{ACTIONS[r.action] || r.action}</span></p>
                </div>
                <label className={s.switch}>
                  <span className={s.switchText}>{r.enabled ? 'مفعلة' : 'متوقفة'}</span>
                  <input type="checkbox" role="switch" checked={Boolean(r.enabled)} disabled={busy === r._id} onChange={() => toggle(r)} aria-label={`تفعيل ${r.name}`} />
                  <span className={s.track} aria-hidden="true" />
                </label>
              </li>
            ))}
          </ul>
        ) : <Empty icon={Workflow} title="لا توجد قواعد أتمتة" />}
      </section>
      <section className={s.card} aria-labelledby="runs">
        <h2 id="runs" className={s.cardTitle}>سجل يحتاج متابعة <small>العمليات المعلقة أو الفاشلة دون تعطيل حفظ التقارير.</small></h2>
        {runs.length ? (
          <ul className={s.list}>
            {runs.map((x) => {
              const [label, tone] = RUN_STATUS[x.status] || [x.status, 'neutral'];
              return (
                <li key={x._id} className={s.row}>
                  <span className={`${s.rowIcon} ${x.status === 'failed' ? s.bad : ''}`}>{x.status === 'failed' ? <AlertTriangle size={20} aria-hidden="true" /> : <History size={20} aria-hidden="true" />}</span>
                  <div className={s.rowMain}>
                    <div className={s.rowTitle}><strong>{x.rule?.name || 'قاعدة محذوفة'}</strong><Badge tone={tone}>{label}</Badge></div>
                    <p className={s.meta}>{ACTIONS[x.rule?.action] || ''} · محاولات {ar(x.attempts || 0)} · {day(x.updatedAt)}</p>
                    {x.error && <p className={s.error}>{x.error}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <Empty icon={CheckCircle2} title="لا توجد عمليات معلقة">تُنفّذ القواعد المفعلة بنجاح.</Empty>}
      </section>
    </div>
  );
}

const EMPTY = { listening: [], forms: [], rules: [], runs: [], visits: [] };

export default function EducationV2Page() {
  const role = getUserRole();
  const [data, setData] = useState(EMPTY);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('overview');
  const [reload, setReload] = useState(0);
  const staff = ['admin', 'supervisor'].includes(role);

  useEffect(() => {
    let alive = true;
    const jobs = {
      listening: getListening().catch(() => []),
      forms: getForms(),
      ...(role === 'admin' ? { rules: getAutomationRules(), runs: getAutomationFollowUp() } : {}),
      ...(staff ? { visits: getSupervision() } : {}),
    };
    Promise.all(Object.entries(jobs).map(([k, p]) => p.then((v) => [k, Array.isArray(v) ? v : []])))
      .then((rows) => { if (alive) { setData({ ...EMPTY, ...Object.fromEntries(rows) }); setState('ready'); } })
      .catch((e) => { if (alive) { setError(e.message || 'تعذر تحميل البيانات'); setState('error'); } });
    return () => { alive = false; };
  }, [role, staff, reload]);

  const tabs = useMemo(() => [
    { value: 'overview', label: 'نظرة عامة', icon: LayoutGrid },
    { value: 'listening', label: 'واجبات الاستماع', icon: Headphones, count: state === 'ready' ? ar(data.listening.length) : undefined },
    { value: 'forms', label: 'النماذج', icon: ClipboardList, count: state === 'ready' ? ar(data.forms.length) : undefined },
    ...(staff ? [{ value: 'supervision', label: 'المتابعة الإشرافية', icon: Eye, count: state === 'ready' ? ar(data.visits.length) : undefined }] : []),
    ...(role === 'admin' ? [{ value: 'automation', label: 'الأتمتة', icon: Workflow, count: state === 'ready' && data.runs.length ? ar(data.runs.length) : undefined }] : []),
  ], [data, role, staff, state]);
  const retry = useCallback(() => { setState('loading'); setReload((n) => n + 1); }, []);

  return (
    <div className={s.page}>
      <header className={s.head}>
        <div>
          <h1>التوسع التعليمي</h1>
          <p>واجبات الاستماع، النماذج المقننة، المتابعة الإشرافية والأتمتة — في مساحة واحدة.</p>
        </div>
        {state === 'ready' && <Btn variant="outline" icon={RefreshCw} onClick={retry}>تحديث</Btn>}
      </header>

      <div className={s.tabs}>
        <Segmented role="tablist" label="أقسام التوسع التعليمي" value={tab} onChange={setTab} options={tabs.map((t) => ({ ...t, controls: 'edu-panel' }))} />
      </div>

      <div id="edu-panel" role="tabpanel" aria-label={tabs.find((t) => t.value === tab)?.label} className={s.panel}>
        {state === 'loading' && <Skeleton />}
        {state === 'error' && (
          <div className={s.errorState} role="alert">
            <AlertTriangle size={26} aria-hidden="true" />
            <strong>تعذر تحميل بيانات التوسع التعليمي</strong>
            <p>{error}</p>
            <Btn icon={RefreshCw} onClick={retry}>إعادة المحاولة</Btn>
          </div>
        )}
        {state === 'ready' && tab === 'overview' && <Overview role={role} data={data} go={setTab} />}
        {state === 'ready' && tab === 'listening' && <Listening items={data.listening} />}
        {state === 'ready' && tab === 'forms' && <Forms role={role} items={data.forms} onChange={(forms) => setData((d) => ({ ...d, forms }))} />}
        {state === 'ready' && tab === 'supervision' && staff && <Supervision items={data.visits} />}
        {state === 'ready' && tab === 'automation' && role === 'admin' && <Automation rules={data.rules} runs={data.runs} onRules={(rules) => setData((d) => ({ ...d, rules }))} />}
      </div>
    </div>
  );
}
