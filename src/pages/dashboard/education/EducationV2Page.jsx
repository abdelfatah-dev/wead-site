import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, CheckCircle2, ClipboardCheck, ClipboardList, Eye, FileText, Headphones, History, Info, LayoutGrid,
  Clock, RefreshCw, TrendingUp, Workflow, Zap,
} from 'lucide-react';
import {
  getAutomationFollowUp, getAutomationRules, getForms, getSupervision, listListening, updateAutomationRule,
} from '../../../services/educationV2Api.js';
import { getUserRole } from '../../../services/api.js';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { Btn, Segmented } from '../../../components/ui/Controls.jsx';
import { Empty, Skeleton } from './shared.jsx';
import { ar, day, idOf, useHalaqas } from './eduUtils.js';
import s from './EducationV2Page.module.css';

const FormsTab = lazy(() => import('./FormBuilder.jsx'));
const EvaluationTab = lazy(() => import('./EvaluationTab.jsx'));
const SupervisionTab = lazy(() => import('./SupervisionTab.jsx'));
const DevelopmentTab = lazy(() => import('./DevelopmentTab.jsx'));
const ListeningTab = lazy(() => import('./ListeningTab.jsx'));

const EVENTS = {
  'session.completed': 'اكتمال جلسة', 'student_report.approved': 'اعتماد تقرير طالب', 'attendance.completed': 'اكتمال التحضير',
  'evaluation.approved': 'اعتماد تقييم', 'initiative.ended': 'انتهاء مبادرة', 'program.completed': 'اكتمال برنامج', 'award.approved': 'اعتماد تكريم',
};
const ACTIONS = {
  'listening.create': 'إنشاء واجب استماع', 'notification.send': 'إرسال إشعار', 'summary.publish': 'نشر ملخص',
  'private_report.send': 'إرسال تقرير خاص', 'award.nominate': 'ترشيح لتكريم', 'supervision_task.create': 'إنشاء مهمة إشرافية',
};
const RUN_STATUS = { pending: ['بانتظار التنفيذ', 'info'], running: ['قيد التنفيذ', 'info'], failed: ['فشل', 'danger'], succeeded: ['نجح', 'success'] };

// ===== نظرة عامة =====
function Overview({ role, data, go }) {
  const tiles = [
    { tab: 'listening', icon: Headphones, label: 'واجبات الاستماع الجارية', value: data.listening.active, note: `${ar(data.listening.completed)} مكتمل` },
    role === 'admin'
      ? { tab: 'forms', icon: ClipboardList, label: 'نماذج التقييم', value: data.forms.length, note: `${ar(data.forms.filter((x) => x.status === 'published').length)} منشور` }
      : { tab: 'evaluation', icon: ClipboardCheck, label: 'تقييماتي', value: data.forms.filter((x) => x.status === 'published' && ['pre_session', 'post_session'].includes(x.purpose)).length, note: 'نموذج متاح للتعبئة' },
    ...(['admin', 'supervisor', 'teacher'].includes(role) ? [{ tab: 'supervision', icon: Eye, label: role === 'teacher' ? 'زياراتي الإشرافية' : 'المتابعة الإشرافية', value: data.visits.length, note: role === 'teacher' ? 'زيارة' : `${ar(new Set(data.visits.map((v) => idOf(v.teacher))).size)} معلم` }, { tab: 'development', icon: TrendingUp, label: 'خطط التحسين', value: data.visits.reduce((n, v) => n + (v.improvement || []).filter((i) => i.status !== 'done').length, 0), note: 'إجراء مفتوح' }] : []),
    ...(role === 'admin' ? [{ tab: 'automation', icon: Workflow, label: 'قواعد الأتمتة', value: data.rules.length, note: 'التنفيذ قريبًا' }] : []),
  ];
  const attention = [
    role === 'admin' && data.runs.filter((r) => r.status === 'failed').length && { icon: AlertTriangle, tone: 'danger', text: `${ar(data.runs.filter((r) => r.status === 'failed').length)} عملية أتمتة فشلت وتحتاج مراجعة`, tab: 'automation' },
    role === 'admin' && data.forms.filter((f) => f.status === 'draft').length && { icon: FileText, tone: 'warning', text: `${ar(data.forms.filter((f) => f.status === 'draft').length)} نموذج ما زال مسودة ولم يُنشر`, tab: 'forms' },
    data.listening.overdue && { icon: Headphones, tone: 'warning', text: `${ar(data.listening.overdue)} واجب استماع تجاوز موعده`, tab: 'listening' },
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

// ===== الأتمتة =====
function Automation({ rules, runs, onRules }) {
  const { confirm, toast } = useDialogs();
  const [busy, setBusy] = useState('');
  const toggle = async (rule) => {
    const next = !rule.enabled;
    if (next && !(await confirm({ title: 'تجهيز القاعدة للتشغيل؟', description: `محرك التنفيذ قريبًا: لن تُنفَّذ "${ACTIONS[rule.action] || rule.action}" الآن. تُحفظ القاعدة جاهزة وتبدأ العمل عند إطلاق المحرك بعد مراجعتها.`, confirmLabel: 'حفظ كجاهزة', tone: 'primary' }))) return;
    setBusy(rule._id);
    try {
      await updateAutomationRule(rule._id, { enabled: next });
      onRules(rules.map((r) => (r._id === rule._id ? { ...r, enabled: next } : r)));
      toast(next ? 'حُفظت القاعدة جاهزة — التنفيذ قريبًا' : 'أُوقفت القاعدة');
    } catch (e) { toast(e.message || 'تعذر تحديث القاعدة', 'error'); }
    setBusy('');
  };
  return (
    <div className={s.stack}>
      <div className={s.soon} role="note">
        <Clock size={20} aria-hidden="true" />
        <div><strong>محرك تنفيذ الأتمتة قريبًا</strong><p>القواعد المحفوظة لا تُنفَّذ حاليًا ولا يُرسل أي إجراء تلقائي. يمكنك تجهيزها الآن، وستبدأ العمل بعد إطلاق المحرك ومراجعتها.</p></div>
      </div>
      <section className={s.card} aria-labelledby="rules">
        <h2 id="rules" className={s.cardTitle}>القواعد <small>محفوظة للتجهيز فقط — لا يوجد تنفيذ تلقائي بعد.</small></h2>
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
                  <span className={s.switchText}>{r.enabled ? 'جاهزة · التنفيذ قريبًا' : 'متوقفة'}</span>
                  <input type="checkbox" role="switch" checked={Boolean(r.enabled)} disabled={busy === r._id} onChange={() => toggle(r)} aria-label={`تفعيل ${r.name}`} />
                  <span className={s.track} aria-hidden="true" />
                </label>
              </li>
            ))}
          </ul>
        ) : <Empty icon={Workflow} title="لا توجد قواعد أتمتة" />}
      </section>
      <section className={s.card} aria-labelledby="runs">
        <h2 id="runs" className={s.cardTitle}>سجل التنفيذ <small>سيظهر هنا عند تشغيل المحرك.</small></h2>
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
        ) : <Empty icon={Clock} title="لا يوجد تنفيذ بعد">لم يُطلق محرك الأتمتة؛ لا توجد عمليات منفذة أو معلقة.</Empty>}
      </section>
    </div>
  );
}

const EMPTY = { listening: { active: 0, completed: 0, overdue: 0 }, forms: [], rules: [], runs: [], visits: [], visitsPage: null };
const TABS = ['overview', 'listening', 'forms', 'evaluation', 'supervision', 'development', 'automation'];

export default function EducationV2Page() {
  const role = getUserRole();
  const [data, setData] = useState(EMPTY);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  // ?tab= يفتح القسم مباشرة (روابط الإشعارات)
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'overview';
  const setTab = useCallback((v) => setParams(v === 'overview' ? {} : { tab: v }, { replace: true }), [setParams]);
  const [reload, setReload] = useState(0);
  const staff = ['admin', 'supervisor'].includes(role);
  const seesVisits = staff || role === 'teacher';

  useEffect(() => {
    let alive = true;
    // الملخص من بيانات الترقيم (لا تحميل للمجموعة كاملة)
    // الإجماليات من الخادم مباشرة (status=overdue يُحسب على كل السجلات، لا على صفحة واحدة)
    const total = (status) => listListening({ status, limit: 1 }).then((r) => r.pagination?.total ?? 0);
    const listening = Promise.all([total('active'), total('completed'), total('overdue')])
      .then(([active, completed, overdue]) => ({ active, completed, overdue }))
      .catch(() => EMPTY.listening);
    const jobs = {
      listening,
      forms: getForms(),
      ...(role === 'admin' ? { rules: getAutomationRules(), runs: getAutomationFollowUp() } : {}),
      ...(seesVisits ? { visits: getSupervision({ limit: 50 }) } : {}),
    };
    Promise.all(Object.entries(jobs).map(([k, p]) => p.then((v) => [k, v])))
      .then((rows) => {
        if (!alive) return;
        const got = Object.fromEntries(rows);
        setData({ ...EMPTY, ...got, forms: got.forms || [], rules: got.rules || [], runs: got.runs || [], visits: got.visits?.data || [], visitsPage: got.visits?.pagination || null });
        setState('ready');
      })
      .catch((e) => { if (alive) { setError(e.message || 'تعذر تحميل البيانات'); setState('error'); } });
    return () => { alive = false; };
  }, [role, seesVisits, reload]);

  const halaqas = useHalaqas().list;
  const ready = state === 'ready';
  const tabs = useMemo(() => [
    { value: 'overview', label: 'نظرة عامة', icon: LayoutGrid },
    { value: 'listening', label: 'الاستماع', icon: Headphones, count: ready ? ar(data.listening.active) : undefined },
    ...(role === 'admin' ? [{ value: 'forms', label: 'النماذج', icon: ClipboardList, count: ready ? ar(data.forms.length) : undefined }] : []),
    { value: 'evaluation', label: 'تقييم المعلم', icon: ClipboardCheck },
    ...(seesVisits ? [{ value: 'supervision', label: role === 'teacher' ? 'زياراتي' : 'الإشراف', icon: Eye, count: ready ? ar(data.visits.length) : undefined }] : []),
    { value: 'development', label: 'تطوير المعلمين', icon: TrendingUp },
    ...(role === 'admin' ? [{ value: 'automation', label: 'الأتمتة (قريبًا)', icon: Workflow }] : []),
  ], [data, role, seesVisits, ready]);
  const replaceVisit = useCallback((v) => setData((d) => ({ ...d, visits: d.visits.map((x) => (x._id === v._id ? v : x)) })), []);
  const [moreBusy, setMoreBusy] = useState(false);
  const moreVisits = useCallback(async () => {
    setMoreBusy(true);
    try {
      const r = await getSupervision({ limit: 50, page: (data.visitsPage?.page || 1) + 1 });
      setData((d) => { const seen = new Set(d.visits.map((x) => x._id)); return { ...d, visits: [...d.visits, ...r.data.filter((x) => !seen.has(x._id))], visitsPage: r.pagination }; });
    } catch { /* يبقى الزر متاحًا لإعادة المحاولة */ }
    setMoreBusy(false);
  }, [data.visitsPage]);
  const visitsMore = { hasMore: Boolean(data.visitsPage && data.visitsPage.page < data.visitsPage.pages), more: moreBusy, loadMore: moreVisits, items: data.visits, pagination: data.visitsPage };
  const retry = useCallback(() => { setState('loading'); setReload((n) => n + 1); }, []);

  return (
    <div className={s.page}>
      <header className={s.head}>
        <div>
          <h1>التوسع التعليمي</h1>
          <p>واجبات الاستماع، تقييم المعلم، المتابعة الإشرافية وتطوير المعلمين — في مساحة واحدة.</p>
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
        {ready && tab !== 'overview' && tab !== 'automation' && (
          <Suspense fallback={<Skeleton />}>
            {tab === 'listening' && <ListeningTab role={role} halaqas={halaqas} />}
            {tab === 'forms' && role === 'admin' && <FormsTab items={data.forms} onChange={(forms) => setData((d) => ({ ...d, forms }))} />}
            {tab === 'evaluation' && <EvaluationTab role={role} forms={data.forms} halaqas={halaqas} />}
            {tab === 'supervision' && seesVisits && <SupervisionTab role={role} items={data.visits} halaqas={halaqas} forms={data.forms} onAdd={(v) => setData((d) => ({ ...d, visits: [v, ...d.visits] }))} onVisit={replaceVisit} more={visitsMore} />}
            {tab === 'development' && <DevelopmentTab role={role} visits={data.visits} halaqas={halaqas} onVisit={replaceVisit} more={visitsMore} />}
          </Suspense>
        )}
        {state === 'ready' && tab === 'automation' && role === 'admin' && <Automation rules={data.rules} runs={data.runs} onRules={(rules) => setData((d) => ({ ...d, rules }))} />}
      </div>
    </div>
  );
}
