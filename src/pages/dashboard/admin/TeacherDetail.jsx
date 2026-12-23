import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, GraduationCap, KeyRound, Pencil, X } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import {
  getUser, listHalaqas, listUsers, resetUserPassword, setSupervisedHalaqas, transferHalaqas, updateUser,
} from '../../../services/api.js';
import { relativeDay } from '../../../utils/education.js';
import { CredentialsNotice, FormFields } from './shared.jsx';
import { ACTIVE_OPTIONS, GENDER_LABELS, GENDER_OPTIONS, useLoader } from './helpers.js';
import styles from '../AdminDirectoryPage.module.css';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';

// ملف المعلم أو المشرف (role)
export default function TeacherDetail({ id, role = 'teacher' }) {
  const { confirm } = useDialogs();
  const isSupervisor = role === 'supervisor';
  const section = isSupervisor ? 'supervisors' : 'teachers';
  const navigate = useNavigate();
  const { data: teacher, loading, error, setData, reload } = useLoader(() => getUser(id), [id]);
  const [editing, setEditing] = useState(false);
  const [credentials, setCredentials] = useState(null);
  const [actionError, setActionError] = useState('');

  const back = (
    <button type="button" className={styles.backButton} onClick={() => navigate(`/dashboard/admin/${section}`)}>
      <ArrowRight size={17} />{isSupervisor ? 'العودة إلى إدارة المشرفين' : 'العودة إلى إدارة المعلمين'}
    </button>
  );

  if (loading && !teacher) return <div className={styles.detailPage}>{back}<Card><EmptyState>جاري التحميل...</EmptyState></Card></div>;
  if (error || !teacher || teacher.role !== role) {
    return <div className={styles.detailPage}>{back}<Card><EmptyState icon={GraduationCap}>{error || (isSupervisor ? 'المشرف غير موجود.' : 'المعلم غير موجود.')}</EmptyState></Card></div>;
  }

  const resetPassword = async () => {
    if (!(await confirm({ title: 'كلمة سر مؤقتة جديدة؟', description: `إنشاء كلمة سر مؤقتة جديدة لـ ${teacher.name}؟ كلمة السر الحالية ستتوقف.`, confirmLabel: 'إنشاء كلمة السر' }))) return;
    try {
      setActionError('');
      setCredentials(await resetUserPassword(teacher._id));
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  };

  return (
    <div className={styles.detailPage}>
      {back}
      <CredentialsNotice credentials={credentials} onDismiss={() => setCredentials(null)} />
      <Card>
        <div className={styles.detailHead}>
          <span className={styles.icon}><GraduationCap size={23} /></span>
          <div><p className={styles.eyebrow}>{isSupervisor ? 'ملف المشرف' : 'ملف المعلم'}</p><h2>{teacher.name}</h2></div>
          <Badge tone={teacher.active ? 'success' : 'neutral'}>{teacher.active ? 'نشط' : 'متوقف'}</Badge>
        </div>

        {editing ? (
          <div style={{ marginTop: 16 }}>
            <FormFields
              fields={[
                { name: 'name', label: 'الاسم', required: true },
                { name: 'phone', label: 'رقم الهاتف', required: true, dir: 'ltr', inputMode: 'tel' },
                { name: 'gender', label: 'النوع', type: 'select', options: GENDER_OPTIONS },
                { name: 'active', label: 'الحالة', type: 'select', required: true, options: ACTIVE_OPTIONS },
              ]}
              initialValues={{ name: teacher.name, phone: teacher.phone, gender: teacher.gender ?? '', active: String(teacher.active) }}
              onCancel={() => setEditing(false)}
              onSubmit={async (values) => {
                const updated = await updateUser(teacher._id, {
                  ...values,
                  gender: values.gender || undefined,
                  active: values.active === 'true',
                });
                setData({ ...teacher, ...updated });
                setEditing(false);
              }}
            />
          </div>
        ) : (
          <>
            <dl className={styles.details}>
              <div><dt>رقم الدخول</dt><dd dir="ltr" style={{ textAlign: 'start' }}>{teacher.phone}</dd></div>
              <div><dt>النوع</dt><dd>{GENDER_LABELS[teacher.gender] ?? '—'}</dd></div>
              <div><dt>عدد الطلاب</dt><dd>{teacher.studentsCount ?? 0} طالب</dd></div>
              <div><dt>كلمة السر</dt><dd>{teacher.mustChangePassword ? 'مؤقتة (لم تُغيّر بعد)' : 'تم تغييرها'}</dd></div>
              {!isSupervisor && (
                <div className={styles.full}>
                  <dt>النشاط (من الجلسات المسجلة)</dt>
                  <dd>{teacher.sessionsLast30 ? `${teacher.sessionsLast30} جلسة خلال آخر 30 يومًا` : 'لم يسجّل جلسات خلال آخر 30 يومًا'}
                    {teacher.lastSessionDate ? ` · آخر جلسة ${relativeDay(new Date(teacher.lastSessionDate).toISOString().slice(0, 10))}` : ''}</dd>
                </div>
              )}
              <div className={styles.full}>
                <dt>{isSupervisor ? 'الحلقات التي يشرف عليها' : 'الحلقات المسندة'}</dt>
                <dd>
                  {teacher.halaqas?.length ? (
                    <span className={styles.chips}>
                      {teacher.halaqas.map((h) => (
                        <span key={h._id} className={styles.chip}>
                          <Link to={`/dashboard/admin/circles/${h._id}`}>{h.name}</Link>
                          {isSupervisor && (
                            <button type="button" className={styles.linkButton} aria-label={`إزالة إشراف ${h.name}`}
                              onClick={async () => {
                                if (!(await confirm({ title: 'إزالة الإشراف؟', description: `إزالة إشراف ${teacher.name} على ${h.name}؟ سيُلغى وصوله فورًا.`, confirmLabel: 'إزالة الإشراف' }))) return;
                                try { await setSupervisedHalaqas(teacher._id, { remove: [h._id] }); reload(); } catch (err) { setActionError(err.message); }
                              }}>
                              <X size={14} aria-hidden="true" />
                            </button>
                          )}
                        </span>
                      ))}
                    </span>
                  ) : 'لا توجد حلقات'}
                </dd>
              </div>
            </dl>
            {actionError && <p className={styles.formError} role="alert">{actionError}</p>}
            <div className={styles.rowActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setEditing(true)}><Pencil size={16} />تعديل البيانات</button>
              <button type="button" className={styles.secondaryButton} onClick={resetPassword}><KeyRound size={16} />كلمة سر مؤقتة جديدة</button>
            </div>
          </>
        )}
      </Card>
      {teacher.active && <PermissionsCard user={teacher} onSaved={(user) => setData({ ...teacher, permissions: user.permissions })} />}
      {isSupervisor
        ? <SuperviseHalaqas supervisor={teacher} onChanged={reload} />
        : <TransferHalaqas teacher={teacher} onChanged={reload} />}
    </div>
  );
}

const PERMISSION_OPTIONS = [
  ['finance', 'الماليات', 'الاشتراكات والدفعات والمصروفات ومستحقات الطاقم والتقارير المالية'],
  ['student_affairs', 'شؤون الطلاب', 'التكريم (فارس الحلقة والشهر) وإدارة المبادرات ومراجعة المشاركات'],
  ['site_content', 'الموقع العام', 'محتوى الموقع العام وطلبات الانضمام'],
  ['analytics', 'تحليلات المركز', 'عرض مؤشرات المركز كاملًا بدل حلقاته فقط (لا تشمل الماليات)'],
  ['automation', 'الأتمتة', 'إنشاء قواعد الأتمتة وتفعيلها ومتابعة سجل تنفيذها'],
];

// صلاحيات محددة إضافية (بدل منح صلاحيات الإدارة الكاملة) — تُطبق فعليًا في الـbackend وتُسجل في سجل العمليات
function PermissionsCard({ user, onSaved }) {
  const { toast } = useDialogs();
  const [selected, setSelected] = useState(() => new Set(user.permissions || []));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changed = [...selected].sort().join() !== [...(user.permissions || [])].sort().join();
  const save = async () => {
    setBusy(true); setError('');
    try {
      onSaved(await updateUser(user._id || user.id, { permissions: [...selected] }));
      toast('تم حفظ الصلاحيات');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Card title="صلاحيات إضافية">
      <div className={styles.form}>
        {PERMISSION_OPTIONS.map(([key, label, hint]) => (
          <label key={key} className={styles.checkRow}>
            <input type="checkbox" checked={selected.has(key)} onChange={(e) => setSelected((current) => {
              const next = new Set(current);
              if (e.target.checked) next.add(key); else next.delete(key);
              return next;
            })} />
            <span><strong>{label}</strong><small>{hint}</small></span>
          </label>
        ))}
        {error && <p className={styles.formError} role="alert">{error}</p>}
        <div className={styles.rowActions}>
          <button type="button" className={styles.primaryButton} onClick={save} disabled={busy || !changed}>{busy ? 'جاري الحفظ...' : 'حفظ الصلاحيات'}</button>
        </div>
      </div>
    </Card>
  );
}

// نقل مسؤولية حلقات المعلم لمعلم آخر (التاريخ يبقى منسوبًا لمن سجّله)
function TransferHalaqas({ teacher, onChanged }) {
  const { confirm } = useDialogs();
  const teachers = useLoader(() => listUsers({ role: 'teacher', active: 'true' }), []);
  const [target, setTarget] = useState('');
  const [chosen, setChosen] = useState([]);
  const [state, setState] = useState({ busy: false, error: '', message: '' });
  const halaqas = teacher.halaqas ?? [];
  if (!halaqas.length) return null;
  const submit = async () => {
    const list = chosen.length ? chosen : halaqas.map((h) => h._id);
    const name = (teachers.data ?? []).find((t) => t._id === target)?.name;
    if (!(await confirm({ title: 'نقل الحلقات؟', description: `نقل ${list.length} حلقة إلى ${name}؟ سيفقد ${teacher.name} الوصول لها فورًا.`, confirmLabel: 'نقل الحلقات' }))) return;
    try {
      setState({ busy: true, error: '', message: '' });
      const result = await transferHalaqas(teacher._id, { toTeacher: target, halaqas: list });
      setState({ busy: false, error: '', message: result.message });
      setChosen([]);
      onChanged();
    } catch (err) {
      setState({ busy: false, error: err.message, message: '' });
    }
  };
  return (
    <Card title="نقل مسؤولية الحلقات">
      <p className={styles.hintText}>اختر الحلقات (أو اتركها لنقل الكل) والمعلم الجديد. الجلسات السابقة تبقى منسوبة لمن سجّلها.</p>
      <span className={styles.chips}>
        {halaqas.map((h) => {
          const on = chosen.includes(h._id);
          return (
            <button key={h._id} type="button" className={`${styles.dayChip} ${on ? styles.dayChipOn : ''}`} aria-pressed={on}
              onClick={() => setChosen(on ? chosen.filter((x) => x !== h._id) : [...chosen, h._id])}>{h.name}</button>
          );
        })}
      </span>
      <div className={styles.inlineForm} style={{ marginTop: 12 }}>
        <label>
          المعلم الجديد
          <Select value={target} onChange={(event) => setTarget(event.target.value)}>
            <option value="">اختر المعلم...</option>
            {(teachers.data ?? []).filter((t) => t._id !== teacher._id).map((t) => <option key={t._id} value={t._id}>{t.name} ({t.studentsCount} طالب)</option>)}
          </Select>
        </label>
        <button type="button" className={styles.primaryButton} onClick={submit} disabled={!target || state.busy}>
          {state.busy ? 'جاري النقل...' : `نقل ${chosen.length || halaqas.length} حلقة`}
        </button>
      </div>
      {state.error && <p className={styles.formError} role="alert">{state.error}</p>}
      {state.message && <p className={styles.bulkResult} role="status">{state.message}</p>}
      <div className={styles.rowActions}>
        <Link className={styles.viewLink} to={`/dashboard/reports?kind=admin&teacher=${teacher._id}`}><BarChart3 size={15} />تقرير حلقات المعلم</Link>
      </div>
    </Card>
  );
}

// إضافة حلقات لإشراف المشرف (الإزالة من شرائح الحلقات أعلاه)
function SuperviseHalaqas({ supervisor, onChanged }) {
  const halaqas = useLoader(() => listHalaqas({ active: 'true' }), []);
  const [chosen, setChosen] = useState([]);
  const [state, setState] = useState({ busy: false, error: '', message: '' });
  const mine = new Set((supervisor.halaqas ?? []).map((h) => h._id));
  const available = (halaqas.data ?? []).filter((h) => !mine.has(h._id));
  const submit = async () => {
    try {
      setState({ busy: true, error: '', message: '' });
      const result = await setSupervisedHalaqas(supervisor._id, { add: chosen });
      setState({ busy: false, error: '', message: result.message });
      setChosen([]);
      onChanged();
    } catch (err) {
      setState({ busy: false, error: err.message, message: '' });
    }
  };
  return (
    <Card title="إضافة حلقات للإشراف">
      {available.length ? (
        <>
          <span className={styles.chips}>
            {available.map((h) => {
              const on = chosen.includes(h._id);
              return (
                <button key={h._id} type="button" className={`${styles.dayChip} ${on ? styles.dayChipOn : ''}`} aria-pressed={on}
                  onClick={() => setChosen(on ? chosen.filter((x) => x !== h._id) : [...chosen, h._id])}>
                  {h.name}{h.supervisor ? ` (مع ${h.supervisor.name})` : ''}
                </button>
              );
            })}
          </span>
          <div className={styles.rowActions}>
            <button type="button" className={styles.primaryButton} onClick={submit} disabled={!chosen.length || state.busy}>
              {state.busy ? 'جاري الحفظ...' : `إضافة ${chosen.length || ''} حلقة`}
            </button>
          </div>
          <p className={styles.hintText}>الحلقة لها مشرف واحد؛ اختيار حلقة لها مشرف آخر ينقل الإشراف لهذا المشرف.</p>
        </>
      ) : <EmptyState>كل الحلقات النشطة تحت إشراف هذا المشرف.</EmptyState>}
      {state.error && <p className={styles.formError} role="alert">{state.error}</p>}
      {state.message && <p className={styles.bulkResult} role="status">{state.message}</p>}
    </Card>
  );
}
