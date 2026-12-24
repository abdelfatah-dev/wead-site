import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, History, Info, Save, Send } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { Btn, Segmented, Stepper, Switch } from '../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import {
  getScoring, listReviewQueue, listRoomReportQueue, publishRoomReport, saveRoomReportReview, saveScoring,
} from '../../../services/platformApi.js';
import { usePaged } from '../education/eduUtils.js';
import { formatDay } from '../../../utils/education.js';
import { CORRECTION } from './reviewLabels.js';
import s from './teacher.module.css';
import r from './review.module.css';

const QUEUES = [
  { value: 'requested', label: 'مطلوب تصحيح', params: { correction: 'requested' } },
  { value: 'unreviewed', label: 'لم تُراجع', params: { status: 'completed', reviewed: 'false' } },
  { value: 'resolved', label: 'صُحّحت', params: { correction: 'resolved' } },
];

// تقارير الجلسات اللي أنهاها المعلم ومستنية مراجعة المشرف قبل ما تنزل غرفة الحلقة
export function RoomReportQueue() {
  const { confirm, toast } = useDialogs();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const load = () => listRoomReportQueue().then(setData).catch((e) => setError(e.message || 'تعذر التحميل'));
  useEffect(() => { load(); }, []);

  const publish = async (item) => {
    const ok = await confirm({
      title: `نشر تقرير ${item.halaqa.name}`,
      description: `هيظهر تقرير جلسة ${formatDay(item.day)} في غرفة الحلقة لأولياء الأمور. اتأكد من التقييم والمطلوب الأول.`,
      confirmLabel: 'انشر', tone: 'primary',
    });
    if (!ok) return;
    setBusy(item._id);
    try {
      await publishRoomReport(item._id);
      toast('اتنشر التقرير في غرفة الحلقة');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const toggle = async (enabled) => {
    const ok = await confirm({
      title: enabled ? 'تفعيل المراجعة قبل النشر' : 'إيقاف المراجعة قبل النشر',
      description: enabled
        ? 'تقارير المعلمين هتستنى مراجعة المشرف أو شؤون الطلاب قبل ما تنزل غرفة الحلقة.'
        : 'تقرير الجلسة هينزل غرفة الحلقة أول ما المعلم ينهي الجلسة، من غير مراجعة.',
      confirmLabel: enabled ? 'فعّل' : 'أوقف', tone: enabled ? 'primary' : 'danger',
    });
    if (!ok) return;
    try {
      await saveRoomReportReview(enabled);
      toast('تم الحفظ');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  if (error) return <Card title="تقارير مستنية النشر"><EmptyState>{error}</EmptyState></Card>;
  if (!data) return <Card title="تقارير مستنية النشر"><EmptyState>جاري التحميل…</EmptyState></Card>;
  return (
    <Card title="تقارير مستنية النشر في غرفة الحلقة">
      <p className={r.hint}><Info size={15} aria-hidden="true" />راجع التقييم والنجمات والمطلوب من صفحة الجلسة، وبعدين انشر. ولي الأمر مش بيشوف التقرير في الغرفة غير بعد النشر.</p>
      {data.canManageSettings && (
        <Switch checked={data.settings.enabled} onChange={toggle}>مراجعة تقارير المعلمين قبل النشر</Switch>
      )}
      {!data.items.length ? <EmptyState icon={CheckCircle2}>مفيش تقارير مستنية.</EmptyState> : (
        <ul className={s.history}>
          {data.items.map((item) => (
            <li key={item._id} className={r.pendingRow}>
              <Link className={s.historyItem} to={`/dashboard/sessions/${item._id}`}>
                <div className={s.historyHead}>
                  <strong>{item.halaqa.name} · {formatDay(item.day)}</strong>
                  <Badge tone="warning">مستني المراجعة</Badge>
                </div>
                <p className={s.muted}>حاضر {item.counts.present + item.counts.late} · غائب {item.counts.absent + item.counts.excused}</p>
              </Link>
              <Btn onClick={() => publish(item)} disabled={busy === item._id}><Send size={15} aria-hidden="true" />{busy === item._id ? 'جاري النشر…' : 'انشر'}</Btn>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// قائمة مراجعة تقارير الجلسات: المشرف/الإدارة يراجعون، والمعلم يرى طلبات التصحيح الموجهة له
export function ReviewQueue({ role }) {
  const [queue, setQueue] = useState('requested');
  const params = QUEUES.find((q) => q.value === queue).params;
  const list = usePaged(listReviewQueue, params, { limit: 20 });
  const reviewer = role === 'admin' || role === 'supervisor';
  return (
    <Card title="مراجعة تقارير الجلسات">
      <p className={r.hint}><Info size={15} aria-hidden="true" />{reviewer ? 'التقارير تبقى ظاهرة للأسرة كما سجلها المعلم أثناء المراجعة؛ الملاحظات وطلبات التصحيح داخلية.' : 'طلبات التصحيح على جلسات حلقاتك. افتح الجلسة لتعديل السجل ثم أرسل ردك.'}</p>
      <Segmented label="قائمة المراجعة" value={queue} onChange={setQueue} options={QUEUES.filter((q) => reviewer || q.value !== 'unreviewed')} />
      {list.loading ? <EmptyState>جاري التحميل…</EmptyState>
        : list.error ? <EmptyState>{list.error}</EmptyState>
          : !list.items.length ? <EmptyState icon={CheckCircle2}>{queue === 'requested' ? 'لا توجد طلبات تصحيح مفتوحة.' : 'لا توجد جلسات في هذه القائمة.'}</EmptyState> : (
            <ul className={s.history}>
              {list.items.map((item) => {
                const [label, tone] = CORRECTION[item.correctionStatus] || CORRECTION.none;
                return (
                  <li key={item._id}>
                    <Link className={s.historyItem} to={`/dashboard/sessions/${item._id}`}>
                      <div className={s.historyHead}>
                        <strong>{item.halaqa?.name || 'حلقة'} · {formatDay(item.day)}</strong>
                        <Badge tone={tone}>{label}</Badge>
                      </div>
                      <p className={s.muted}>
                        {item.teacher?.name ? `المعلم: ${item.teacher.name} · ` : ''}حاضر {item.counts.present + item.counts.late} · غائب {item.counts.absent + item.counts.excused}
                        {item.lastReview ? ` · آخر مراجعة: ${item.lastReview.byName}` : ''}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
      {list.hasMore && <Btn variant="outline" onClick={list.loadMore} disabled={list.more}>{list.more ? 'جاري التحميل…' : 'عرض المزيد'}</Btn>}
    </Card>
  );
}

// إعدادات درجة التقرير التعليمي (الإدارة): كل حفظ للأوزان = إصدار جديد يسري من الآن؛ الجلسات السابقة تبقى على إصدارها
export function ScoringSettings() {
  const { confirm, toast } = useDialogs();
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getScoring().then((d) => { setData(d); setDraft(d.current); }).catch((e) => setError(e.message || 'تعذر التحميل'));
  }, []);
  if (error) return <Card><EmptyState>{error}</EmptyState></Card>;
  if (!data || !draft) return <Card><EmptyState>جاري التحميل…</EmptyState></Card>;
  const total = Object.values(draft.weights).reduce((a, b) => a + Number(b || 0), 0);
  const changed = JSON.stringify([draft.weights, draft.deductions, draft.maxDeduction]) !== JSON.stringify([data.current.weights, data.current.deductions, data.current.maxDeduction]);
  const setW = (k, v) => setDraft((d) => ({ ...d, weights: { ...d.weights, [k]: v } }));
  const setD = (k, v) => setDraft((d) => ({ ...d, deductions: { ...d.deductions, [k]: v } }));

  const save = async (body, message) => {
    setBusy(true);
    try {
      const d = await saveScoring(body);
      setData(d); setDraft(d.current); toast(message);
    } catch (e) { toast(e.message || 'تعذر الحفظ', 'error'); }
    setBusy(false);
  };
  const saveVersion = async () => {
    if (!total) { toast('يجب أن يكون لمعيار واحد على الأقل وزن', 'error'); return; }
    if (!(await confirm({ title: 'حفظ إصدار جديد للدرجات؟', description: 'تُحسب الجلسات من الآن بالأوزان الجديدة. الجلسات السابقة تحتفظ بدرجتها حسب الإصدار الساري وقتها.', confirmLabel: 'حفظ الإصدار', tone: 'primary' }))) return;
    save({ weights: draft.weights, deductions: draft.deductions, maxDeduction: draft.maxDeduction }, 'حُفظ إصدار جديد للدرجات');
  };

  return (
    <>
      <Card title="درجة التقرير التعليمي" action={<Badge tone={data.current.provisional ? 'warning' : 'success'}>{data.current.provisional ? 'قيم افتراضية مؤقتة' : data.current.version ? `الإصدار ${data.current.version.toLocaleString('ar-EG')}` : 'الإعدادات المبدئية المعتمدة'}</Badge>}>
        <p className={r.hint}><Info size={15} aria-hidden="true" />درجة من ١٠٠ تُحسب على الخادم من بيانات الجلسة فقط. المعيار الذي ليس له بيانات لا يُحتسب ضد الطالب ويُوزع وزنه على الباقي. منفصلة تمامًا عن نقاط المبادرات والتكريم.</p>
        <h3 className={r.section}>الأوزان النسبية</h3>
        <div className={r.grid}>
          {Object.entries(data.labels).map(([k, label]) => (
            <div key={k} className={r.weight}>
              <span>{label}<small>{total ? `${Math.round((Number(draft.weights[k] || 0) / total) * 100).toLocaleString('ar-EG')}٪ من الدرجة` : '—'}</small></span>
              <Stepper label={`وزن ${label}`} min={0} max={100} value={draft.weights[k]} onChange={(v) => setW(k, v)} />
            </div>
          ))}
        </div>
        <h3 className={r.section}>الخصومات</h3>
        <div className={r.grid}>
          {Object.entries(data.deductionLabels).map(([k, label]) => (
            <div key={k} className={r.weight}>
              <span>{label}<small>نقاط لكل مرة</small></span>
              <Stepper label={`خصم ${label}`} min={0} max={50} value={draft.deductions[k]} onChange={(v) => setD(k, v)} />
            </div>
          ))}
          <div className={r.weight}>
            <span>أقصى خصم في الجلسة<small>نقطة</small></span>
            <Stepper label="أقصى خصم" min={0} max={100} value={draft.maxDeduction} onChange={(v) => setDraft((d) => ({ ...d, maxDeduction: v }))} />
          </div>
        </div>
        <div className={r.actions}>
          <Btn variant="outline" disabled={busy || !changed} onClick={() => setDraft(data.current)}>تراجع</Btn>
          <Btn icon={Save} disabled={busy || !changed} onClick={saveVersion}>{busy ? 'جاري الحفظ…' : 'حفظ كإصدار جديد'}</Btn>
        </div>
      </Card>
      <Card title="الظهور للأسرة">
        <Switch checked={data.visibleToFamily} onChange={(v) => save({ visibleToFamily: v }, v ? 'ستظهر الدرجة في التقارير الدورية للأسرة' : 'أُخفيت الدرجة عن الأسرة')}>
          إظهار متوسط الدرجة في التقارير الدورية المنشورة لأولياء الأمور والطلاب
        </Switch>
        <p className={s.muted}>مخفية افتراضيًا. الطاقم يرى الدرجة دائمًا.</p>
      </Card>
      <Card title="سجل الإصدارات">
        {data.versions.length ? (
          <ul className={s.history}>
            {[...data.versions].reverse().map((v) => (
              <li key={v.version} className={s.historyItem}>
                <div className={s.historyHead}><strong><History size={15} aria-hidden="true" /> الإصدار {v.version.toLocaleString('ar-EG')}</strong><span className={s.muted}>{v.byName}</span></div>
                <p className={s.muted}>يسري من {new Date(v.effectiveFrom).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              </li>
            ))}
          </ul>
        ) : <EmptyState icon={ClipboardCheck}>تُستخدم الإعدادات المبدئية المعتمدة (الإصدار ٠). أي تعديل يُحفظ كإصدار جديد يسري من وقت حفظه.</EmptyState>}
      </Card>
    </>
  );
}
