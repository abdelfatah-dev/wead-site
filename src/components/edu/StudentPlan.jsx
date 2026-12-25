import { useState } from 'react';
import { CalendarClock, ClipboardCheck, Pencil, Target, Trash2 } from 'lucide-react';
import Card from '../dashboard/Card.jsx';
import { useLoader } from '../../hooks/useLoader.js';
import { useDialogs } from '../dashboard/DialogProvider.jsx';
import { addJuzTest, getStudentPlan, removeJuzTest, updateStudentPlan } from '../../services/api.js';
import { formatDay, todayDay } from '../../utils/education.js';
import m from './studentPlan.module.css';
import Loader from '../ui/Loader.jsx';

const num = (n) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(n ?? 0);
const portionText = (items) => items.map((x) => `${x.name}${x.part ? ` (${num(x.part.from)}–${num(x.part.to)})` : ''}`).join('، ');

// خطة الحفظ والمراجعة: الهدف والتوقع، ومراجعة النهارده من دورة المراجعة، والسور المتأخرة، واختبارات الأجزاء.
// editable: للطاقم بس. ولي الأمر بيشوفها قراية.
export default function StudentPlan({ studentId, editable = false }) {
  const { data, error, loading, reload, setData } = useLoader(() => getStudentPlan(studentId), [studentId]);
  const [editing, setEditing] = useState(false);
  const [testing, setTesting] = useState(false);
  if (loading && !data) return <Card title="خطة الحفظ والمراجعة"><Loader /></Card>;
  if (error || !data) return null;
  const { plan, review, projection, progress, testDue } = data;
  const girls = data.student.gender === 'female';
  return (
    <Card title="خطة الحفظ والمراجعة" action={editable && !editing ? <button type="button" className={m.link} onClick={() => setEditing(true)}><Pencil size={15} aria-hidden="true" />{plan.exists ? 'تعديل الخطة' : 'حدد الخطة'}</button> : null}>
      {editing ? (
        <PlanForm plan={plan} studentId={studentId} onCancel={() => setEditing(false)} onSaved={(next) => { setData(next); setEditing(false); }} />
      ) : (
        <div className={m.stack}>
          <section className={m.block} aria-label="الهدف">
            <h3><Target size={17} aria-hidden="true" />الهدف</h3>
            {plan.goalJuz ? (
              <>
                <p>الوصول لـ <strong>{num(plan.goalJuz)} جزء</strong>{plan.sessionAyahs ? <> بمعدل <strong>{num(plan.sessionAyahs)} آية</strong> في الجلسة</> : null}.</p>
                {projection ? (
                  <p className={projection.onTrack === false ? m.warn : m.ok}>
                    {projection.remaining
                      ? <>فاضل {num(projection.remaining)} آية ({num(projection.sessions)} جلسة)، والمتوقع {girls ? 'تخلص' : 'يخلص'} {formatDay(projection.finishDay, { weekday: false, year: true })}.</>
                      : <>{girls ? 'وصلت' : 'وصل'} للهدف، ما شاء الله.</>}
                    {projection.targetDay && projection.onTrack === false && projection.neededPerSession ? <> علشان {girls ? 'توصل' : 'يوصل'} قبل {formatDay(projection.targetDay, { weekday: false, year: true })} محتاج {num(projection.neededPerSession)} آية في الجلسة.</> : null}
                  </p>
                ) : <p className={m.muted}>حدد كمية حفظ الجلسة، ومواعيد الحلقة، علشان يظهر التوقع.</p>}
              </>
            ) : <p className={m.muted}>لسه مفيش هدف محدد.{editable ? ' دوس «حدد الخطة».' : ''}</p>}
            <p className={m.muted}>المحفوظ دلوقتي: {num(progress.memorizedAyahs)} آية · {num(progress.completeJuzs)} جزء كامل.</p>
            {plan.notes && <p className={m.note}>{plan.notes}</p>}
          </section>

          <section className={m.block} aria-label="المراجعة">
            <h3><CalendarClock size={17} aria-hidden="true" />المراجعة (دورة كل {num(review.cycleDays)} يوم)</h3>
            {review.length ? (
              <>
                <p><strong>النهارده (يوم {num(review.todayIndex + 1)} من {num(review.length)}):</strong> {portionText(review.today)}</p>
                {review.length > 1 && <p className={m.muted}>بكره: {portionText(review.next)}</p>}
                <p className={m.muted}>حوالي {num(review.perDay)} آية في اليوم، والمحفوظ كله بيتراجع مرة كل {num(review.length)} يوم.</p>
              </>
            ) : <p className={m.muted}>لسه مفيش حفظ مسجّل علشان يتعمل جدول مراجعة.</p>}
            {review.stale.length > 0 && (
              <p className={m.warn}>محتاج مراجعة عاجلة: {review.stale.map((st) => `${st.name}${st.days ? ` (من ${num(st.days)} يوم)` : ' (ماتراجعتش)'}`).join('، ')}</p>
            )}
          </section>

          <section className={m.block} aria-label="اختبارات الأجزاء">
            <h3><ClipboardCheck size={17} aria-hidden="true" />اختبارات الأجزاء</h3>
            {testDue.length > 0 && <p className={m.note}>أجزاء كاملة ومستنية اختبار: {testDue.map((j) => `الجزء ${num(j)}`).join('، ')}</p>}
            {plan.juzTests.length ? (
              <ul className={m.tests}>
                {plan.juzTests.map((t) => (
                  <li key={t.id}>
                    <strong>الجزء {num(t.juz)}</strong>
                    <span className={t.result === 'pass' ? m.pass : m.retake}>{t.result === 'pass' ? 'ناجح' : 'إعادة'}{t.grade !== null ? ` · ${num(t.grade)}/١٠٠` : ''}</span>
                    <small>{formatDay(t.day, { weekday: false })}{t.examinerName ? ` · ${t.examinerName}` : ''}{t.notes ? ` · ${t.notes}` : ''}</small>
                    {editable && <RemoveTest studentId={studentId} test={t} onDone={reload} />}
                  </li>
                ))}
              </ul>
            ) : <p className={m.muted}>مفيش اختبارات متسجلة.</p>}
            {editable && (testing
              ? <TestForm studentId={studentId} suggested={testDue[0]} onCancel={() => setTesting(false)} onSaved={() => { setTesting(false); reload(); }} />
              : <button type="button" className={m.link} onClick={() => setTesting(true)}>+ سجّل اختبار جزء</button>)}
          </section>
        </div>
      )}
    </Card>
  );
}

function PlanForm({ plan, studentId, onCancel, onSaved }) {
  const { toast } = useDialogs();
  const [form, setForm] = useState({ sessionAyahs: plan.sessionAyahs ?? '', goalJuz: plan.goalJuz ?? '', targetDay: plan.targetDay ?? '', reviewCycleDays: plan.reviewCycleDays ?? 14, notes: plan.notes || '' });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try { onSaved(await updateStudentPlan(studentId, form)); toast('اتحفظت الخطة'); } catch (err) { toast(err.message, 'error'); setSaving(false); }
  };
  return (
    <form className={m.form} onSubmit={save}>
      <label>حفظ الجلسة (آيات)<input type="number" min="1" max="200" inputMode="numeric" value={form.sessionAyahs} onChange={set('sessionAyahs')} /></label>
      <label>الهدف (عدد الأجزاء)<input type="number" min="1" max="30" inputMode="numeric" value={form.goalJuz} onChange={set('goalJuz')} /></label>
      <label>تاريخ مستهدف (اختياري)<input type="date" min={todayDay()} value={form.targetDay} onChange={set('targetDay')} /></label>
      <label>دورة المراجعة
        <select value={form.reviewCycleDays} onChange={set('reviewCycleDays')}>
          {[7, 10, 14, 21, 30].map((d) => <option key={d} value={d}>كل {num(d)} يوم</option>)}
        </select>
      </label>
      <label className={m.full}>ملاحظات<textarea rows={2} maxLength={500} value={form.notes} onChange={set('notes')} /></label>
      <div className={m.actions}>
        <button type="button" className={m.secondary} onClick={onCancel} disabled={saving}>إلغاء</button>
        <button type="submit" className={m.primary} disabled={saving}>{saving ? 'جاري الحفظ…' : 'حفظ'}</button>
      </div>
    </form>
  );
}

function TestForm({ studentId, suggested, onCancel, onSaved }) {
  const { toast } = useDialogs();
  const [form, setForm] = useState({ juz: suggested || '', grade: '', result: '', day: todayDay(), notes: '' });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try { await addJuzTest(studentId, { ...form, result: form.result || undefined }); toast('اتسجل الاختبار'); onSaved(); } catch (err) { toast(err.message, 'error'); setSaving(false); }
  };
  return (
    <form className={m.form} onSubmit={save}>
      <label>الجزء<input type="number" min="1" max="30" required inputMode="numeric" value={form.juz} onChange={set('juz')} /></label>
      <label>الدرجة من 100<input type="number" min="0" max="100" inputMode="numeric" value={form.grade} onChange={set('grade')} /></label>
      <label>النتيجة
        <select value={form.result} onChange={set('result')}>
          <option value="">حسب الدرجة (٦٠ فأكتر ناجح)</option>
          <option value="pass">ناجح</option>
          <option value="retake">إعادة</option>
        </select>
      </label>
      <label>التاريخ<input type="date" max={todayDay()} value={form.day} onChange={set('day')} /></label>
      <label className={m.full}>ملاحظات<input maxLength={300} value={form.notes} onChange={set('notes')} /></label>
      <div className={m.actions}>
        <button type="button" className={m.secondary} onClick={onCancel} disabled={saving}>إلغاء</button>
        <button type="submit" className={m.primary} disabled={saving}>{saving ? 'جاري الحفظ…' : 'سجّل'}</button>
      </div>
    </form>
  );
}

function RemoveTest({ studentId, test, onDone }) {
  const { confirm, toast } = useDialogs();
  const remove = async () => {
    if (!(await confirm({ title: 'حذف الاختبار؟', description: `هيتمسح اختبار الجزء ${num(test.juz)} من سجل الطالب.`, confirmLabel: 'احذف', tone: 'danger' }))) return;
    try { await removeJuzTest(studentId, test.id); onDone(); } catch (err) { toast(err.message, 'error'); }
  };
  return <button type="button" className={m.iconBtn} onClick={remove} aria-label={`حذف اختبار الجزء ${test.juz}`}><Trash2 size={15} /></button>;
}
