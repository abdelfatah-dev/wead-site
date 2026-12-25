import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, Info, RefreshCw } from 'lucide-react';
import { getAnalytics } from '../../../services/platformApi.js';
import { getUserRole } from '../../../services/api.js';
import Select from '../../../components/ui/Select.jsx';
import { Btn, Segmented } from '../../../components/ui/Controls.jsx';
import { Skeleton } from '../education/shared.jsx';
import { ar, useHalaqas } from '../education/eduUtils.js';
import { addDays, formatDay, todayDay } from '../../../utils/education.js';
import s from '../education/EducationV2Page.module.css';
import a from './analytics.module.css';
import { buildXlsx } from '../../../utils/export/xlsxWriter.js';
import { downloadBlob } from '../../../utils/export/studentReport.js';

const PRESETS = [{ value: '30', label: 'آخر ٣٠ يومًا' }, { value: 'month', label: 'هذا الشهر' }, { value: 'last', label: 'الشهر الماضي' }, { value: '90', label: 'آخر ٩٠ يومًا' }];
function range(preset) {
  const t = todayDay();
  if (preset === 'month') return { from: `${t.slice(0, 8)}01`, to: t };
  if (preset === 'last') { const end = addDays(`${t.slice(0, 8)}01`, -1); return { from: `${end.slice(0, 8)}01`, to: end }; }
  return { from: addDays(t, -(Number(preset) - 1)), to: t };
}
const none = (v) => v === null || v === undefined;
const pct = (v) => (none(v) ? 'لا توجد بيانات' : `${ar(v)}٪`);

// مقارنة الحلقات: ترتيب بأي عمود + التزام تسجيل الجلسات + تصدير Excel
const COMPARE_COLS = [
  ['name', 'الحلقة'], ['teacher', 'المعلم'], ['students', 'الطلاب'], ['recordingRate', 'تسجيل الجلسات'],
  ['attendanceRate', 'الحضور'], ['memorizedAyahs', 'آيات الحفظ'], ['averageScore', 'متوسط الدرجة'],
];
function HalaqaCompare({ rows, period }) {
  const [sort, setSort] = useState({ key: 'recordingRate', dir: -1 });
  const sorted = useMemo(() => [...rows].sort((x, y) => {
    const a1 = x[sort.key]; const b1 = y[sort.key];
    if (none(a1) && none(b1)) return 0;
    if (none(a1)) return 1;
    if (none(b1)) return -1;
    return (typeof a1 === 'string' ? a1.localeCompare(b1, 'ar') : a1 - b1) * sort.dir;
  }), [rows, sort]);
  const by = (key) => setSort((cur) => ({ key, dir: cur.key === key ? -cur.dir : (key === 'name' || key === 'teacher' ? 1 : -1) }));
  const exportXlsx = () => downloadBlob(buildXlsx([{
    name: 'مقارنة الحلقات',
    columns: [{ header: 'الحلقة', width: 24 }, { header: 'المعلم', width: 22 }, { header: 'الطلاب', width: 10 }, { header: 'جلسات مسجلة', width: 13 }, { header: 'أيام مجدولة', width: 13 }, { header: 'نسبة التسجيل ٪', width: 15 }, { header: 'الحضور ٪', width: 11 }, { header: 'آيات الحفظ', width: 12 }, { header: 'متوسط الدرجة', width: 13 }],
    rows: sorted.map((h) => [h.name, h.teacher || '', h.students, h.sessions ?? '', h.scheduled ?? '', h.recordingRate ?? '', h.attendanceRate ?? '', h.memorizedAyahs, h.averageScore ?? '']),
  }]), `مقارنة-الحلقات-${period?.from || ''}-${period?.to || ''}.xlsx`);
  const rate = (h) => (none(h.recordingRate) ? '—' : <span className={h.recordingRate < 50 ? a.bad : h.recordingRate < 80 ? a.warn : a.good}>{ar(h.sessions)} من {ar(h.scheduled)} ({ar(h.recordingRate)}٪)</span>);
  return (
    <section className={s.card} aria-labelledby="by-halaqa">
      <div className={a.compareHead}>
        <h2 id="by-halaqa" className={s.cardTitle}>مقارنة الحلقات</h2>
        <Btn onClick={exportXlsx}>تصدير Excel</Btn>
      </div>
      <div className={a.tableWrap}>
        <table>
          <thead><tr>{COMPARE_COLS.map(([key, label]) => (
            <th key={key} aria-sort={sort.key === key ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
              <button type="button" className={a.sortBtn} onClick={() => by(key)}>{label}{sort.key === key ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}</button>
            </th>
          ))}</tr></thead>
          <tbody>{sorted.map((h) => (
            <tr key={h.id}><td><strong>{h.name}</strong></td><td>{h.teacher || '—'}</td><td>{ar(h.students)}</td><td>{rate(h)}</td><td>{pct(h.attendanceRate)}</td><td>{ar(h.memorizedAyahs)}</td><td>{none(h.averageScore) ? '—' : ar(h.averageScore)}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p className={a.note}>«تسجيل الجلسات»: الأيام اللي اتسجلت فيها جلسة مقابل أيام الحلقة في الفترة، من يوم إنشاء الحلقة لحد النهارده.</p>
    </section>
  );
}
const money = (v) => (none(v) ? '—' : Number(v).toLocaleString('ar-EG', { maximumFractionDigits: 0 }));

function change(now, before, unit = '') {
  if (none(now) || none(before)) return null;
  const d = Math.round((now - before) * 10) / 10;
  if (!d) return { text: 'كما في الفترة السابقة', tone: 'flat' };
  return { text: `${d > 0 ? '▲' : '▼'} ${ar(Math.abs(d))}${unit} عن الفترة السابقة`, tone: d > 0 ? 'up' : 'down' };
}

function Kpi({ label, value, sub, delta, definition }) {
  return (
    <div className={a.kpi}>
      <span className={a.kpiLabel}>{label}{definition && <span className={a.def} title={definition} aria-label={definition} tabIndex={0}><Info size={13} aria-hidden="true" /></span>}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
      {delta && <small className={a[delta.tone]}>{delta.text}</small>}
    </div>
  );
}

// سلسلة أسبوعية بسيطة: سلسلة واحدة (عدد الجلسات المكتملة) بأعمدة رفيعة + جدول بديل
function WeeklyBars({ series }) {
  const max = Math.max(1, ...series.map((w) => w.sessions));
  return (
    <section className={s.card} aria-labelledby="weekly">
      <h2 id="weekly" className={s.cardTitle}>الجلسات المكتملة أسبوعيًا <small>مع نسبة الحضور لكل أسبوع</small></h2>
      <div className={a.bars} role="img" aria-label="رسم الجلسات المكتملة لكل أسبوع؛ التفاصيل في الجدول أدناه">
        {series.map((w) => (
          <div key={w.from} className={a.barCol} title={`${formatDay(w.from, { weekday: false })} – ${formatDay(w.to, { weekday: false })}\nجلسات: ${ar(w.sessions)}\nالحضور: ${pct(w.attendanceRate)}\nحفظ: ${ar(w.memorizedAyahs)} آية`}>
            <span className={a.barValue}>{ar(w.sessions)}</span>
            <span className={a.barTrack}><span className={a.bar} style={{ height: `${(w.sessions / max) * 100}%` }} /></span>
            <span className={a.barLabel}>{formatDay(w.from, { weekday: false })}</span>
          </div>
        ))}
      </div>
      <details className={a.details}>
        <summary>عرض كجدول</summary>
        <div className={a.tableWrap}>
          <table>
            <thead><tr><th>الأسبوع</th><th>الجلسات</th><th>الحضور</th><th>آيات الحفظ</th></tr></thead>
            <tbody>{series.map((w) => <tr key={w.from}><td>{formatDay(w.from, { weekday: false })} – {formatDay(w.to, { weekday: false })}</td><td>{ar(w.sessions)}</td><td>{pct(w.attendanceRate)}</td><td>{ar(w.memorizedAyahs)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

// التحليلات: تجميع على الخادم حسب الدور — الإدارة/صلاحية التحليلات للمركز، المعلم والمشرف لحلقاتهم. لا درجة مركبة للمعلم.
export default function AnalyticsPage() {
  const role = getUserRole();
  const halaqas = useHalaqas().list;
  const [preset, setPreset] = useState('30');
  const [halaqa, setHalaqa] = useState('');
  const [state, setState] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  const params = useMemo(() => ({ ...range(preset), ...(halaqa ? { halaqa } : {}) }), [preset, halaqa]);
  useEffect(() => {
    let alive = true;
    getAnalytics(params).then((data) => alive && setState({ data })).catch((e) => alive && setState({ error: e.message || 'تعذر التحميل' }));
    return () => { alive = false; };
  }, [params, attempt]);
  const retry = () => { setState({ loading: true }); setAttempt((n) => n + 1); };
  const d = state.data;
  const c = d?.current; const p = d?.previous; const def = d?.definitions || {};

  return (
    <div className={s.page}>
      <header className={s.head}>
        <div>
          <h1>التحليلات</h1>
          <p>{d?.scope === 'center' ? 'مؤشرات المركز كاملًا' : role === 'teacher' ? 'مؤشرات حلقاتك' : 'مؤشرات الحلقات التي تشرف عليها'} — من البيانات المسجلة فعلًا فقط.</p>
        </div>
      </header>
      <div className={a.filters}>
        <Segmented label="الفترة" value={preset} onChange={setPreset} options={PRESETS} />
        {halaqas.length > 1 && (
          <Select value={halaqa} onChange={(e) => setHalaqa(e.target.value)} aria-label="الحلقة">
            <option value="">كل الحلقات المتاحة</option>
            {halaqas.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
          </Select>
        )}
      </div>
      {state.loading || (!d && !state.error) ? <Skeleton rows={4} /> : state.error ? (
        <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>تعذر تحميل التحليلات</strong><p>{state.error}</p><Btn icon={RefreshCw} onClick={retry}>إعادة المحاولة</Btn></div>
      ) : (
        <>
          <p className={a.period}>{formatDay(d.period.from, { weekday: false })} – {formatDay(d.period.to, { weekday: false, year: true })} · المقارنة مع {formatDay(d.previousPeriod.from, { weekday: false })} – {formatDay(d.previousPeriod.to, { weekday: false })}</p>
          <section className={a.kpis} aria-label="المؤشرات التعليمية">
            <Kpi label="الطلاب النشطون" value={ar(d.counts.activeStudents)} sub={`${ar(d.counts.halaqas)} حلقة${d.scope === 'center' ? ` · ${ar(d.counts.activeTeachers)} معلم` : ''}`} definition={def.activeStudents} />
            <Kpi label="نسبة الحضور" value={pct(c.attendance.rate)} sub={`حاضر ${ar(c.attendance.present)} · متأخر ${ar(c.attendance.late)} · غائب ${ar(c.attendance.absent)} · بعذر ${ar(c.attendance.excused)}`} delta={change(c.attendance.rate, p.attendance.rate, '٪')} definition={def.attendanceRate} />
            <Kpi label="إكمال الجلسات" value={pct(c.sessions.completionRate)} sub={`${ar(c.sessions.completed)} من ${ar(c.sessions.total)} جلسة`} delta={change(c.sessions.completed, p.sessions.completed, ' جلسة')} definition={def.sessionCompletion} />
            <Kpi label="آيات الحفظ الجديد" value={ar(c.memorizedAyahs)} delta={change(c.memorizedAyahs, p.memorizedAyahs)} definition={def.memorizedAyahs} />
            <Kpi label="آيات المراجعة" value={ar(c.revisedAyahs)} delta={change(c.revisedAyahs, p.revisedAyahs)} definition={def.revisedAyahs} />
            <Kpi label="متوسط درجة التقرير" value={none(c.averageScore) ? 'لا توجد بيانات' : `${ar(c.averageScore)} من ١٠٠`} delta={change(c.averageScore, p.averageScore)} definition={def.averageScore} />
            <Kpi label="إكمال واجبات الاستماع" value={pct(c.listening.completionRate)} sub={`${ar(c.listening.completed)} مكتمل من ${ar(c.listening.assigned)} مسند`} definition={def.listeningCompletion} />
            <Kpi label="طلبات التصحيح" value={ar(c.corrections.requested)} sub={`مفتوحة · ${ar(c.corrections.resolved)} صُحّحت`} definition={def.corrections} />
            <Kpi label="المبادرات" value={ar(c.initiatives.approvedEntries)} sub={`مشاركة معتمدة من ${ar(c.initiatives.participants)} طالب`} definition={def.initiatives} />
            <Kpi label="التكريمات المنشورة" value={ar(c.awards)} delta={change(c.awards, p.awards)} definition={def.awards} />
          </section>

          {c.series?.length > 0 && <WeeklyBars series={c.series} />}

          {d.byHalaqa.length > 0 && <HalaqaCompare rows={d.byHalaqa} period={d.period} />}

          <div className={a.split}>
            <section className={s.card} aria-labelledby="supervision">
              <h2 id="supervision" className={s.cardTitle}>الإشراف <small>{def.supervision}</small></h2>
              <div className={a.mini}>
                <span>زيارات في الفترة <strong>{ar(d.supervision.visits)}</strong></span>
                <span>إجراءات تحسين مفتوحة <strong>{ar(d.supervision.openActions)}</strong></span>
                <span>منجزة <strong>{ar(d.supervision.doneActions)}</strong></span>
                <span>تقييمات ذاتية <strong>{ar(d.supervision.evaluations)}</strong></span>
              </div>
            </section>
            {d.training && (
              <section className={s.card} aria-labelledby="training">
                <h2 id="training" className={s.cardTitle}>التدريب <small>{def.training}</small></h2>
                <div className={a.mini}>
                  <span>ملتحقون <strong>{ar(d.training.enrolled)}</strong></span>
                  <span>أتموا <strong>{ar(d.training.completed)}</strong></span>
                  <span>انسحبوا <strong>{ar(d.training.withdrawn)}</strong></span>
                </div>
              </section>
            )}
          </div>

          {d.byTeacher.length > 0 && (
            <section className={s.card} aria-labelledby="by-teacher">
              <h2 id="by-teacher" className={s.cardTitle}>المتابعة الإشرافية للمعلمين <small>أرقام متابعة منفصلة — لا تُدمج في درجة واحدة للمعلم.</small></h2>
              <div className={a.tableWrap}>
                <table>
                  <thead><tr><th>المعلم</th><th>الحلقات</th><th>زيارات الفترة</th><th>تقييمات ذاتية</th><th>إجراءات مفتوحة</th><th>منجزة</th></tr></thead>
                  <tbody>{d.byTeacher.map((t) => <tr key={t.id}><td><strong>{t.name || '—'}</strong></td><td>{ar(t.halaqas)}</td><td>{ar(t.visits)}</td><td>{ar(t.evaluations)}</td><td>{ar(t.openActions)}</td><td>{ar(t.doneActions)}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
          )}

          {d.finance && (
            <section className={s.card} aria-labelledby="finance">
              <h2 id="finance" className={s.cardTitle}>الماليات <small>{def.finance}</small></h2>
              <div className={a.kpis}>
                <Kpi label="المستحق" value={money(d.finance.current.accrued)} delta={change(d.finance.current.accrued, d.finance.previous.accrued)} />
                <Kpi label="المحصَّل" value={money(d.finance.current.collected)} delta={change(d.finance.current.collected, d.finance.previous.collected)} />
                <Kpi label="نسبة التحصيل" value={pct(d.finance.current.collectionRate)} delta={change(d.finance.current.collectionRate, d.finance.previous.collectionRate, '٪')} />
                <Kpi label="المتأخرات" value={money(d.finance.current.overdue)} sub={`المتبقي ${money(d.finance.current.outstanding)}`} />
                <Kpi label="المصروفات ومستحقات الطاقم" value={money(Number(d.finance.current.expenses || 0) + Number(d.finance.current.staff || 0))} />
                <Kpi label="صافي النقد" value={money(d.finance.current.netCash)} />
              </div>
            </section>
          )}
          <p className={s.note}><BarChart3 size={16} aria-hidden="true" />الأرقام محسوبة على الخادم من السجلات الفعلية. «لا توجد بيانات» تعني عدم وجود تسجيل، وليست صفرًا. التحديث كل دقيقة تقريبًا.</p>
        </>
      )}
    </div>
  );
}
