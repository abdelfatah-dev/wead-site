import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Image as ImageIcon, Info, Printer, Send } from 'lucide-react';
import { getUserRole } from '../../../services/api.js';
import { getPeriodReport, updatePeriodReport } from '../../../services/platformApi.js';
import Badge from '../../../components/dashboard/Badge.jsx';
import { Btn, TextArea } from '../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import Achievements from '../../../components/report/Achievements.jsx';
import { Skeleton } from '../education/shared.jsx';
import { ar } from '../education/eduUtils.js';
import { formatDay } from '../../../utils/education.js';
import { KIND, STATUS, delta, periodText, rateText } from './periodUtils.js';
import s from '../education/EducationV2Page.module.css';
import p from './period.module.css';
import { cardBlob } from '../../../components/awards/cards/render.js';
import { downloadBlob } from '../../../utils/export/studentReport.js';
import { shortName } from '../../../utils/names.js';

// صورة التقرير (PNG بهوية واعد) لإرسالها لولي الأمر على الواتساب
function periodCardModel(report) {
  const m = report.metrics || {}; const att = m.attendance || {};
  const tiles = [
    ['الحضور', rateText(att.rate), `${ar(m.sessions || 0)} جلسة · غياب ${ar(att.absent || 0)}`],
    ['الحفظ الجديد', m.memorization ? `${ar(m.memorization.ayahs)} آية` : '—', m.memorization ? `في ${ar(m.memorization.sessions)} تسميع` : ''],
    ['المراجعة', m.revision ? `${ar(m.revision.ayahs)} آية` : '—', m.revision ? `في ${ar(m.revision.sessions)} تسميع` : ''],
  ];
  if (m.evaluation?.daily?.average != null) tiles.push(['تقييم اليوم', `${ar(m.evaluation.daily.average)} من ٥٠`, m.evaluation.daily.level || '']);
  if (m.evaluation) tiles.push([report.student?.gender === 'female' ? 'نجمة اليوم' : 'فارس اليوم', `${ar(m.evaluation.knights)} مرة`, '']);
  if (m.evaluation?.fajr?.commitment) tiles.push(['صلاة الفجر', m.evaluation.fajr.commitment, `${ar(m.evaluation.fajr.approvedDays)} يوم`]);
  else if (m.score) tiles.push(['متوسط الدرجة', `${ar(m.score.average)} من ١٠٠`, '']);
  return {
    people: [{ name: report.student?.fullName || '' }],
    period: { name: report.student?.fullName || '', halaqa: report.halaqa?.name || '', period: periodText(report), title: `تقرير ${KIND[report.kind] || 'دوري'}`, tiles, comment: report.teacherComment || '', girls: report.student?.gender === 'female' },
  };
}

const STAFF = ['admin', 'teacher', 'supervisor'];

function Metric({ label, value, sub, change }) {
  return (
    <div className={p.metric}>
      <span>{label}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
      {change && <small className={p[change.tone]}>{change.text}</small>}
    </div>
  );
}

// تفاصيل التقرير الدوري — قابل للطباعة (RTL). البيانات الناقصة تُعرض «لا توجد بيانات» لا صفرًا، ولا مقارنة بدون فترة سابقة فعلية.
export default function PeriodReportPage() {
  const { reportId } = useParams();
  const role = getUserRole();
  const staff = STAFF.includes(role);
  const { confirm, toast } = useDialogs();
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [imaging, setImaging] = useState(false);

  useEffect(() => {
    let alive = true;
    getPeriodReport(reportId)
      .then((r) => { if (alive) { setReport(r); setComment(r.teacherComment || ''); } })
      .catch((e) => alive && setError(e.message || 'تعذر تحميل التقرير'));
    return () => { alive = false; };
  }, [reportId]);

  const save = async (publish) => {
    if (publish && !(await confirm({ title: 'نشر التقرير للأسرة؟', description: 'سيظهر التقرير لولي الأمر والطالب ويصلهم إشعار. لا يمكن إلغاء النشر.', confirmLabel: 'نشر', tone: 'primary' }))) return;
    setBusy(true);
    try {
      const r = await updatePeriodReport(report._id, { teacherComment: comment, ...(publish ? { publish: true } : {}) });
      setReport(r); toast(publish ? 'نُشر التقرير وأُبلغت الأسرة' : 'حُفظ التعليق');
    } catch (e) { toast(e.message || 'تعذر الحفظ', 'error'); }
    setBusy(false);
  };

  if (error) return <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>{error}</strong><Link to="/dashboard/period-reports">العودة للتقارير</Link></div>;
  if (!report) return <Skeleton rows={4} />;
  const m = report.metrics || {};
  const prev = report.previous;
  const [statusLabel, statusTone] = STATUS[report.status] || STATUS.draft;
  const att = m.attendance || {};
  const hw = m.homework;

  return (
    <div className={`${s.page} ${p.report}`}>
      <Link to="/dashboard/period-reports" className={p.back} data-print="hide"><ArrowRight size={17} aria-hidden="true" />التقارير الدورية</Link>
      <header className={p.header}>
        <div data-print="only" className={p.brand}>مركز واعد لتحفيظ القرآن الكريم</div>
        <div>
          <h1>{report.student?.fullName}</h1>
          <p>تقرير {KIND[report.kind] || 'دوري'} · {periodText(report)}{report.halaqa?.name ? ` · ${report.halaqa.name}` : ''}</p>
        </div>
        <div className={p.headActions} data-print="hide">
          {staff && <Badge tone={statusTone}>{statusLabel}</Badge>}
          <Btn variant="outline" icon={Printer} onClick={() => window.print()}>طباعة</Btn>
          <Btn variant="outline" icon={ImageIcon} disabled={imaging} onClick={async () => {
            setImaging(true);
            try { downloadBlob(await cardBlob('period-cream', periodCardModel(report)), `تقرير-${shortName(report.student?.fullName, 2).replace(/ /g, '-')}.png`); toast('اتحفظت صورة التقرير'); } catch (e) { toast(e.message || 'تعذر تجهيز الصورة', 'error'); } finally { setImaging(false); }
          }}>{imaging ? 'جاري التجهيز...' : 'صورة التقرير'}</Btn>
        </div>
      </header>

      {!m.sessions ? (
        <p className={s.note}><Info size={16} aria-hidden="true" />لا توجد جلسات مكتملة مسجلة لهذا الطالب في الفترة؛ لذلك لا توجد أرقام لعرضها.</p>
      ) : (
        <section className={p.metrics} aria-label="ملخص الفترة">
          <Metric label="الجلسات" value={ar(m.sessions)} sub={`حاضر ${ar(att.present)} · متأخر ${ar(att.late)} · غائب ${ar(att.absent)} · بعذر ${ar(att.excused)}`} />
          <Metric label="نسبة الحضور" value={rateText(att.rate)} change={prev && delta(att.rate, prev.attendance?.rate, '٪')} />
          <Metric label="الحفظ الجديد" value={m.memorization ? `${ar(m.memorization.ayahs)} آية` : 'لا توجد بيانات'} sub={m.memorization ? `في ${ar(m.memorization.sessions)} تسميع` : null} change={prev && delta(m.memorization?.ayahs, prev.memorization?.ayahs, ' آية')} />
          <Metric label="المراجعة" value={m.revision ? `${ar(m.revision.ayahs)} آية` : 'لا توجد بيانات'} sub={m.revision ? `في ${ar(m.revision.sessions)} تسميع` : null} change={prev && delta(m.revision?.ayahs, prev.revision?.ayahs, ' آية')} />
          <Metric label="الواجبات" value={hw ? `${ar(hw.done)} من ${ar(hw.checked)}` : 'لم تُتابع واجبات'} sub={hw ? `جزئي ${ar(hw.partial)} · لم يُنجز ${ar(hw.notDone)}` : null} />
          <Metric label="واجبات الاستماع" value={m.listening ? `${ar(m.listening.completed)} مكتمل` : 'لا توجد واجبات'} sub={m.listening ? `أُسند ${ar(m.listening.assigned)} في الفترة` : null} />
          {m.evaluation?.daily?.average != null && <Metric label="متوسط تقييم اليوم" value={`${ar(m.evaluation.daily.average)} من ٥٠`} sub={m.evaluation.daily.level ? `المستوى: ${m.evaluation.daily.level}` : null} change={prev && delta(m.evaluation.daily.average, prev.evaluation?.daily?.average)} />}
          {m.evaluation && <Metric label="فارس اليوم" value={`${ar(m.evaluation.knights)} مرة`} />}
          {m.evaluation?.fajr?.commitment && <Metric label="صلاة الفجر" value={m.evaluation.fajr.commitment} sub={`${ar(m.evaluation.fajr.approvedDays)} يوم موثّق`} />}
          {m.evaluation && <Metric label="التأخير" value={m.evaluation.late.count ? `${ar(m.evaluation.late.count)} مرة` : 'ملتزم بالميعاد'} sub={m.evaluation.late.count ? `متوسط ${ar(m.evaluation.late.averageMinutes)} دقيقة` : null} />}
          {m.score !== undefined && <Metric label="متوسط درجة التقرير" value={m.score ? `${ar(m.score.average)} من ١٠٠` : 'لا توجد بيانات'} sub={m.score ? `من ${ar(m.score.count)} سجل` : null} change={prev && delta(m.score?.average, prev.score?.average)} />}
        </section>
      )}
      {!prev && m.sessions > 0 && <p className={p.muted}>لا توجد بيانات للفترة السابقة، لذلك لا تُعرض مقارنة.</p>}

      {m.comments?.length > 0 && (
        <section className={s.card}>
          <h2 className={s.cardTitle}>ملاحظات المعلم في الجلسات</h2>
          <ul className={p.comments}>{m.comments.map((c, i) => <li key={`${c.day}-${i}`}><small>{formatDay(c.day)}</small><p>{c.text}</p></li>)}</ul>
        </section>
      )}

      {staff ? (
        <section className={s.card} data-print={comment ? undefined : 'hide'}>
          <h2 className={s.cardTitle}>تعليق المعلم على الفترة <small>يظهر للأسرة بعد النشر</small></h2>
          <TextArea value={comment} maxLength={1000} rows={3} onChange={(e) => setComment(e.target.value)} aria-label="تعليق المعلم" data-print="hide" />
          <p data-print="only">{comment}</p>
          <div className={p.actions} data-print="hide">
            <Btn variant="outline" disabled={busy || comment === (report.teacherComment || '')} onClick={() => save(false)}>حفظ التعليق</Btn>
            {report.status === 'draft' && <Btn icon={Send} disabled={busy} onClick={() => save(true)}>نشر للأسرة</Btn>}
          </div>
          {report.status === 'published' && <p className={p.muted}>نُشر {new Date(report.publishedAt).toLocaleDateString('ar-EG', { dateStyle: 'medium' })}.</p>}
        </section>
      ) : report.teacherComment && (
        <section className={s.card}>
          <h2 className={s.cardTitle}>تعليق المعلم</h2>
          <p className={p.comment}>{report.teacherComment}</p>
        </section>
      )}

      {report.student?._id && <div data-print="hide"><Achievements studentId={report.student._id} /></div>}
      <p className={p.muted}>يعتمد التقرير على ما سجّله المعلم في الجلسات المكتملة فقط{report.source === 'automation' ? '، وتم توليده آليًا' : ''}.</p>
    </div>
  );
}
