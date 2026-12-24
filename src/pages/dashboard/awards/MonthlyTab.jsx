import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlarmClock, Download, Sparkles, Trophy, UserX } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { generateMonthlyKnights, getMonthOverview, listAwardHalaqas } from '../../../services/awardsApi.js';
import s from './awards.module.css';

const pad = (n) => String(n).padStart(2, '0');
const currentMonth = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const lastMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const KNIGHT_STATUS = { draft: 'مرشح (مسودة)', approved: 'معتمد', published: 'منشور' };

// ملف CSV بعلامة BOM عشان Excel يقرا العربي صح
function downloadCsv(name, rows) {
  const text = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\ufeff${text}`], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

// فرسان/نجمات الشهر من تقييم اليوم + التقرير الشهري للإدارة (مين ماخدش فارس، ومين بيتأخر)
export default function MonthlyTab() {
  const { confirm, toast } = useDialogs();
  const halaqas = useLoader(listAwardHalaqas, []);
  const [month, setMonth] = useState(lastMonth);
  const [halaqa, setHalaqa] = useState('');
  const [count, setCount] = useState(3);
  const [busy, setBusy] = useState(false);
  const overview = useLoader(() => getMonthOverview({ month, halaqa: halaqa || undefined }), [month, halaqa]);
  const data = overview.data;
  const error = overview.error || '';
  const load = overview.reload;

  const generate = async () => {
    const ok = await confirm({
      title: 'ترشيح فرسان ونجمات الشهر',
      description: `هيتحسب أعلى ${count} في كل حلقة من متوسط تقييم اليوم (من 50)، بشرط حضور 3 حلقات على الأقل. الترشيحات بتتحفظ مسودات في «سجل التكريمات»، ومحدش بيشوفها غير لما تعتمدها وتنشرها.`,
      confirmLabel: 'رشّح', tone: 'primary',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await generateMonthlyKnights({ month, halaqa: halaqa || undefined, count });
      toast(res.message);
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const rows = [['الحلقة', 'الطالب', 'الحلقات', 'حضر', 'غاب', 'متوسط اليوم (من 50)', 'النسبة', 'المستوى', 'مرات فارس اليوم', 'أيام الفجر', 'التزام الفجر', 'مرات التأخير', 'متوسط التأخير (دقيقة)', 'فارس الشهر']];
    for (const group of data.halaqas) {
      for (const row of group.students) {
        rows.push([group.halaqa.name, row.student.name, row.sessions, row.attended, row.absent, row.daily.average, row.daily.percent, row.daily.level,
          row.knights, row.fajr.approvedDays, row.fajr.commitment, row.late.count, row.late.averageMinutes, KNIGHT_STATUS[row.monthKnight] || '']);
      }
    }
    downloadCsv(`التقرير-الشهري-${data.month}.csv`, rows);
  };

  const noKnight = data?.halaqas.flatMap((g) => g.students.filter((r) => g.noKnight.includes(r.student._id)).map((r) => ({ ...r, halaqa: g.halaqa.name }))) || [];
  const late = data?.halaqas.flatMap((g) => g.students.filter((r) => g.chronicLate.includes(r.student._id)).map((r) => ({ ...r, halaqa: g.halaqa.name }))) || [];

  return (
    <>
      <Card title="فرسان ونجمات الشهر">
        <div className={s.formGrid}>
          <label className={s.field}>الشهر
            <input className={s.input} type="month" value={month} max={currentMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          </label>
          <label className={s.field}>الحلقة
            <Select value={halaqa} onChange={(e) => setHalaqa(e.target.value)} aria-label="الحلقة" searchable>
              <option value="">كل الحلقات</option>
              {(halaqas.data || []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </Select>
          </label>
          <label className={s.field}>عدد الفرسان لكل حلقة
            <Select value={String(count)} onChange={(e) => setCount(Number(e.target.value))} aria-label="عدد الفرسان">
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </label>
        </div>
        <div className={s.actions}>
          {data && <button type="button" className={s.secondary} onClick={exportCsv}><Download size={16} aria-hidden="true" />تنزيل التقرير (Excel)</button>}
          <button type="button" className={s.primary} onClick={generate} disabled={busy}><Sparkles size={16} aria-hidden="true" />{busy ? 'جاري الترشيح…' : 'رشّح فرسان الشهر'}</button>
        </div>
        <p className={s.hint}>الترتيب: متوسط تقييم اليوم، ثم عدد مرات الحضور، ثم مرات «فارس اليوم»، ثم أيام الفجر. لو فيه تعادل على آخر مكان بيدخل الكل. الترشيح التلقائي بيحصل كمان يوم 1 من كل شهر للشهر اللي فات، وبرضه بيستنى اعتمادك. بعد النشر من <Link to="/dashboard/awards/history">سجل التكريمات</Link> بتنزل بطاقة الفرسان في غرفة الحلقة.</p>
      </Card>

      {error && <Card><EmptyState>{error}</EmptyState></Card>}
      {!data && !error && <Card><EmptyState>جاري التحميل…</EmptyState></Card>}
      {data && (
        <>
          <div className={s.monthLists}>
            <Card title={`ماخدوش «فارس اليوم» ولا مرة (${noKnight.length})`}>
              {!noKnight.length ? <EmptyState icon={Trophy}>كل الحاضرين خدوا فارس مرة على الأقل.</EmptyState> : (
                <ul className={s.plainList}>
                  {noKnight.map((r) => <li key={r.student._id}><UserX size={14} aria-hidden="true" /> <strong>{r.student.name}</strong> — {r.halaqa} · متوسط {r.daily.average ?? '—'} من 50</li>)}
                </ul>
              )}
            </Card>
            <Card title={`بيتأخروا بشكل متكرر (${late.length})`}>
              {!late.length ? <EmptyState icon={AlarmClock}>مفيش تأخير متكرر الشهر ده.</EmptyState> : (
                <ul className={s.plainList}>
                  {late.map((r) => <li key={r.student._id}><AlarmClock size={14} aria-hidden="true" /> <strong>{r.student.name}</strong> — {r.halaqa} · {r.late.count} مرات من {r.attended}، متوسط {r.late.averageMinutes} دقيقة</li>)}
                </ul>
              )}
            </Card>
          </div>

          {data.halaqas.map((group) => (
            <Card key={group.halaqa._id} title={`${group.halaqa.name} — ${data.label} (${group.sessions} حلقة)`}>
              {!group.students.length ? <EmptyState>مفيش جلسات مكتملة للحلقة في الشهر ده.</EmptyState> : (
                <div className={s.tableWrap}>
                  <table className={s.table}>
                    <thead>
                      <tr><th>الطالب</th><th>حضر</th><th>متوسط اليوم</th><th>المستوى</th><th>فارس اليوم</th><th>الفجر</th><th>التأخير</th><th>فارس الشهر</th></tr>
                    </thead>
                    <tbody>
                      {group.students.map((row) => (
                        <tr key={row.student._id} className={row.monthKnight ? s.knightRow : ''}>
                          <td>{row.student.name}</td>
                          <td>{row.attended} / {row.sessions}</td>
                          <td>{row.daily.average ?? '—'}</td>
                          <td>{row.daily.level || '—'}</td>
                          <td>{row.knights}</td>
                          <td>{row.fajr.commitment || '—'}</td>
                          <td className={row.chronicLate ? s.lateCell : ''}>{row.late.count || '—'}</td>
                          <td>{KNIGHT_STATUS[row.monthKnight] || ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ))}
        </>
      )}
    </>
  );
}
