import { useState } from 'react';
import { Award, Download, Info, Send, Trophy } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { draftInitiativeAwards, getInitiativeLeaderboard, postInitiativeBoard } from '../../../services/initiativesApi.js';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { buildXlsx } from '../../../utils/export/xlsxWriter.js';
import { downloadBlob } from '../../../utils/export/studentReport.js';
import { Tabs } from '../family/shared.jsx';
import { shortDay } from './labels.js';
import s from './initiatives.module.css';

const RANGES = [{ key: 'week', label: 'هذا الأسبوع' }, { key: 'month', label: 'هذا الشهر' }, { key: 'all', label: 'كامل المبادرة' }];
const fmt = (n) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 }).format(n);

// ترتيب داخلي فقط: بلا صور أو تسجيلات، وبلا ذكر لغير المشاركين
// أدوات المسؤول: نشر لوحة الشرف في غرف الحلقات، تقرير Excel، ومسودات تكريم الأوائل
function ManagerTools({ initiative, range, data }) {
  const { confirm, toast } = useDialogs();
  const [busy, setBusy] = useState('');
  const rangeLabel = RANGES.find((r) => r.key === range)?.label || '';
  const run = async (key, fn) => { setBusy(key); try { await fn(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); } };
  const publish = () => run('board', async () => {
    if (!(await confirm({ title: 'نشر لوحة الشرف', description: `هتتنشر رسالة فيها أول 10 من كل حلقة (${rangeLabel}) في غرف الحلقات، وهتوصل للمعلمين وأولياء الأمور. لو اتنشرت قبل كده لنفس الفترة، الرسالة القديمة هتتحدث.`, confirmLabel: 'انشر', tone: 'primary' }))) return;
    const r = await postInitiativeBoard(initiative.id, range);
    toast(r.posted.length ? `اتنشرت في ${r.posted.length} غرفة` : 'مفيش حلقات فيها نقاط في الفترة دي');
  });
  const awards = () => run('awards', async () => {
    if (!(await confirm({ title: 'تكريم الأوائل', description: `هتتعمل مسودات تكريم لأول 3 في كل حلقة (${rangeLabel}). المسودات مش بتوصل لحد غير لما تعتمدها وتنشرها من صفحة التكريمات.`, confirmLabel: 'اعمل المسودات', tone: 'primary' }))) return;
    const r = await draftInitiativeAwards(initiative.id, { range, count: 3 });
    toast(`اتعمل ${r.created} مسودة${r.skipped ? ` (و${r.skipped} موجودين قبل كده)` : ''}. راجعها في التكريمات.`);
  });
  const report = () => downloadBlob(buildXlsx([
    { name: 'الطلاب', columns: [{ header: 'الترتيب', width: 9 }, { header: 'الطالب', width: 26 }, { header: 'النقاط', width: 10 }, { header: 'أيام معتمدة', width: 12 }, { header: 'الاستمرارية', width: 12 }],
      rows: (data.participants || []).map((r) => [r.rank, r.name, r.points, r.approvedDays, r.streak]) },
    { name: 'الحلقات', columns: [{ header: 'الترتيب', width: 9 }, { header: 'الحلقة', width: 24 }, { header: 'طلاب مؤهلين', width: 13 }, { header: 'مشاركات معتمدة', width: 15 }, { header: 'الممكن', width: 10 }, { header: 'النسبة ٪', width: 10 }],
      rows: (data.halaqas || []).map((g) => [g.rank, g.name, g.eligible, g.approved, g.possible, g.rate]) },
  ]), `تقرير-${initiative.name}-${data.period.from}-${data.period.to}.xlsx`);
  return (
    <div className={s.toolbar}>
      <button type="button" className={s.toolBtn} disabled={Boolean(busy) || initiative.status !== 'active'} onClick={publish}><Send size={16} aria-hidden="true" />{busy === 'board' ? 'جاري النشر…' : 'انشر لوحة الشرف في غرف الحلقات'}</button>
      <button type="button" className={s.toolBtn} disabled={Boolean(busy)} onClick={awards}><Award size={16} aria-hidden="true" />{busy === 'awards' ? 'جاري التجهيز…' : 'كرّم الأوائل'}</button>
      <button type="button" className={s.toolBtn} onClick={report}><Download size={16} aria-hidden="true" />تقرير المبادرة (Excel)</button>
    </div>
  );
}

export default function LeaderboardPanel({ initiativeId, initiative = null }) {
  const [range, setRange] = useState('week');
  const { data, error, loading } = useLoader(() => getInitiativeLeaderboard(initiativeId, range), [initiativeId, range]);
  const podium = data?.top?.slice(0, 3) || [];
  const order = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium;
  const rest = data?.top?.slice(3) || [];
  return (
    <div className={s.stack}>
      <Tabs tabs={RANGES} value={range} onChange={setRange} label="فترة الترتيب" />
      {loading && !data && <Card><EmptyState>جاري تحميل الترتيب…</EmptyState></Card>}
      {error && <Card><EmptyState>{error}</EmptyState></Card>}
      {data && (
        <>
          {initiative?.access?.manager && <ManagerTools initiative={initiative} range={range} data={data} />}
          <Card title="العشرة الأوائل">
            {data.top.length ? (
              <div className={s.podium}>
                {order.map((row) => (
                  <div key={row.rank} className={`${s.place} ${row.rank === 1 ? s.place1 : ''}`}>
                    <span className={s.medal}>{row.rank === 1 ? <Trophy size={17} aria-label="الأول" /> : fmt(row.rank)}</span>
                    <strong>{row.name}</strong>
                    <small>{fmt(row.points)} نقطة · {fmt(row.approvedDays)} يوم</small>
                  </div>
                ))}
              </div>
            ) : <EmptyState icon={Trophy}>لا توجد مشاركات معتمدة في هذه الفترة بعد.</EmptyState>}
            {rest.length > 0 && (
              <ol className={s.list} style={{ marginTop: 12 }} start={4} aria-label="باقي العشرة الأوائل">
                {rest.map((row) => (
                  <li key={row.rank} className={s.item}>
                    <div><strong>{fmt(row.rank)}. {row.name}</strong></div>
                    <small>{fmt(row.points)} نقطة · {fmt(row.approvedDays)} يوم</small>
                  </li>
                ))}
              </ol>
            )}
            {data.mine?.length > 0 && (
              <ul className={s.list} style={{ marginTop: 12 }}>
                {data.mine.map((m) => (
                  <li key={m.id} className={s.item}>
                    <div><strong>{m.name}</strong><small>{m.rank ? `الترتيب ${fmt(m.rank)} من ${fmt(data.participantCount)}` : 'لم تُحتسب له مشاركات في هذه الفترة'}</small></div>
                    <small>{fmt(m.points)} نقطة · استمرارية {fmt(m.streak)}</small>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="الحلقات حسب نسبة المشاركة">
            {data.halaqas.length ? data.halaqas.map((g) => (
              <div key={g.id} className={s.rateRow}>
                <div className={s.rateHead}><strong>{fmt(g.rank)}. {g.name}</strong><span>{fmt(g.rate)}٪ <small>({fmt(g.approved)} من {fmt(g.possible)})</small></span></div>
                <div className={s.bar} aria-hidden="true"><span style={{ width: `${Math.min(100, g.rate)}%` }} /></div>
              </div>
            )) : <EmptyState>لا توجد حلقات مشاركة.</EmptyState>}
            <p className={s.note} style={{ marginTop: 10 }}><Info size={15} aria-hidden="true" />
              {data.period.from <= data.period.to ? `الفترة من ${shortDay(data.period.from)} إلى ${shortDay(data.period.to)} · ${fmt(data.elapsedDays)} يوم محتسب. ` : ''}{data.rules}
            </p>
          </Card>
          {data.participants && (
            <Card title={`كل المشاركين (${fmt(data.participantCount)})`}>
              {data.participants.length ? (
                <div className={s.tableWrap}>
                  <table>
                    <thead><tr><th>#</th><th>الطالب</th><th>النقاط</th><th>الأيام</th><th>الاستمرارية</th></tr></thead>
                    <tbody>{data.participants.map((r) => <tr key={r.rank}><td>{fmt(r.rank)}</td><td>{r.name}</td><td>{fmt(r.points)}</td><td>{fmt(r.approvedDays)}</td><td>{fmt(r.streak)}</td></tr>)}</tbody>
                  </table>
                </div>
              ) : <EmptyState>لا يوجد مشاركون في هذه الفترة.</EmptyState>}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
