import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, BookOpenCheck, Eye, Pencil, Plus } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getHalaqa, listStudentsPage, listUsers, updateHalaqa } from '../../../services/api.js';
import BulkDialog from './BulkDialog.jsx';
import { formatAge, formatDate, formatJuz } from '../../../utils/format.js';
import { selectableRow } from '../../../utils/rowSelect.js';
import PickRow, { PickList } from '../../../components/ui/PickRow.jsx';
import { DELIVERY_OPTIONS, assertOnlineSchedule, deliveryLabel, isOnline, scheduleText } from '../../../utils/education.js';
import OnlineHalaqa from '../live/OnlineHalaqa.jsx';
import { FormFields } from './shared.jsx';
import { useLoader } from './helpers.js';
import styles from '../AdminDirectoryPage.module.css';
import Loader from '../../../components/ui/Loader.jsx';

function EditCircleForm({ halaqa, onSaved, onCancel }) {
  const teachers = useLoader(() => listUsers({ role: 'teacher' }), []);
  const supervisors = useLoader(() => listUsers({ role: 'supervisor' }), []);
  return (
    <FormFields
      fields={[
        { name: 'name', label: 'اسم الحلقة', required: true },
        { name: 'teacher', label: 'المعلم المسؤول', type: 'select', required: true, options: (teachers.data ?? []).map((t) => [t._id, t.active ? t.name : `${t.name} (متوقف)`]) },
        { name: 'deliveryMode', label: 'طريقة الحلقة', type: 'select', required: true, options: DELIVERY_OPTIONS, hint: 'الأونلاين والمختلط ميعادهم بيتجهز لوحده في WAED Live حسب الأيام ووقت البداية.' },
        { name: 'days', label: 'أيام الحلقة', type: 'days', full: true },
        { name: 'startTime', label: 'وقت البداية', type: 'time' },
        { name: 'supervisor', label: 'المشرف', type: 'select', placeholder: 'بدون مشرف', options: (supervisors.data ?? []).map((t) => [t._id, t.active ? t.name : `${t.name} (متوقف)`]) },
        { name: 'location', label: 'المكان' },
        { name: 'active', label: 'الحالة', type: 'select', required: true, options: [['true', 'نشطة'], ['false', 'متوقفة']] },
      ]}
      initialValues={{
        name: halaqa.name,
        teacher: halaqa.teacher?._id ?? '',
        // الأيام المستنتجة من نص المواعيد القديم تظهر مختارة لتأكيدها
        days: halaqa.effectiveDays ?? [],
        startTime: halaqa.startTime ?? '',
        supervisor: halaqa.supervisor?._id ?? '',
        deliveryMode: halaqa.deliveryMode ?? 'in_person',
        location: halaqa.location ?? '',
        active: String(halaqa.active),
      }}
      onCancel={onCancel}
      onSubmit={async (values) => {
        assertOnlineSchedule(values);
        await updateHalaqa(halaqa._id, {
          ...values,
          days: values.days || [],
          startTime: values.startTime || null,
          supervisor: values.supervisor || null,
          active: values.active === 'true',
        });
        onSaved();
      }}
    />
  );
}

export default function CircleDetail({ id }) {
  const navigate = useNavigate();
  const { data: halaqa, loading, error, reload } = useLoader(() => getHalaqa(id), [id]);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState([]);
  const [bulk, setBulk] = useState(null);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState('');

  const back = (
    <button type="button" className={styles.backButton} onClick={() => navigate(-1)}>
      <ArrowRight size={17} />العودة إلى إدارة الحلقات
    </button>
  );

  if (loading && !halaqa) return <div className={styles.detailPage}>{back}<Card><EmptyState>جاري التحميل...</EmptyState></Card></div>;
  if (error || !halaqa) return <div className={styles.detailPage}>{back}<Card><EmptyState icon={BookOpenCheck}>{error || 'الحلقة غير موجودة.'}</EmptyState></Card></div>;

  const students = halaqa.students ?? [];
  const activeStudents = students.filter((s) => s.active);
  // تحذيرات الإسناد (لا تمنع العمل، لكنها تحتاج انتباه)
  const warnings = [];
  if (halaqa.teacher && halaqa.teacher.active === false) warnings.push(`حساب المعلم (${halaqa.teacher.name}) متوقف — انقل الحلقة لمعلم نشط.`);
  if (!halaqa.active && activeStudents.length) warnings.push(`الحلقة متوقفة وبها ${activeStudents.length} طالب نشط — انقلهم لحلقة أخرى.`);
  if (!(halaqa.effectiveDays ?? []).length) warnings.push('أيام الحلقة غير محددة — لن تظهر في "جلسات اليوم" ولن تُحسب الجلسات الناقصة.');
  const info = !halaqa.supervisor ? 'الحلقة بدون مشرف.' : null;
  const toggle = (sid) => setSelected((list) => (list.includes(sid) ? list.filter((x) => x !== sid) : [...list, sid]));

  return (
    <div className={styles.detailPage}>
      {back}
      {message && <p className={styles.bulkResult} role="status">{message}</p>}
      <Card>
        <div className={styles.detailHead}>
          <span className={styles.icon}><BookOpenCheck size={23} /></span>
          <div><p className={styles.eyebrow}>ملف الحلقة</p><h2>{halaqa.name}</h2></div>
          {isOnline(halaqa) && <Badge tone="info">{deliveryLabel(halaqa)}</Badge>}
          <Badge tone={halaqa.active ? 'success' : 'neutral'}>{halaqa.active ? 'نشطة' : 'متوقفة'}</Badge>
        </div>
        {warnings.length > 0 && <div className={styles.warnBox} role="note">{warnings.map((w) => <span key={w}>{w}</span>)}</div>}
        {info && !editing && <div className={`${styles.warnBox} ${styles.infoBox}`}>{info}</div>}

        {editing ? (
          <div style={{ marginTop: 16 }}>
            <EditCircleForm halaqa={halaqa} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); }} />
          </div>
        ) : (
          <>
            <dl className={styles.details}>
              <div>
                <dt>المعلم المسؤول</dt>
                <dd>{halaqa.teacher ? <Link to={`/dashboard/admin/teachers/${halaqa.teacher._id}`}>{halaqa.teacher.name}</Link> : '—'}</dd>
              </div>
              <div><dt>المشرف</dt><dd>{halaqa.supervisor ? <Link to={`/dashboard/admin/supervisors/${halaqa.supervisor._id}`}>{halaqa.supervisor.name}</Link> : 'بدون مشرف'}</dd></div>
              <div><dt>المواعيد</dt><dd>{scheduleText(halaqa)}</dd></div>
              <div><dt>طريقة الحلقة</dt><dd>{deliveryLabel(halaqa)}</dd></div>
              <div><dt>المكان</dt><dd>{halaqa.location || 'غير محدد'}</dd></div>
              <div><dt>آخر جلسة</dt><dd>{halaqa.lastReportDate ? formatDate(halaqa.lastReportDate) : 'لا يوجد'}</dd></div>
            </dl>
            <OnlineHalaqa halaqa={halaqa} />
            <div className={styles.rowActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setEditing(true)}><Pencil size={16} />تعديل (المعلم، المشرف، الجدول)</button>
              <Link className={styles.secondaryButton} to={`/dashboard/halaqas/${halaqa._id}`}><Eye size={16} />الجلسات</Link>
              <Link className={styles.secondaryButton} to={`/dashboard/reports?halaqa=${halaqa._id}`}><BarChart3 size={16} />تقرير الحلقة</Link>
            </div>
          </>
        )}
      </Card>

      <Card
        title={`طلاب الحلقة (${activeStudents.length} نشط)`}
        action={halaqa.active && <button type="button" className={styles.primaryButton} onClick={() => setAdding((v) => !v)}><Plus size={16} />إضافة طلاب</button>}
      >
        {adding && <AddStudents halaqaId={halaqa._id} onPick={(ids) => { setAdding(false); setSelected(ids); setBulk('add'); }} />}
        {students.length ? (
          <div className={`${styles.tableWrap} ${styles.responsive}`}>
            <table>
              <thead><tr><th className={styles.selectCell}><span className="srOnly">تحديد</span></th><th>الطالب</th><th>العمر</th><th>المحفوظ</th><th>المستوى</th><th>الحالة</th><th><span className="srOnly">تفاصيل</span></th></tr></thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s._id} {...selectableRow(selected.includes(s._id) && bulk !== 'add', () => toggle(s._id))}>
                    <td className={styles.selectCell} data-label=""><input type="checkbox" checked={selected.includes(s._id) && bulk !== 'add'} onChange={() => toggle(s._id)} aria-label={`تحديد ${s.fullName}`} /></td>
                    <td data-label="الطالب"><strong>{s.fullName}</strong></td>
                    <td data-label="العمر">{formatAge(s.age)}</td>
                    <td data-label="المحفوظ">{formatJuz(s.memorizedJuz)}</td>
                    <td data-label="المستوى">{s.level || '—'}</td>
                    <td data-label="الحالة"><Badge tone={s.active ? 'success' : 'neutral'}>{s.active ? 'نشط' : 'متوقف'}</Badge></td>
                    <td data-label=""><Link className={styles.viewLink} to={`/dashboard/admin/students/${s._id}`}><Eye size={16} />عرض</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState>لا يوجد طلاب في هذه الحلقة. استخدم "إضافة طلاب".</EmptyState>
        )}
      </Card>

      {selected.length > 0 && !bulk && (
        <div className={styles.bulkBar}>
          <strong>{selected.length} طالب محدد</strong>
          <div className={styles.bulkActions}>
            <button type="button" className={styles.primaryButton} onClick={() => setBulk('assign')}>نقل لحلقة أخرى</button>
            <button type="button" className={styles.secondaryButton} onClick={() => setBulk('unassign')}>إلغاء الإسناد</button>
            <button type="button" className={styles.secondaryButton} onClick={() => setSelected([])}>إلغاء التحديد</button>
          </div>
        </div>
      )}
      {bulk && (
        <BulkDialog
          action={bulk === 'add' ? 'assign' : bulk}
          ids={selected}
          defaultHalaqa={bulk === 'add' ? halaqa._id : ''}
          excludeHalaqa={bulk === 'assign' ? halaqa._id : null}
          onClose={() => { setBulk(null); setSelected([]); }}
          onDone={(result) => { setBulk(null); setSelected([]); setMessage(result.message); reload(); }}
        />
      )}
    </div>
  );
}

// اختيار طلاب غير موزعين (أو من حلقات أخرى بالبحث) لإضافتهم للحلقة
function AddStudents({ halaqaId, onPick }) {
  const [keyword, setKeyword] = useState('');
  const [onlyUnassigned, setOnlyUnassigned] = useState(true);
  const [picked, setPicked] = useState([]);
  const params = { keyword: keyword.trim() || undefined, halaqa: onlyUnassigned ? 'none' : undefined, active: 'true', limit: 50 };
  const { data, loading } = useLoader(() => listStudentsPage(params), [params.keyword, params.halaqa]);
  const list = (data?.data ?? []).filter((s) => s.halaqa?._id !== halaqaId);
  return (
    <div className={styles.warnBox} style={{ background: 'var(--color-field-bg)', color: 'var(--color-ink)' }}>
      <div className={styles.inlineForm}>
        <label>ابحث بالاسم<input value={keyword} onChange={(event) => setKeyword(event.target.value)} /></label>
        <label className={styles.statusFilter} style={{ flex: 'none', minWidth: 0 }}>
          <input type="checkbox" className={styles.checkbox} checked={onlyUnassigned} onChange={(event) => setOnlyUnassigned(event.target.checked)} />
          <span>غير الموزعين فقط</span>
        </label>
      </div>
      {loading && !data ? <Loader /> : list.length ? (
        <PickList label="الطلاب المتاحون للإضافة">
          {list.map((s) => (
            <PickRow key={s._id} checked={picked.includes(s._id)} title={s.fullName}
              meta={[s.age ? formatAge(s.age) : null, s.halaqa?.name ?? 'بدون حلقة'].filter(Boolean).join(' · ')}
              onChange={() => setPicked(picked.includes(s._id) ? picked.filter((x) => x !== s._id) : [...picked, s._id])} />
          ))}
        </PickList>
      ) : <p className={styles.hintText}>لا يوجد طلاب مطابقون.</p>}
      <div className={styles.formActions}>
        <button type="button" className={styles.primaryButton} disabled={!picked.length} onClick={() => onPick(picked)}>متابعة ({picked.length})</button>
      </div>
    </div>
  );
}
