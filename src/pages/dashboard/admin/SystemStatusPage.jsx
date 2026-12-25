import { useEffect, useState } from 'react';
import {
  Activity, CheckCircle2, CircleHelp, Cpu, Database, GitCommitHorizontal, MonitorSmartphone,
  RefreshCw, Server, TriangleAlert, XCircle,
} from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import { API_URL, getSystemStatus, pingApi } from '../../../services/api.js';
import { formatDate, formatNumber } from '../../../utils/format.js';
import styles from './SystemStatusPage.module.css';
import { AutoRemindersPanel, JobsPanel, RemindersPanel } from './OpsPanels.jsx';

const REFRESH_MS = 30000;
const HISTORY_SIZE = 30;
const BUILD = typeof __BUILD_INFO__ === 'undefined' ? null : __BUILD_INFO__;

const DB_STATE_LABELS = {
  connected: 'متصلة',
  connecting: 'جاري الاتصال',
  disconnecting: 'جاري قطع الاتصال',
  disconnected: 'غير متصلة',
  error: 'خطأ',
};

const COUNT_LABELS = [
  ['students', 'الطلاب'],
  ['parents', 'أولياء الأمور'],
  ['teachers', 'المعلمون'],
  ['halaqas', 'الحلقات'],
  ['reports', 'التقارير'],
  ['subscriptions', 'الاشتراكات'],
  ['payments', 'المدفوعات'],
  ['users', 'كل الحسابات'],
];

function formatDuration(totalSeconds) {
  if (totalSeconds == null) return '—';
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const parts = [];
  if (days) parts.push(`${days} يوم`);
  if (hours) parts.push(`${hours} ساعة`);
  if (minutes || !parts.length) parts.push(`${minutes} دقيقة`);
  return parts.slice(0, 2).join(' و');
}

const formatDateTime = (value) => (value
  ? formatDate(value, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  : '—');

const latencyTone = (ms) => {
  if (ms == null) return 'bad';
  if (ms < 300) return 'good';
  if (ms < 1000) return 'warn';
  return 'bad';
};

function Sparkline({ values }) {
  const points = values.filter((value) => value != null);
  if (points.length < 2) return <div className={styles.sparkEmpty}>يتجمع مع كل فحص</div>;
  const width = 220;
  const height = 44;
  const max = Math.max(...points, 1);
  const step = width / (values.length - 1);
  const coords = values
    .map((value, index) => (value == null ? null : `${(index * step).toFixed(1)},${(height - 4 - (value / max) * (height - 8)).toFixed(1)}`))
    .filter(Boolean)
    .join(' ');
  return (
    <svg className={styles.spark} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="زمن الاستجابة في آخر الفحوصات">
      <polyline points={coords} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Meter({ label, used, total, unit = 'MB' }) {
  const percent = total ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const tone = percent > 90 ? styles.bad : percent > 75 ? styles.warn : styles.good;
  return (
    <div className={styles.meter}>
      <div className={styles.meterHead}>
        <span>{label}</span>
        <span dir="ltr">{formatNumber(used)} / {formatNumber(total)} {unit}</span>
      </div>
      <div className={styles.meterTrack} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <span className={tone} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function Rows({ rows }) {
  return (
    <dl className={styles.rows}>
      {rows.map(([label, value, extra]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd {...extra}>{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

function CommitTag({ commit }) {
  if (!commit) return <span className={styles.muted}>غير متاح</span>;
  return (
    <span className={styles.commit} title={commit.message}>
      <GitCommitHorizontal size={14} aria-hidden="true" />
      <code dir="ltr">{commit.shortHash}</code>
      <small dir="auto">{commit.message}</small>
    </span>
  );
}

const CardTitle = ({ icon: Icon, children }) => (
  <span className={styles.cardTitle}><Icon size={17} aria-hidden="true" />{children}</span>
);

function Status({ ok, okText = 'تعمل', badText = 'متوقفة' }) {
  return (
    <span className={`${styles.status} ${ok ? styles.statusOk : styles.statusBad}`}>
      {ok ? <CheckCircle2 size={14} aria-hidden="true" /> : <XCircle size={14} aria-hidden="true" />}
      {ok ? okText : badText}
    </span>
  );
}

export default function SystemStatusPage() {
  const [tick, setTick] = useState(0);
  const [auto, setAuto] = useState(true);
  const [result, setResult] = useState({ tick: -1, data: null, error: '', ping: null, checkedAt: null });
  const [history, setHistory] = useState([]);
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    let active = true;
    Promise.all([
      getSystemStatus().then((data) => ({ data })).catch((error) => ({ error: error.message })),
      pingApi(),
    ]).then(([status, ping]) => {
      if (!active) return;
      // لو الفحص فشل بنسيب آخر بيانات ظاهرة مع رسالة الخطأ
      setResult((previous) => ({
        tick,
        data: status.data ?? previous.data,
        error: status.error ?? '',
        ping,
        checkedAt: new Date(),
      }));
      setHistory((previous) => [...previous, ping.ms].slice(-HISTORY_SIZE));
    });
    return () => { active = false; };
  }, [tick]);

  useEffect(() => {
    if (!auto) return undefined;
    const timer = setInterval(() => setTick((value) => value + 1), REFRESH_MS);
    return () => clearInterval(timer);
  }, [auto]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const refreshing = result.tick !== tick;
  const { data, error, ping } = result;
  const reachable = Boolean(ping?.ok);
  const healthy = reachable && !error && data?.status === 'ok';

  let banner = { tone: styles.bannerChecking, icon: RefreshCw, title: 'جاري فحص الأنظمة...', text: 'بنتأكد من الخادم وقاعدة البيانات.' };
  if (result.checkedAt) {
    if (!reachable) {
      banner = { tone: styles.bannerDown, icon: XCircle, title: 'تعذر الوصول إلى الخادم', text: online ? 'الـAPI لا يستجيب حاليًا. لو حصل نشر جديد حالًا، انتظر دقيقة ثم أعد الفحص.' : 'جهازك غير متصل بالإنترنت.' };
    } else if (healthy) {
      banner = { tone: styles.bannerOk, icon: CheckCircle2, title: 'كل الأنظمة تعمل بشكل طبيعي', text: `الخادم يستجيب خلال ${ping.ms} مللي ثانية.` };
    } else {
      banner = { tone: styles.bannerWarn, icon: TriangleAlert, title: 'بعض الخدمات تحتاج انتباه', text: error || 'راجع الفحوصات بالأسفل.' };
    }
  }
  const BannerIcon = banner.icon;

  // لو الخادم مش بيرد، نتايج الفحص القديمة مش مضمونة فبتظهر "غير معروفة"
  const serverChecks = (data?.checks ?? [{ key: 'api', label: 'خادم الـAPI', ok: reachable }])
    .map((check) => {
      if (check.key === 'api') return { ...check, ok: reachable };
      return reachable ? check : { ...check, ok: null };
    });
  const checks = [...serverChecks, { key: 'browser', label: 'اتصال الإنترنت', ok: online }];

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div className={styles.titleGroup}>
          <span className={styles.titleIcon}><Activity size={22} aria-hidden="true" /></span>
          <div>
            <p className={styles.eyebrow}>الإدارة</p>
            <h2>حالة النظام</h2>
            <p>متابعة الخادم وقاعدة البيانات والواجهة في مكان واحد.</p>
          </div>
        </div>
        <div className={styles.controls}>
          <label className={styles.switch}>
            <input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} />
            <span aria-hidden="true" />
            تحديث تلقائي كل 30 ثانية
          </label>
          <button type="button" className={styles.refresh} onClick={() => setTick((value) => value + 1)} disabled={refreshing}>
            <RefreshCw size={16} className={refreshing ? styles.spin : ''} aria-hidden="true" />
            {refreshing ? 'جاري الفحص' : 'افحص الآن'}
          </button>
        </div>
      </header>

      <section className={`${styles.banner} ${banner.tone}`} aria-live="polite">
        <span className={styles.bannerIcon}>
          <BannerIcon size={26} className={!result.checkedAt ? styles.spin : ''} aria-hidden="true" />
          {healthy && <span className={styles.pulse} aria-hidden="true" />}
        </span>
        <div>
          <strong>{banner.title}</strong>
          <p>{banner.text}</p>
        </div>
        <small className={styles.checkedAt}>
          {result.checkedAt ? `آخر فحص ${formatDate(result.checkedAt, { hour: 'numeric', minute: '2-digit', second: '2-digit' })}` : ''}
        </small>
      </section>

      <ul className={styles.checks} aria-label="الفحوصات">
        {checks.map((check) => (
          <li key={check.key} className={check.ok === null ? styles.checkUnknown : check.ok ? styles.checkOk : styles.checkBad}>
            {check.ok === null ? <CircleHelp size={16} aria-hidden="true" /> : check.ok ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}
            {check.label}
            {check.ok === null && <span className={styles.srOnly}> (غير معروفة)</span>}
          </li>
        ))}
      </ul>

      <div className={styles.grid}>
        <Card title={<CardTitle icon={Server}>الباك إند (API)</CardTitle>} action={<Status ok={reachable} />}>
          <div className={`${styles.latency} ${styles[latencyTone(ping?.ms)]}`}>
            <div>
              <small>زمن الاستجابة من متصفحك</small>
              <strong>{ping?.ms != null ? `${ping.ms} ms` : '—'}</strong>
            </div>
            <Sparkline values={history} />
          </div>
          <Rows rows={[
            ['مدة التشغيل', formatDuration(data?.server.uptimeSeconds)],
            ['آخر إعادة تشغيل', formatDateTime(data?.server.startedAt)],
            ['الإصدار', data ? `v${data.server.version}` : null, { dir: 'ltr' }],
            ['النسخة المنشورة', <CommitTag key="c" commit={data?.server.commit} />],
            ['Node.js', data?.server.node, { dir: 'ltr' }],
            ['مدير العمليات', data?.server.pm2 ? `pm2 · ${data.server.pm2.name ?? ''} #${data.server.pm2.id}` : (data ? 'بدون pm2' : null)],
            ['البيئة', data?.server.environment],
            ['زمن معالجة الفحص', data ? `${data.processingMs} ms` : null, { dir: 'ltr' }],
          ]} />
        </Card>

        <Card title={<CardTitle icon={MonitorSmartphone}>الفرونت إند</CardTitle>} action={<Status ok={online} okText="متصل" badText="غير متصل" />}>
          <Rows rows={[
            ['الإصدار', BUILD ? `v${BUILD.version}` : null, { dir: 'ltr' }],
            ['النسخة المنشورة', <CommitTag key="c" commit={BUILD?.commit} />],
            ['وقت البناء', formatDateTime(BUILD?.builtAt)],
            ['وضع التشغيل', import.meta.env.PROD ? 'إنتاج (production)' : 'تطوير (development)'],
            ['عنوان الـAPI', API_URL, { dir: 'ltr', className: styles.code }],
            ['المنطقة الزمنية', Intl.DateTimeFormat().resolvedOptions().timeZone, { dir: 'ltr' }],
          ]} />
        </Card>

        <Card title={<CardTitle icon={Database}>قاعدة البيانات</CardTitle>} action={<Status ok={Boolean(data?.database.ok)} okText={DB_STATE_LABELS.connected} badText={DB_STATE_LABELS[data?.database.state] ?? 'غير معروف'} />}>
          <Rows rows={[
            ['الحالة', data ? DB_STATE_LABELS[data.database.state] ?? data.database.state : null],
            ['زمن الاستجابة (ping)', data?.database.pingMs != null ? `${data.database.pingMs} ms` : null, { dir: 'ltr' }],
            ['اسم القاعدة', data?.database.name, { dir: 'ltr' }],
          ]} />
          {data?.database.error && <p className={styles.errorText}>{data.database.error}</p>}
          {data?.database.counts && (
            <div className={styles.counts}>
              {COUNT_LABELS.map(([key, label]) => (
                <div key={key}>
                  <strong>{formatNumber(data.database.counts[key])}</strong>
                  <small>{label}</small>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title={<CardTitle icon={Cpu}>موارد السيرفر</CardTitle>}>
          {data ? (
            <>
              <Meter label="ذاكرة السيرفر المستخدمة" used={Math.round(data.system.totalMemMb - data.system.freeMemMb)} total={Math.round(data.system.totalMemMb)} />
              <Meter label="ذاكرة التطبيق (heap)" used={Math.round(data.memory.heapUsedMb)} total={Math.round(data.memory.heapLimitMb || data.memory.heapTotalMb)} />
              <Meter label={`الحمل (آخر دقيقة) على ${data.system.cpus} أنوية`} used={data.system.loadAverage[0]} total={data.system.cpus} unit="" />
              <Rows rows={[
                ['ذاكرة العملية (RSS)', `${formatNumber(data.memory.rssMb)} MB`, { dir: 'ltr' }],
                ['متوسط الحمل 1/5/15 دقيقة', data.system.loadAverage.join(' · '), { dir: 'ltr' }],
                ['نظام التشغيل', data.system.platform, { dir: 'ltr' }],
                ['تشغيل السيرفر منذ', formatDuration(data.system.uptimeSeconds)],
              ]} />
            </>
          ) : (
            <p className={styles.muted}>{error || 'جاري التحميل...'}</p>
          )}
        </Card>
      </div>
      <div className={styles.opsGrid}>
        <RemindersPanel />
        <AutoRemindersPanel />
        <JobsPanel />
      </div>
    </div>
  );
}
