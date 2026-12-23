import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, CheckCircle2, ClipboardCheck, ClipboardList, Eye, FileText, Headphones, Info, LayoutGrid,
  RefreshCw, TrendingUp, Workflow,
} from 'lucide-react';
import {
  getAutomationFollowUp, getAutomationRules, getForms, getSupervision, listListening,
} from '../../../services/educationV2Api.js';
import { getUserRole, hasPermission } from '../../../services/api.js';
import { Btn, Segmented } from '../../../components/ui/Controls.jsx';
import { Empty, Skeleton } from './shared.jsx';
import { ar, idOf, useHalaqas } from './eduUtils.js';
import s from './EducationV2Page.module.css';

const FormsTab = lazy(() => import('./FormBuilder.jsx'));
const EvaluationTab = lazy(() => import('./EvaluationTab.jsx'));
const SupervisionTab = lazy(() => import('./SupervisionTab.jsx'));
const DevelopmentTab = lazy(() => import('./DevelopmentTab.jsx'));
const ListeningTab = lazy(() => import('./ListeningTab.jsx'));
const AutomationTab = lazy(() => import('./AutomationTab.jsx'));

// ===== نظرة عامة =====
function Overview({ role, data, go, canAutomate }) {
  const tiles = [
    { tab: 'listening', icon: Headphones, label: 'واجبات الاستماع الجارية', value: data.listening.active, note: `${ar(data.listening.completed)} مكتمل` },
    role === 'admin'
      ? { tab: 'forms', icon: ClipboardList, label: 'نماذج التقييم', value: data.forms.length, note: `${ar(data.forms.filter((x) => x.status === 'published').length)} منشور` }
      : { tab: 'evaluation', icon: ClipboardCheck, label: 'تقييماتي', value: data.forms.filter((x) => x.status === 'published' && ['pre_session', 'post_session'].includes(x.purpose)).length, note: 'نموذج متاح للتعبئة' },
    ...(['admin', 'supervisor', 'teacher'].includes(role) ? [{ tab: 'supervision', icon: Eye, label: role === 'teacher' ? 'زياراتي الإشرافية' : 'المتابعة الإشرافية', value: data.visits.length, note: role === 'teacher' ? 'زيارة' : `${ar(new Set(data.visits.map((v) => idOf(v.teacher))).size)} معلم` }, { tab: 'development', icon: TrendingUp, label: 'خطط التحسين', value: data.visits.reduce((n, v) => n + (v.improvement || []).filter((i) => i.status !== 'done').length, 0), note: 'إجراء مفتوح' }] : []),
    ...(canAutomate ? [{ tab: 'automation', icon: Workflow, label: 'قواعد الأتمتة', value: data.rules.filter((r) => r.active).length, note: `مفعّلة من ${ar(data.rules.length)}` }] : []),
  ];
  const attention = [
    canAutomate && data.runs.filter((r) => r.status === 'failed').length && { icon: AlertTriangle, tone: 'danger', text: `${ar(data.runs.filter((r) => r.status === 'failed').length)} عملية أتمتة فشلت وتحتاج مراجعة`, tab: 'automation' },
    canAutomate && data.rules.filter((r) => r.needsActivation).length && { icon: Workflow, tone: 'warning', text: `${ar(data.rules.filter((r) => r.needsActivation).length)} قاعدة سابقة تحتاج مراجعة وتفعيل`, tab: 'automation' },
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

const EMPTY = { listening: { active: 0, completed: 0, overdue: 0 }, forms: [], rules: [], runs: [], visits: [], visitsPage: null };
const TABS = ['overview', 'listening', 'forms', 'evaluation', 'supervision', 'development', 'automation'];

export default function EducationV2Page() {
  const role = getUserRole();
  // الأتمتة: الإدارة أو من مُنح صلاحية automation (تُفرض في الخادم أيضًا)
  const canAutomate = role === 'admin' || hasPermission('automation');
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
      ...(canAutomate ? { rules: getAutomationRules(), runs: getAutomationFollowUp() } : {}),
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
  }, [role, seesVisits, reload, canAutomate]);

  const halaqas = useHalaqas().list;
  const ready = state === 'ready';
  const tabs = useMemo(() => [
    { value: 'overview', label: 'نظرة عامة', icon: LayoutGrid },
    { value: 'listening', label: 'الاستماع', icon: Headphones, count: ready ? ar(data.listening.active) : undefined },
    ...(role === 'admin' ? [{ value: 'forms', label: 'النماذج', icon: ClipboardList, count: ready ? ar(data.forms.length) : undefined }] : []),
    { value: 'evaluation', label: 'تقييم المعلم', icon: ClipboardCheck },
    ...(seesVisits ? [{ value: 'supervision', label: role === 'teacher' ? 'زياراتي' : 'الإشراف', icon: Eye, count: ready ? ar(data.visits.length) : undefined }] : []),
    { value: 'development', label: 'تطوير المعلمين', icon: TrendingUp },
    ...(canAutomate ? [{ value: 'automation', label: 'الأتمتة', icon: Workflow }] : []),
  ], [data, role, seesVisits, ready, canAutomate]);
  const onRules = useCallback((rules) => setData((d) => ({ ...d, rules })), []);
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
        {state === 'ready' && tab === 'overview' && <Overview role={role} data={data} go={setTab} canAutomate={canAutomate} />}
        {ready && tab !== 'overview' && (
          <Suspense fallback={<Skeleton />}>
            {tab === 'listening' && <ListeningTab role={role} halaqas={halaqas} />}
            {tab === 'forms' && role === 'admin' && <FormsTab items={data.forms} onChange={(forms) => setData((d) => ({ ...d, forms }))} />}
            {tab === 'evaluation' && <EvaluationTab role={role} forms={data.forms} halaqas={halaqas} />}
            {tab === 'supervision' && seesVisits && <SupervisionTab role={role} items={data.visits} halaqas={halaqas} forms={data.forms} onAdd={(v) => setData((d) => ({ ...d, visits: [v, ...d.visits] }))} onVisit={replaceVisit} more={visitsMore} />}
            {tab === 'development' && <DevelopmentTab role={role} visits={data.visits} halaqas={halaqas} onVisit={replaceVisit} more={visitsMore} />}
            {tab === 'automation' && canAutomate && <AutomationTab halaqas={halaqas} onRules={onRules} />}
          </Suspense>
        )}
      </div>
    </div>
  );
}
