import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarPlus, Download, FileSpreadsheet, Printer } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import Select from '../../../components/ui/Select.jsx';
import PrintReport from '../../../components/report/PrintReport.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { listHalaqas, listPrograms } from '../../../services/api.js';
import { generateCharges, getFinanceOverview, getFinanceReport } from '../../../services/financeApi.js';
import { downloadBlob, toPdf } from '../../../utils/export/studentReport.js';
import { buildXlsx } from '../../../utils/export/xlsxWriter.js';
import { formatDate } from '../../../utils/format.js';
import admin from '../AdminDirectoryPage.module.css';
import { PeriodFilter, Stat, Status } from './shared.jsx';
import { isoDay, money, monthKey, monthLabel, monthStart } from './financeUtils.js';
import s from './finance.module.css';

function Totals({ totals }) {
  return (
    <div className={s.stats}>
      <Stat label="المستحق (المفوتر)" value={money(totals.accrued)} hint="مستحقات حل موعدها في الفترة" />
      <Stat label="المحصَّل فعليًا" value={money(totals.collected)} hint={totals.collectionRate !== null ? `نسبة التحصيل ${totals.collectionRate}%` : undefined} tone="success" />
      <Stat label="المتأخرات" value={money(totals.overdue)} tone={totals.overdue > 0 ? 'danger' : undefined} hint={`إجمالي غير المسدد ${money(totals.outstanding)}`} />
      <Stat label="الخصومات والإعفاءات" value={money(totals.discounts)} />
      <Stat label="المصروفات" value={money(totals.expenses)} />
      <Stat label="مستحقات الطاقم المصروفة" value={money(totals.staff)} />
      {totals.netCash !== null && <Stat label="صافي التدفق النقدي" value={money(totals.netCash)} tone={totals.netCash < 0 ? 'danger' : 'success'} />}
      <Stat label="أرصدة مقدمة" value={money(totals.credit)} />
    </div>
  );
}

function GenerateCharges({ onDone }) {
  const { toast } = useDialogs();
  const [periodKey, setPeriodKey] = useState(monthKey());
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (dryRun) => {
    setBusy(true); setError('');
    try {
      const result = await generateCharges({ periodKey, dryRun });
      if (dryRun) setPreview(result);
      else { toast(`تم توليد ${result.created} مستحق لشهر ${monthLabel(periodKey)}`); setPreview(null); onDone(); }
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Card title="توليد الاستحقاقات الشهرية">
      <div className={s.section}>
        <p className={s.hint}>يُنشئ مستحقًا واحدًا لكل اشتراك فعال حسب دوريته وخصوماته وخصم الإخوة. التكرار آمن: الشهر المولَّد لا يتكرر، وتعديل الاشتراك لاحقًا لا يغير ما تم توليده.</p>
        <div className={s.toolbar}>
          <label>الشهر<input type="month" value={periodKey} onChange={(e) => { setPeriodKey(e.target.value); setPreview(null); }} /></label>
          <button type="button" className={admin.primaryButton} onClick={() => run(true)} disabled={busy || !periodKey}><CalendarPlus size={16} aria-hidden="true" />معاينة</button>
        </div>
        {error && <p className={admin.formError} role="alert">{error}</p>}
      </div>
      {preview && (
        <Modal title={`معاينة استحقاقات ${monthLabel(periodKey)}`} onClose={() => setPreview(null)}>
          <div className={s.section}>
            <div className={s.stats}>
              <Stat label="سيتم إنشاؤها" value={String(preview.toCreate)} />
              <Stat label="مولَّدة سابقًا" value={String(preview.alreadyGenerated)} />
              <Stat label="إجمالي الصافي" value={money(preview.totalNet)} />
            </div>
            <div className={s.cards}>
              {preview.preview.map((row, i) => (
                <div key={i} className={s.card}>
                  <div className={s.cardTop}><strong>{row.student}</strong><span>{money(row.net)}</span></div>
                  {row.discounts.length > 0 && <span className={s.cardMeta}>من {money(row.gross)}: {row.discounts.map((d) => `${d.label} ${money(d.amount)}`).join('، ')}</span>}
                </div>
              ))}
              {preview.toCreate > preview.preview.length && <p className={s.hint}>و{preview.toCreate - preview.preview.length} آخرين…</p>}
            </div>
            <div className={s.actions}>
              <button type="button" className={admin.secondaryButton} onClick={() => setPreview(null)} disabled={busy}>إلغاء</button>
              <button type="button" className={admin.primaryButton} onClick={() => run(false)} disabled={busy || !preview.toCreate}>{busy ? 'جاري التوليد...' : 'تأكيد التوليد'}</button>
            </div>
          </div>
        </Modal>
      )}
    </Card>
  );
}

export function OverviewSection() {
  const { data, error, loading, reload } = useLoader(() => getFinanceOverview(), []);
  return (
    <div className={s.page}>
      <Card title={`ملخص ${monthLabel(monthKey())}`}>
        <Status loading={loading && !data} error={error} onRetry={reload} />
        {data && <Totals totals={data.totals} />}
        <p className={s.hint} style={{ marginTop: 10 }}>المستحق ليس إيرادًا محصَّلًا: المحصَّل هو الدفعات المسجلة فعليًا فقط.</p>
      </Card>
      <GenerateCharges onDone={reload} />
    </div>
  );
}

function reportModel(data, filters, labels) {
  const t = data.totals;
  return {
    title: 'التقرير المالي',
    fileName: `تقرير-مالي-${data.period.from}-${data.period.to}`,
    subtitle: `من ${formatDate(data.period.from)} إلى ${formatDate(data.period.to)}`,
    info: [['النطاق', labels || 'المركز بالكامل'], ['أُعد في', formatDate(isoDay())]],
    stats: [
      ['المستحق', money(t.accrued)], ['المحصَّل', money(t.collected)], ['المتأخرات', money(t.overdue)],
      ['الخصومات', money(t.discounts)], ['المصروفات', money(t.expenses)], ['مستحقات الطاقم', money(t.staff)],
      ...(t.netCash !== null ? [['صافي التدفق', money(t.netCash)]] : []),
    ],
    tables: [
      { title: 'حسب الشهر', columns: [['الشهر', 0.2], ['المستحق', 0.16], ['المحصل', 0.16], ['المصروفات', 0.16], ['الطاقم', 0.16], ['الصافي', 0.16]], rows: data.months.map((m) => [m.label, money(m.accrued), money(m.collected), money(m.expenses), money(m.staff), money(m.net)]), empty: 'لا توجد حركات.' },
      { title: 'المصروفات حسب التصنيف', columns: [['التصنيف', 0.6], ['المبلغ', 0.4]], rows: data.byCategory.map((c) => [c.category, money(c.amount)]), empty: filters.scoped ? 'المصروفات لا تُفلتر بالطالب/الحلقة.' : 'لا توجد مصروفات.' },
      { title: 'التحصيل حسب طريقة الدفع', columns: [['الطريقة', 0.6], ['المبلغ', 0.4]], rows: data.byMethod.map((m) => [m.method, money(m.amount)]), empty: 'لا توجد دفعات.' },
      { title: 'الخصومات والإعفاءات', columns: [['البند', 0.6], ['المبلغ', 0.4]], rows: data.discounts.map((d) => [d.label, money(d.amount)]), empty: 'لا توجد خصومات.' },
    ],
    footer: 'مركز واعد — تقرير مالي داخلي',
  };
}

export function ReportsSection() {
  const { toast } = useDialogs();
  const [period, setPeriod] = useState({ from: monthStart(), to: isoDay() });
  const [scope, setScope] = useState({ halaqa: '', program: '' });
  const [printing, setPrinting] = useState(null);
  const halaqas = useLoader(() => listHalaqas(), []);
  const programs = useLoader(() => listPrograms(), []);
  const { data, error, loading, reload } = useLoader(() => getFinanceReport({ ...period, ...scope }), [period.from, period.to, scope.halaqa, scope.program]);
  const halaqaList = Array.isArray(halaqas.data) ? halaqas.data : [];
  const programList = Array.isArray(programs.data) ? programs.data : programs.data?.items || [];
  const scopeLabel = [halaqaList.find((h) => (h._id || h.id) === scope.halaqa)?.name, programList.find((p) => (p._id || p.id) === scope.program)?.name].filter(Boolean).join(' · ');

  const pdf = async () => {
    try { const model = reportModel(data, { scoped: data.scoped }, scopeLabel); downloadBlob(await toPdf(model), `${model.fileName}.pdf`); toast('تم تنزيل التقرير'); } catch (err) { toast(err.message || 'تعذر تجهيز التقرير', 'error'); }
  };
  const excel = () => {
    const model = reportModel(data, { scoped: data.scoped }, scopeLabel);
    downloadBlob(buildXlsx([
      { name: 'الملخص', columns: [{ header: 'البند', width: 26 }, { header: 'القيمة', width: 24 }], rows: [...model.info, ...model.stats] },
      ...model.tables.map((table) => ({ name: table.title.slice(0, 28), columns: table.columns.map(([h]) => ({ header: h, width: 20 })), rows: table.rows })),
    ]), `${model.fileName}.xlsx`);
    toast('تم تنزيل ملف Excel');
  };

  return (
    <Card title="التقارير المالية">
      <div className={s.section}>
        <PeriodFilter value={period} onChange={setPeriod}>
          <label>الحلقة
            <Select value={scope.halaqa} onChange={(e) => setScope((v) => ({ ...v, halaqa: e.target.value }))}>
              <option value="">كل الحلقات</option>
              {halaqaList.map((h) => <option key={h._id || h.id} value={h._id || h.id}>{h.name}</option>)}
            </Select>
          </label>
          <label>البرنامج
            <Select value={scope.program} onChange={(e) => setScope((v) => ({ ...v, program: e.target.value }))}>
              <option value="">كل البرامج</option>
              {programList.map((p) => <option key={p._id || p.id} value={p._id || p.id}>{p.name}</option>)}
            </Select>
          </label>
        </PeriodFilter>
        <Status loading={loading && !data} error={error} onRetry={reload} />
        {data && (
          <>
            <Totals totals={data.totals} />
            {data.scoped && <p className={s.hint}>عند التصفية بحلقة أو برنامج تُعرض المستحقات والدفعات لطلاب النطاق فقط؛ المصروفات والخزينة على مستوى المركز.</p>}
            <div className={admin.tableWrap}>
              <table>
                <thead><tr><th>الشهر</th><th>المستحق</th><th>المحصَّل</th><th>المصروفات</th><th>الطاقم</th><th>الصافي</th></tr></thead>
                <tbody>
                  {data.months.length ? data.months.map((m) => (
                    <tr key={m.month}><td>{m.label}</td><td>{money(m.accrued)}</td><td>{money(m.collected)}</td><td>{money(m.expenses)}</td><td>{money(m.staff)}</td><td>{money(m.net)}</td></tr>
                  )) : <tr><td colSpan={6}>لا توجد حركات في هذه الفترة.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className={s.actions}>
              <button type="button" className={admin.secondaryButton} onClick={pdf}><Download size={16} aria-hidden="true" />PDF</button>
              <button type="button" className={admin.secondaryButton} onClick={excel}><FileSpreadsheet size={16} aria-hidden="true" />Excel</button>
              <button type="button" className={admin.secondaryButton} onClick={() => setPrinting(reportModel(data, { scoped: data.scoped }, scopeLabel))}><Printer size={16} aria-hidden="true" />طباعة</button>
            </div>
          </>
        )}
      </div>
      {printing && createPortal(<PrintReport model={printing} onDone={() => setPrinting(null)} />, document.body)}
    </Card>
  );
}
