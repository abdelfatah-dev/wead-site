import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Link2, Pencil, Plus, UserRound } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getUser, listStudentsPage, resetUserPassword, updateStudentRaw, updateUser } from '../../../services/api.js';
import { CredentialsNotice, FormFields } from './shared.jsx';
import { ACTIVE_OPTIONS, useLoader } from './helpers.js';
import styles from '../AdminDirectoryPage.module.css';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';

// ملف ولي الأمر: البيانات، الأبناء، ربط طالب موجود، إضافة ابن، واستعادة الدخول
export default function ParentDetail({ id }) {
  const { confirm } = useDialogs();
  const navigate = useNavigate();
  const { data: parent, loading, error, reload, setData } = useLoader(() => getUser(id), [id]);
  const [editing, setEditing] = useState(false);
  const [credentials, setCredentials] = useState(null);
  const [actionError, setActionError] = useState('');
  const [linking, setLinking] = useState(false);

  const back = (
    <button type="button" className={styles.backButton} onClick={() => navigate(-1)}>
      <ArrowRight size={17} />العودة إلى أولياء الأمور
    </button>
  );
  if (loading && !parent) return <div className={styles.detailPage}>{back}<Card><EmptyState>جاري التحميل...</EmptyState></Card></div>;
  if (error || !parent || parent.role !== 'parent') {
    return <div className={styles.detailPage}>{back}<Card><EmptyState icon={UserRound}>{error || 'ولي الأمر غير موجود.'}</EmptyState></Card></div>;
  }

  const reset = async () => {
    if (!(await confirm({ title: 'كلمة مرور مؤقتة جديدة؟', description: `إصدار كلمة مرور مؤقتة جديدة لـ ${parent.name}؟\nستتوقف كلمة المرور الحالية ويُسجَّل خروجه من كل الأجهزة.`, confirmLabel: 'إصدار كلمة المرور' }))) return;
    try {
      setActionError('');
      setCredentials(await resetUserPassword(parent._id));
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const children = parent.children ?? [];
  return (
    <div className={styles.detailPage}>
      {back}
      <CredentialsNotice credentials={credentials} onDismiss={() => setCredentials(null)} />
      <Card>
        <div className={styles.detailHead}>
          <span className={styles.icon}><UserRound size={23} /></span>
          <div><p className={styles.eyebrow}>ولي أمر</p><h2>{parent.name}</h2></div>
          <Badge tone={parent.active ? 'success' : 'neutral'}>{parent.active ? 'نشط' : 'متوقف'}</Badge>
        </div>
        {editing ? (
          <div style={{ marginTop: 16 }}>
            <FormFields
              fields={[
                { name: 'name', label: 'الاسم', required: true },
                { name: 'phone', label: 'رقم الهاتف (رقم الدخول)', required: true, dir: 'ltr', inputMode: 'tel' },
                { name: 'active', label: 'الحالة', type: 'select', required: true, options: ACTIVE_OPTIONS },
              ]}
              initialValues={{ name: parent.name, phone: parent.phone, active: String(parent.active) }}
              onCancel={() => setEditing(false)}
              onSubmit={async (values) => {
                const updated = await updateUser(parent._id, { ...values, active: values.active === 'true' });
                setData({ ...parent, ...updated });
                setEditing(false);
              }}
            />
          </div>
        ) : (
          <>
            <dl className={styles.details}>
              <div><dt>رقم الدخول</dt><dd dir="ltr" style={{ textAlign: 'start' }}>{parent.phone}</dd></div>
              <div><dt>كلمة المرور</dt><dd>{parent.mustChangePassword ? 'مؤقتة (لم يغيرها بعد)' : 'اختارها ولي الأمر'}</dd></div>
            </dl>
            {actionError && <p className={styles.formError} role="alert">{actionError}</p>}
            <div className={styles.rowActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setEditing(true)}><Pencil size={16} />تعديل البيانات</button>
              <button type="button" className={styles.secondaryButton} onClick={reset}><KeyRound size={16} />كلمة مرور مؤقتة جديدة</button>
            </div>
          </>
        )}
      </Card>

      <Card
        title={`الأبناء (${children.length})`}
        action={(
          <div className={styles.rowActions} style={{ marginTop: 0 }}>
            <button type="button" className={styles.secondaryButton} onClick={() => setLinking((v) => !v)}><Link2 size={16} />ربط طالب مسجل</button>
            <Link className={styles.primaryButton} to={`/dashboard/admin/students?new=1&parentPhone=${encodeURIComponent(parent.phone)}`}><Plus size={16} />إضافة ابن جديد</Link>
          </div>
        )}
      >
        {linking && <LinkStudent parent={parent} onLinked={() => { setLinking(false); reload(); }} />}
        {children.length ? (
          <ul className={styles.bulkList} style={{ maxHeight: 'none' }}>
            {children.map((child) => (
              <li key={child._id}>
                <span>
                  <Link to={`/dashboard/admin/students/${child._id}`}><strong>{child.fullName}</strong></Link>
                  <small>{child.halaqa?.name ?? 'بدون حلقة'} · {child.age} سنة</small>
                </span>
                <Badge tone={child.active ? 'success' : 'neutral'}>{child.active ? 'نشط' : 'متوقف'}</Badge>
              </li>
            ))}
          </ul>
        ) : <EmptyState>لا يوجد أبناء مرتبطون بهذا الحساب.</EmptyState>}
      </Card>
    </div>
  );
}

// البحث عن طالب مسجل وربطه بولي الأمر (تصحيح الربط الخاطئ أو إضافة أخ)
function LinkStudent({ parent, onLinked }) {
  const { confirm } = useDialogs();
  const [keyword, setKeyword] = useState('');
  const [results, setResults] = useState([]);
  const [state, setState] = useState({ busy: false, error: '' });

  useEffect(() => {
    if (keyword.trim().length < 2) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      listStudentsPage({ keyword: keyword.trim(), limit: 8 })
        .then((res) => active && setResults(res.data))
        .catch((err) => active && setState({ busy: false, error: err.message }));
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [keyword]);

  const link = async (student) => {
    const from = student.parent?.name;
    if (!(await confirm({ title: 'ربط الطالب بولي الأمر؟', description: `ربط ${student.fullName} بحساب ${parent.name}؟${from ? `\nسيتم فكه من حساب ${from}.` : ''}`, confirmLabel: 'ربط الطالب' }))) return;
    try {
      setState({ busy: true, error: '' });
      await updateStudentRaw(student._id, { parent: parent._id });
      onLinked();
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  return (
    <div className={styles.warnBox} style={{ background: 'var(--color-field-bg)', color: 'var(--color-ink)' }}>
      <label className={styles.field}>
        <span>ابحث باسم الطالب</span>
        <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="اكتب حرفين على الأقل" autoFocus />
      </label>
      {state.error && <p className={styles.formError} role="alert">{state.error}</p>}
      {keyword.trim().length >= 2 && (
        results.filter((s) => s.parent?._id !== parent._id).length ? (
          <ul className={styles.bulkList}>
            {results.filter((s) => s.parent?._id !== parent._id).map((student) => (
              <li key={student._id}>
                <span><strong>{student.fullName}</strong><small>ولي الأمر الحالي: {student.parent?.name ?? '—'} · {student.halaqa?.name ?? 'بدون حلقة'}</small></span>
                <button type="button" className={styles.secondaryButton} onClick={() => link(student)} disabled={state.busy}>ربط</button>
              </li>
            ))}
          </ul>
        ) : <p className={styles.hintText}>لا توجد نتائج.</p>
      )}
    </div>
  );
}
