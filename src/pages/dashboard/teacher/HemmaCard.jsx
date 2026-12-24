import { useState } from 'react';
import { Flame, Plus, Send } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { cancelHemma, createHemma, listHemma, publishHemma, updateHemma } from '../../../services/platformApi.js';
import { formatDay, todayDay } from '../../../utils/education.js';
import edu from '../../../components/edu/edu.module.css';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';

const RESULTS = [['', '—'], ['done', 'أنجز'], ['partial', 'جزئي'], ['not_done', 'لم ينجز']];
const STATUS = { draft: ['مسودة', 'warning'], published: ['منشور', 'success'] };

// الجمعة الجاية (أو النهارده لو جمعة) بتوقيت الجهاز
function nextFriday() {
  const d = new Date(`${todayDay()}T12:00:00`);
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// «يوم الهمة»: المعلم يكتب المطلوب لكل طالب → ينشر في غرفة الحلقة ويوصل لكل ولي أمر مهمة ابنه
export default function HemmaCard({ halaqaId }) {
  const { confirm, toast } = useDialogs();
  const data = useLoader(() => listHemma(halaqaId), [halaqaId]);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);

  if (data.loading && !data.data) return <Card title="يوم الهمة"><EmptyState>جاري التحميل…</EmptyState></Card>;
  if (data.error) return <Card title="يوم الهمة"><EmptyState>{data.error}</EmptyState></Card>;
  const { students, items, canWrite } = data.data;

  const startNew = () => setEditing({
    id: null, status: 'draft', day: nextFriday(), title: 'يوم الهمة', note: '',
    rows: students.map((st) => ({ student: st._id, name: st.name, task: st.suggestion || '', result: '' })),
  });
  const startEdit = (hemma) => {
    const byId = new Map(hemma.items.map((i) => [String(i.student._id), i]));
    const rows = students.map((st) => ({ student: st._id, name: st.name, task: byId.get(String(st._id))?.task || '', result: byId.get(String(st._id))?.result || '' }));
    for (const item of hemma.items) {
      if (!students.some((st) => String(st._id) === String(item.student._id))) rows.push({ student: item.student._id, name: item.student.name || 'طالب سابق', task: item.task, result: item.result || '' });
    }
    setEditing({ id: hemma._id, status: hemma.status, day: hemma.day, title: hemma.title, note: hemma.note || '', rows });
  };
  const setRow = (index, patch) => setEditing((e) => ({ ...e, rows: e.rows.map((row, i) => (i === index ? { ...row, ...patch } : row)) }));

  const save = async () => {
    const body = {
      day: editing.day, title: editing.title, note: editing.note,
      items: editing.rows.filter((row) => row.task.trim()).map((row) => ({ student: row.student, task: row.task, result: row.result || null })),
    };
    if (!body.items.length) { toast('اكتب المطلوب لطالب واحد على الأقل', 'error'); return; }
    setBusy(true);
    try {
      const res = editing.id ? await updateHemma(editing.id, body) : await createHemma({ ...body, halaqa: halaqaId });
      toast(res.message);
      setEditing(null);
      data.reload();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const publish = async (hemma) => {
    const ok = await confirm({
      title: `نشر ${hemma.title}`,
      description: `هتنزل بطاقة في غرفة الحلقة بالمطلوب من كل طالب (${hemma.items.length})، وكل ولي أمر هيوصله إشعار بمهمة ابنه.`,
      confirmLabel: 'انشر', tone: 'primary',
    });
    if (!ok) return;
    try {
      const res = await publishHemma(hemma._id);
      toast(res.message);
      data.reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const cancel = async (hemma) => {
    if (!(await confirm({ title: 'إلغاء المسودة', description: 'المسودة هتتلغي ومش هتتنشر.', confirmLabel: 'إلغاء المسودة', tone: 'danger' }))) return;
    try {
      await cancelHemma(hemma._id);
      data.reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <Card title="يوم الهمة" action={canWrite && !editing && (
      <button type="button" className={admin.secondaryButton} onClick={startNew}><Plus size={16} aria-hidden="true" />يوم همة جديد</button>
    )}>
      {editing ? (
        <div className={s.hemmaEditor}>
          <div className={edu.row}>
            <label className={s.hemmaField}>اليوم
              <input className={edu.input} type="date" value={editing.day} min={todayDay()} disabled={editing.status !== 'draft'} onChange={(e) => setEditing({ ...editing, day: e.target.value })} />
            </label>
            <label className={s.hemmaField}>العنوان
              <input className={edu.input} value={editing.title} maxLength={80} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </label>
          </div>
          <label className={s.hemmaField}>ملاحظة للأهالي (اختياري)
            <input className={edu.input} value={editing.note} maxLength={300} placeholder="مثلًا: التسميع بعد صلاة الجمعة في المسجد" onChange={(e) => setEditing({ ...editing, note: e.target.value })} />
          </label>
          <p className={s.muted}>المطلوب متعبي من واجبات كل طالب المفتوحة. عدّله زي ما تحب، واللي تسيبه فاضي مش هيدخل.</p>
          <ul className={s.hemmaRows}>
            {editing.rows.map((row, index) => (
              <li key={row.student}>
                <strong>{row.name}</strong>
                <input className={edu.input} value={row.task} maxLength={200} placeholder="المطلوب يوم الهمة" aria-label={`المطلوب من ${row.name}`} onChange={(e) => setRow(index, { task: e.target.value })} />
                {editing.status === 'published' && (
                  <select className={edu.input} value={row.result} aria-label={`نتيجة ${row.name}`} onChange={(e) => setRow(index, { result: e.target.value })}>
                    {RESULTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                )}
              </li>
            ))}
          </ul>
          <div className={edu.row}>
            <button type="button" className={admin.primaryButton} onClick={save} disabled={busy}>{busy ? 'جاري الحفظ…' : editing.id ? 'حفظ التعديلات' : 'حفظ كمسودة'}</button>
            <button type="button" className={admin.secondaryButton} onClick={() => setEditing(null)}>رجوع</button>
          </div>
        </div>
      ) : !items.length ? (
        <EmptyState icon={Flame}>مفيش أيام همة للحلقة لسه.{canWrite ? ' اضغط «يوم همة جديد» واكتب المطلوب من كل طالب.' : ''}</EmptyState>
      ) : (
        <ul className={edu.list}>
          {items.map((hemma) => {
            const [label, tone] = STATUS[hemma.status] || ['', 'neutral'];
            const results = hemma.items.filter((i) => i.result === 'done').length;
            return (
              <li key={hemma._id} className={s.hemmaItem}>
                <span className={edu.itemMain}>
                  <strong>{hemma.title} · {formatDay(hemma.day)}</strong>
                  <small>{hemma.items.length} طالب{hemma.status === 'published' && hemma.items.some((i) => i.result) ? ` · أنجز ${results}` : ''}</small>
                </span>
                <Badge tone={tone}>{label}</Badge>
                {canWrite && (
                  <span className={edu.row}>
                    <button type="button" className={admin.secondaryButton} onClick={() => startEdit(hemma)}>{hemma.status === 'published' ? 'النتائج والتعديل' : 'تعديل'}</button>
                    {hemma.status === 'draft' && <button type="button" className={admin.primaryButton} onClick={() => publish(hemma)}><Send size={15} aria-hidden="true" />انشر</button>}
                    {hemma.status === 'draft' && <button type="button" className={s.toggleLink} onClick={() => cancel(hemma)}>إلغاء</button>}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
