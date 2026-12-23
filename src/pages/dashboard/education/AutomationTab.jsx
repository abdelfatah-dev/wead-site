import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, FlaskConical, History, Info, Pencil, Plus, RefreshCw, RotateCcw, Save, ShieldAlert, Workflow, Zap,
} from 'lucide-react';
import {
  createAutomationRule, getAutomationRules, getReciters, updateAutomationRule,
} from '../../../services/educationV2Api.js';
import {
  getAutomationCatalog, listAutomationRuns, retryAutomationRun, simulateAutomationRule,
} from '../../../services/platformApi.js';
import { listInitiatives } from '../../../services/initiativesApi.js';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Select from '../../../components/ui/Select.jsx';
import { Btn, ChipToggle, Field, Input, Segmented, Sheet, Stepper, Switch, TextArea } from '../../../components/ui/Controls.jsx';
import { SURAHS, ayahCount } from '../../../utils/quran.js';
import { Empty, Skeleton } from './shared.jsx';
import { ar, day, usePaged } from './eduUtils.js';
import s from './EducationV2Page.module.css';
import f from './forms.module.css';

const RUN_STATUS = { pending: ['بانتظار التنفيذ', 'info'], running: ['قيد التنفيذ', 'info'], failed: ['فشل', 'danger'], succeeded: ['نجح', 'success'] };
const ATTENDANCE = [{ value: 'present', label: 'حاضر' }, { value: 'late', label: 'متأخر' }, { value: 'absent', label: 'غائب' }, { value: 'excused', label: 'بعذر' }];
const AWARD_TYPES = [{ value: 'halaqa_knight', label: 'فارس الحلقة' }, { value: 'month_knight', label: 'فارس الشهر' }, { value: 'first_attendee', label: 'أول الحاضرين' }];
const AWARD_FILTER = [...AWARD_TYPES, { value: 'initiative', label: 'تكريم مبادرة' }, { value: 'custom', label: 'تكريم مخصص' }];

// نص مختصر لنتيجة التنفيذ أو المحاكاة
function resultText(result) {
  if (!result) return '';
  if (result.skipped) return `تخطٍّ: ${result.skipped}`;
  const parts = [];
  if (result.recipients !== undefined) parts.push(`${ar(result.recipients)} مستلم`);
  if (result.assignments !== undefined) parts.push(`أُسند ${ar(result.assignments)} واجب استماع`);
  if (result.students !== undefined) parts.push(`${ar(result.students)} طالب`);
  if (result.reports !== undefined) parts.push(`${ar(result.reports)} تقرير دوري${result.published ? ' منشور' : ' (مسودات)'}`);
  if (result.candidates !== undefined) parts.push('يوجد فائز واضح');
  if (Array.isArray(result.awards)) {
    const done = result.awards.filter((x) => !x.skipped && !x.candidate).length;
    const cand = result.awards.filter((x) => x.candidate).length;
    const skipped = result.awards.filter((x) => x.skipped);
    if (done) parts.push(`${ar(done)} تكريم`);
    if (cand) parts.push(`${ar(cand)} مرشح`);
    skipped.forEach((x) => parts.push(`${x.halaqa ? `${x.halaqa}: ` : ''}${x.skipped === 'duplicate' ? 'موجود مسبقًا' : x.skipped}`));
  }
  return parts.join(' · ') || 'تم';
}

const emptyDraft = (catalog) => {
  const event = Object.keys(catalog.events)[0];
  return { name: '', event, action: catalog.events[event].actions[0], conditions: {}, config: { recipients: [], title: '', body: '' } };
};
const defaultConfig = (action, event, catalog) => {
  if (action === 'notification.send') return { recipients: catalog.events[event].recipients.slice(0, 1), title: '', body: '' };
  if (action === 'supervision_task.create') return { title: '', body: '' };
  if (action === 'listening.create') return { reciter: 'ar.alafasy', reciterName: 'مشاري العفاسي', surah: 1, fromAyah: 1, toAyah: 7, repeats: 3, dueInDays: 3 };
  if (action === 'period_report.generate') return { publish: false };
  if (action.startsWith('award.')) return event.startsWith('schedule.') ? { awardType: event === 'schedule.monthly' ? 'month_knight' : 'halaqa_knight', ...(action === 'award.generate' ? { autoPublish: false } : {}) } : { ...(action === 'award.generate' ? { autoPublish: false } : {}) };
  return {};
};

function RuleBuilder({ catalog, halaqas, rule, onClose, onSaved }) {
  const { toast } = useDialogs();
  const [d, setD] = useState(() => (rule
    ? { name: rule.name, event: catalog.events[rule.event] ? rule.event : Object.keys(catalog.events)[0], action: rule.action, conditions: rule.conditions || {}, config: rule.config || {} }
    : emptyDraft(catalog)));
  const [reciters, setReciters] = useState(null);
  const [initiatives, setInitiatives] = useState(null);
  const [busy, setBusy] = useState(false);
  const ev = catalog.events[d.event];
  const actionOk = ev.actions.includes(d.action);
  const action = actionOk ? d.action : ev.actions[0];
  const cfg = d.config || {};
  const setCfg = (k, v) => setD((x) => ({ ...x, config: { ...x.config, [k]: v } }));
  const setCond = (k, v) => setD((x) => {
    const conditions = { ...x.conditions };
    if (v === undefined || (Array.isArray(v) && !v.length)) delete conditions[k]; else conditions[k] = v;
    return { ...x, conditions };
  });
  useEffect(() => { if (action === 'listening.create' && !reciters) getReciters().then(setReciters).catch(() => setReciters([])); }, [action, reciters]);
  useEffect(() => { if (ev.conditions.includes('initiatives') && !initiatives) listInitiatives().then((r) => setInitiatives(Array.isArray(r) ? r : r?.items || [])).catch(() => setInitiatives([])); }, [ev, initiatives]);

  const changeEvent = (event) => setD((x) => {
    const def = catalog.events[event];
    const nextAction = def.actions.includes(x.action) ? x.action : def.actions[0];
    const conditions = Object.fromEntries(Object.entries(x.conditions || {}).filter(([k]) => def.conditions.includes(k)));
    return { ...x, event, action: nextAction, conditions, config: defaultConfig(nextAction, event, catalog) };
  });
  const changeAction = (next) => setD((x) => ({ ...x, action: next, config: defaultConfig(next, x.event, catalog) }));

  const submit = async () => {
    if (!d.name.trim()) { toast('اكتب اسم القاعدة', 'error'); return; }
    setBusy(true);
    const body = { name: d.name.trim(), event: d.event, action, conditions: d.conditions, config: cfg };
    try {
      const saved = rule ? await updateAutomationRule(rule._id, body) : await createAutomationRule(body);
      toast(rule ? 'حُفظت القاعدة' : 'أُنشئت القاعدة متوقفة — فعّلها بعد مراجعة المحاكاة');
      onSaved(saved);
    } catch (e) { toast(e.message || 'تعذر الحفظ', 'error'); setBusy(false); }
  };
  const count = ayahCount(Number(cfg.surah) || 1);

  return (
    <Sheet wide title={rule ? 'تعديل قاعدة أتمتة' : 'قاعدة أتمتة جديدة'} subtitle="عند حدث ← بشروط اختيارية ← إجراء واحد. القواعد الجديدة تُحفظ متوقفة." onClose={onClose} footer={(
      <>
        <Btn variant="outline" onClick={onClose}>إلغاء</Btn>
        <Btn icon={Save} onClick={submit} disabled={busy}>{busy ? 'جاري الحفظ…' : 'حفظ القاعدة'}</Btn>
      </>
    )}>
      <Field label="اسم القاعدة"><Input value={d.name} maxLength={120} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="مثال: إبلاغ الأسرة بالغياب" /></Field>
      <div className={f.fieldGrid}>
        <Field label="١. عند">
          <Select value={d.event} onChange={(e) => changeEvent(e.target.value)} aria-label="الحدث">
            {Object.entries(catalog.events).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </Field>
        <Field label="٣. نفّذ">
          <Select value={action} onChange={(e) => changeAction(e.target.value)} aria-label="الإجراء">
            {ev.actions.map((k) => <option key={k} value={k}>{catalog.actions[k]}</option>)}
          </Select>
        </Field>
      </div>

      {ev.conditions.length > 0 && (
        <fieldset className={s.fieldset}>
          <legend>٢. الشروط (اختيارية)</legend>
          {ev.conditions.includes('halaqas') && halaqas.length > 0 && (
            <Field label="الحلقات" help="بدون اختيار = كل الحلقات"><ChipToggle label="الحلقات" value={d.conditions.halaqas || []} onChange={(v) => setCond('halaqas', v)} options={halaqas.map((h) => ({ value: h._id, label: h.name }))} /></Field>
          )}
          {ev.conditions.includes('attendance') && (
            <Field label="يخص الطلاب بحالة" help="للإشعار: تصل الأسرة عن ابنها فقط إذا طابقت حالته"><ChipToggle label="حالة الحضور" value={d.conditions.attendance || []} onChange={(v) => setCond('attendance', v)} options={ATTENDANCE} /></Field>
          )}
          {ev.conditions.includes('minAbsent') && (
            <Field label="فقط إذا غاب على الأقل">
              <div className={f.inline}>
                <Switch checked={Boolean(d.conditions.minAbsent)} onChange={(on) => setCond('minAbsent', on ? 3 : undefined)}>تفعيل الحد الأدنى</Switch>
                {d.conditions.minAbsent ? <Stepper label="أقل عدد غياب" min={1} max={300} value={d.conditions.minAbsent} onChange={(v) => setCond('minAbsent', v)} /> : null}
              </div>
            </Field>
          )}
          {ev.conditions.includes('initiatives') && (
            initiatives === null ? <Skeleton rows={1} /> : initiatives.length
              ? <Field label="المبادرات" help="بدون اختيار = كل المبادرات"><ChipToggle label="المبادرات" value={d.conditions.initiatives || []} onChange={(v) => setCond('initiatives', v)} options={initiatives.map((x) => ({ value: x._id, label: x.title || x.name }))} /></Field>
              : <p className={f.muted}>لا توجد مبادرات — تنطبق القاعدة على كل المبادرات.</p>
          )}
          {ev.conditions.includes('awardTypes') && (
            <Field label="أنواع التكريم"><ChipToggle label="أنواع التكريم" value={d.conditions.awardTypes || []} onChange={(v) => setCond('awardTypes', v)} options={AWARD_FILTER} /></Field>
          )}
        </fieldset>
      )}

      <fieldset className={s.fieldset}>
        <legend>إعدادات الإجراء</legend>
        {action === 'notification.send' && (
          <Field label="المستلمون"><ChipToggle label="المستلمون" value={cfg.recipients || []} onChange={(v) => setCfg('recipients', v)} options={ev.recipients.map((r) => ({ value: r, label: catalog.recipients[r] }))} /></Field>
        )}
        {action === 'supervision_task.create' && <p className={f.muted}>تصل للمشرف كمهمة متابعة (إشعار يفتح الجلسة أو الحلقة).</p>}
        {(action === 'notification.send' || action === 'supervision_task.create') && (
          <>
            <Field label="العنوان"><Input value={cfg.title || ''} maxLength={120} onChange={(e) => setCfg('title', e.target.value)} placeholder="مثال: غياب في {halaqa}" /></Field>
            <Field label="النص (اختياري)" help={`متغيرات متاحة: ${catalog.placeholders.join(' ')}`}><TextArea value={cfg.body || ''} maxLength={300} rows={2} onChange={(e) => setCfg('body', e.target.value)} /></Field>
          </>
        )}
        {action === 'listening.create' && (
          <div className={f.fieldGrid}>
            <Field label="القارئ">
              <Select value={cfg.reciter} onChange={(e) => { const r = (reciters || []).find((x) => x.id === e.target.value); setD((x) => ({ ...x, config: { ...x.config, reciter: e.target.value, reciterName: r?.name } })); }} aria-label="القارئ" searchable>
                {!(reciters || []).some((r) => r.id === cfg.reciter) && <option value={cfg.reciter}>{cfg.reciterName || cfg.reciter}</option>}
                {(reciters || []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
            <Field label="السورة">
              <Select value={cfg.surah} onChange={(e) => { const n = Number(e.target.value); setD((x) => ({ ...x, config: { ...x.config, surah: n, fromAyah: 1, toAyah: Math.min(ayahCount(n), 10) } })); }} aria-label="السورة" searchable>
                {SURAHS.map((x, i) => <option key={x[0]} value={i + 1}>{ar(i + 1)}. {x[0]}</option>)}
              </Select>
            </Field>
            <Field label="من الآية"><Stepper label="من الآية" min={1} max={count} value={cfg.fromAyah} onChange={(v) => setD((x) => ({ ...x, config: { ...x.config, fromAyah: v, toAyah: Math.max(Number(v) || 1, x.config.toAyah) } }))} /></Field>
            <Field label="إلى الآية"><Stepper label="إلى الآية" min={Number(cfg.fromAyah) || 1} max={count} value={cfg.toAyah} onChange={(v) => setCfg('toAyah', v)} /></Field>
            <Field label="عدد مرات الاستماع"><Stepper label="عدد المرات" min={1} max={100} value={cfg.repeats} onChange={(v) => setCfg('repeats', v)} /></Field>
            <Field label="المهلة بالأيام"><Stepper label="المهلة" min={1} max={30} value={cfg.dueInDays} onChange={(v) => setCfg('dueInDays', v)} /></Field>
          </div>
        )}
        {action === 'listening.create' && <p className={f.muted}>يُسند للطلاب الحاضرين والمتأخرين في الجلسة فقط، باسم معلم الحلقة.</p>}
        {action === 'period_report.generate' && (
          <Switch checked={Boolean(cfg.publish)} onChange={(v) => setCfg('publish', v)}>نشر التقارير مباشرة للأسر (بدون مراجعة المعلم)</Switch>
        )}
        {action.startsWith('award.') && d.event.startsWith('schedule.') && (
          <Field label="نوع التكريم">
            <Segmented label="نوع التكريم" value={cfg.awardType} onChange={(v) => setCfg('awardType', v)} options={AWARD_TYPES.filter((t) => t.value !== 'month_knight' || d.event === 'schedule.monthly')} />
          </Field>
        )}
        {action.startsWith('award.') && !d.event.startsWith('schedule.') && <p className={f.muted}>صاحب المركز الأول في ترتيب المبادرة؛ عند التعادل لا يُمنح تلقائيًا ويُختار يدويًا.</p>}
        {action === 'award.nominate' && <p className={f.muted}>يُنشأ التكريم مسودة تنتظر اعتماد شؤون الطلاب، ولا يتكرر لنفس الفترة.</p>}
        {action === 'award.generate' && (
          <Switch checked={cfg.autoPublish === true} onChange={(v) => setCfg('autoPublish', v)}>أؤكد النشر التلقائي للتكريم وإبلاغ الأسرة دون مراجعة</Switch>
        )}
      </fieldset>
    </Sheet>
  );
}

function SimulationSheet({ rule, onClose }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    simulateAutomationRule(rule._id).then((data) => setState({ data })).catch((e) => setState({ error: e.message || 'تعذرت المحاكاة' }));
  }, [rule._id]);
  return (
    <Sheet title={`محاكاة: ${rule.name}`} subtitle="تشغيل تجريبي على أحدث حدث مناسب — لا يُرسل شيء ولا يُنشأ شيء" onClose={onClose} footer={<Btn onClick={onClose}>إغلاق</Btn>}>
      {state.loading ? <Skeleton rows={2} /> : state.error ? <p className={s.error}>{state.error}</p> : !state.data.available ? (
        <p className={s.note}><Info size={16} aria-hidden="true" />{state.data.message}</p>
      ) : (
        <div className={s.stack}>
          <p className={s.flow}><span>{rule.summary}</span></p>
          <div className={s.simResult}><FlaskConical size={20} aria-hidden="true" /><strong>{resultText(state.data.result)}</strong></div>
          {state.data.payload?.period && <p className={f.muted}>الفترة: {state.data.payload.period.from} → {state.data.payload.period.to}</p>}
        </div>
      )}
    </Sheet>
  );
}

function RunsHistory({ catalog, ruleFilter, onClearRule, rules }) {
  const { toast } = useDialogs();
  const [status, setStatus] = useState('all');
  const fetcher = useCallback((p) => listAutomationRuns(p), []);
  const params = useMemo(() => ({ status, ...(ruleFilter ? { rule: ruleFilter } : {}) }), [status, ruleFilter]);
  const list = usePaged(fetcher, params);
  const [busy, setBusy] = useState('');
  const retry = async (run) => {
    setBusy(run._id);
    try {
      const out = await retryAutomationRun(run._id);
      toast(out?.status === 'succeeded' ? 'نجحت إعادة التنفيذ' : `فشلت إعادة التنفيذ: ${out?.error || ''}`, out?.status === 'succeeded' ? undefined : 'error');
      list.reload();
    } catch (e) { toast(e.message || 'تعذرت الإعادة', 'error'); }
    setBusy('');
  };
  const ruleName = ruleFilter && rules.find((r) => r._id === ruleFilter)?.name;
  return (
    <section className={s.card} aria-labelledby="runs">
      <h2 id="runs" className={s.cardTitle}>سجل التنفيذ <small>كل تشغيل مسجل بنتيجته؛ الفاشل يُعاد آليًا حتى ٣ محاولات ثم يُبلغ الإدارة.</small></h2>
      <div className={f.inline}>
        <Segmented label="حالة التنفيذ" value={status} onChange={setStatus} options={[{ value: 'all', label: 'الكل' }, { value: 'failed', label: 'فشل' }, { value: 'succeeded', label: 'نجح' }, { value: 'pending', label: 'معلق' }]} />
        {ruleName && <Btn variant="soft" onClick={onClearRule}>القاعدة: {ruleName} ✕</Btn>}
      </div>
      {list.loading ? <Skeleton /> : list.error ? <p className={s.error}>{list.error}</p> : list.items.length ? (
        <>
          <ul className={s.list}>
            {list.items.map((x) => {
              const [label, tone] = RUN_STATUS[x.status] || [x.status, 'neutral'];
              return (
                <li key={x._id} className={s.row}>
                  <span className={`${s.rowIcon} ${x.status === 'failed' ? s.bad : x.status === 'succeeded' ? s.on : ''}`}>{x.status === 'failed' ? <AlertTriangle size={20} aria-hidden="true" /> : <History size={20} aria-hidden="true" />}</span>
                  <div className={s.rowMain}>
                    <div className={s.rowTitle}><strong>{x.rule?.name || 'قاعدة محذوفة'}</strong><Badge tone={tone}>{label}</Badge></div>
                    <p className={s.meta}>{catalog.events[x.event || x.rule?.event]?.label || ''} · محاولات {ar(x.attempts || 0)} · {day(x.finishedAt || x.updatedAt)}</p>
                    {x.status === 'succeeded' && x.result && <p className={s.meta}>{resultText(x.result)}</p>}
                    {x.error && <p className={s.error}>سبب الفشل: {x.error}</p>}
                    {x.status === 'failed' && x.nextAttemptAt && <p className={s.meta}>إعادة تلقائية {day(x.nextAttemptAt)}</p>}
                  </div>
                  {x.status === 'failed' && <Btn variant="outline" icon={RotateCcw} disabled={busy === x._id} onClick={() => retry(x)}>{busy === x._id ? '…' : 'إعادة'}</Btn>}
                </li>
              );
            })}
          </ul>
          {list.hasMore && <Btn variant="outline" onClick={list.loadMore} disabled={list.more}>{list.more ? 'جاري التحميل…' : 'عرض المزيد'}</Btn>}
        </>
      ) : <Empty icon={History} title="لا توجد عمليات تنفيذ">تظهر هنا عند وقوع حدث يطابق قاعدة مفعّلة.</Empty>}
    </section>
  );
}

// الأتمتة: محرك تنفيذ فعلي مبني على الأحداث (Phase 07). لا تُنفذ أي قاعدة قبل تفعيلها صراحة من الإدارة.
export default function AutomationTab({ halaqas, onRules }) {
  const { confirm, toast } = useDialogs();
  const [catalog, setCatalog] = useState(null);
  const [rules, setRules] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [simulating, setSimulating] = useState(null);
  const [ruleFilter, setRuleFilter] = useState('');
  const [busy, setBusy] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    Promise.all([getAutomationCatalog(), getAutomationRules()])
      .then(([c, r]) => { if (alive) { setCatalog(c); setRules(r); setError(''); } })
      .catch((e) => alive && setError(e.message || 'تعذر تحميل الأتمتة'));
    return () => { alive = false; };
  }, [attempt]);
  const load = () => setAttempt((n) => n + 1);
  useEffect(() => { if (rules) onRules?.(rules); }, [rules, onRules]);

  const replace = (rule) => setRules((list) => (list.some((r) => r._id === rule._id) ? list.map((r) => (r._id === rule._id ? rule : r)) : [rule, ...list]));
  const toggle = async (rule) => {
    const on = !rule.active;
    if (on && !(await confirm({ title: 'تفعيل القاعدة؟', description: `${rule.summary}. ستُنفذ تلقائيًا عند كل حدث مطابق من الآن. جرّب المحاكاة أولًا إن لم تفعل.`, confirmLabel: 'تفعيل', tone: 'primary' }))) return;
    setBusy(rule._id);
    try {
      replace(await updateAutomationRule(rule._id, { enabled: on }));
      toast(on ? 'فُعّلت القاعدة وبدأ تنفيذها' : 'أُوقفت القاعدة');
    } catch (e) { toast(e.message || 'تعذر التحديث', 'error'); }
    setBusy('');
  };

  if (error) return <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>تعذر تحميل الأتمتة</strong><p>{error}</p><Btn icon={RefreshCw} onClick={load}>إعادة المحاولة</Btn></div>;
  if (!catalog || !rules) return <Skeleton />;
  const legacy = rules.filter((r) => r.needsActivation || !r.supported);
  return (
    <div className={s.stack}>
      {legacy.length > 0 && (
        <div className={s.soon} role="note">
          <ShieldAlert size={20} aria-hidden="true" />
          <div><strong>{legacy.length === 1 ? 'قاعدة سابقة لا تعمل' : `قواعد سابقة لا تعمل (${ar(legacy.length)})`} حتى تراجعها</strong><p>القواعد المحفوظة قبل إطلاق المحرك لا تُنفذ تلقائيًا. افتح كل قاعدة، تأكد من إعداداتها وجرّب المحاكاة، ثم فعّلها صراحة.</p></div>
        </div>
      )}
      <section className={s.card} aria-labelledby="rules">
        <div className={s.cardHead}>
          <h2 id="rules" className={s.cardTitle}>القواعد <small>عند حدث ← شروط ← إجراء. لا تكرار للتنفيذ لنفس الحدث.</small></h2>
          <Btn icon={Plus} onClick={() => setEditing('new')}>قاعدة جديدة</Btn>
        </div>
        {rules.length ? (
          <ul className={s.list}>
            {rules.map((r) => (
              <li key={r._id} className={`${s.row} ${s.ruleRow}`}>
                <span className={`${s.rowIcon} ${r.active ? s.on : ''}`}><Zap size={20} aria-hidden="true" /></span>
                <div className={s.rowMain}>
                  <div className={s.rowTitle}>
                    <strong>{r.name}</strong>
                    {r.active ? <Badge tone="success">مفعّلة</Badge> : !r.supported ? <Badge tone="danger">غير مدعومة</Badge> : r.needsActivation ? <Badge tone="warning">تحتاج تفعيل</Badge> : <Badge tone="neutral">متوقفة</Badge>}
                    {r.lastStatus === 'failed' && <Badge tone="danger">آخر تنفيذ فشل</Badge>}
                  </div>
                  <p className={s.meta}>{r.summary}</p>
                  {(r.runCount > 0 || r.lastRunAt) && <p className={s.meta}>نُفذت {ar(r.runCount || 0)} مرة{r.failCount ? ` (فشل ${ar(r.failCount)})` : ''}{r.lastRunAt ? ` · آخرها ${day(r.lastRunAt)}` : ''}</p>}
                  <div className={s.rowActions}>
                    <Btn variant="ghost" icon={Pencil} onClick={() => setEditing(r)}>تعديل</Btn>
                    {r.supported && <Btn variant="ghost" icon={FlaskConical} onClick={() => setSimulating(r)}>محاكاة</Btn>}
                    <Btn variant="ghost" icon={History} onClick={() => setRuleFilter(r._id)}>السجل</Btn>
                  </div>
                </div>
                <label className={s.switch}>
                  <span className={s.switchText}>{r.active ? 'تعمل' : 'متوقفة'}</span>
                  <input type="checkbox" role="switch" checked={r.active} disabled={busy === r._id || (!r.supported && !r.active)} onChange={() => toggle(r)} aria-label={`تفعيل ${r.name}`} />
                  <span className={s.track} aria-hidden="true" />
                </label>
              </li>
            ))}
          </ul>
        ) : <Empty icon={Workflow} title="لا توجد قواعد أتمتة" action={<Btn variant="soft" icon={Plus} onClick={() => setEditing('new')}>قاعدة جديدة</Btn>}>مثال: إبلاغ ولي الأمر عند غياب ابنه، أو توليد التقارير الأسبوعية كل سبت.</Empty>}
      </section>
      <RunsHistory catalog={catalog} rules={rules} ruleFilter={ruleFilter} onClearRule={() => setRuleFilter('')} />
      <p className={s.note}><CheckCircle2 size={16} aria-hidden="true" />الأحداث والإجراءات محددة مسبقًا. التسلسل بين القواعد محدود بخطوة واحدة (مثل: تكريم آلي ← إشعار) فلا تحدث حلقات، وكل تفعيل أو تعديل يُسجل في سجل العمليات.</p>
      {editing && <RuleBuilder catalog={catalog} halaqas={halaqas} rule={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={(r) => { replace(r); setEditing(null); }} />}
      {simulating && <SimulationSheet rule={simulating} onClose={() => setSimulating(null)} />}
    </div>
  );
}
