import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, KeyRound, UserRound } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getUser, resetUserPassword, updateStudentRaw } from '../../../services/api.js';
import { CredentialsNotice, FormFields } from './shared.jsx';
import { useLoader } from './helpers.js';
import styles from '../AdminDirectoryPage.module.css';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';

// بيانات ولي الأمر داخل ملف الطالب + استعادة الدخول بكلمة مرور مؤقتة
export default function ParentPanel({ parentId, currentStudentId, onParentChanged }) {
  const { confirm } = useDialogs();
  const { data: parent, loading, error, reload } = useLoader(() => getUser(parentId), [parentId]);
  const [credentials, setCredentials] = useState(null);
  const [actionError, setActionError] = useState('');
  const [resetting, setResetting] = useState(false);
  const [changing, setChanging] = useState(false);

  if (loading && !parent) return <Card title="ولي الأمر"><EmptyState>جاري التحميل...</EmptyState></Card>;
  if (error || !parent) return <Card title="ولي الأمر"><EmptyState icon={UserRound}>{error || 'تعذر تحميل بيانات ولي الأمر.'}</EmptyState></Card>;

  const resetPassword = async () => {
    const confirmed = (await confirm({ title: 'كلمة مرور مؤقتة جديدة؟', description: `إصدار كلمة مرور مؤقتة جديدة لـ ${parent.name}؟\nستتوقف كلمة المرور الحالية ويُسجَّل خروجه من كل الأجهزة.`, confirmLabel: 'إصدار كلمة المرور' }));
    if (!confirmed) return;
    try {
      setResetting(true);
      setActionError('');
      setCredentials(await resetUserPassword(parent._id));
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setResetting(false);
    }
  };

  const children = parent.children ?? [];

  return (
    <Card title="ولي الأمر" action={!parent.active && <Badge tone="neutral">الحساب متوقف</Badge>}>
      <CredentialsNotice credentials={credentials} onDismiss={() => setCredentials(null)} />
      {changing && (
        <div className={styles.warnBox} style={{ background: 'var(--color-field-bg)', color: 'var(--color-ink)' }}>
          <p>اكتب رقم ولي الأمر الصحيح. لو الرقم مسجل سيُربط الطالب بحسابه، ولو جديد سيُنشأ حساب ولي أمر جديد.</p>
          <FormFields
            fields={[
              { name: 'parentPhone', label: 'رقم ولي الأمر', required: true, dir: 'ltr', inputMode: 'tel' },
              { name: 'parentName', label: 'اسم ولي الأمر', hint: 'مطلوب فقط لو ولي الأمر جديد.' },
            ]}
            submitLabel="تغيير ولي الأمر"
            onCancel={() => setChanging(false)}
            onSubmit={async (values) => {
              const result = await updateStudentRaw(currentStudentId, values);
              setChanging(false);
              // بيانات دخول ولي الأمر الجديد تُعرض في ملف الطالب (هذه اللوحة يُعاد إنشاؤها مع ولي الأمر الجديد)
              onParentChanged?.(result.data, result.parentCredentials);
            }}
          />
        </div>
      )}
      <dl className={styles.details}>
        <div><dt>الاسم</dt><dd><Link to={`/dashboard/admin/parents/${parent._id}`}>{parent.name}</Link></dd></div>
        <div><dt>رقم الدخول</dt><dd dir="ltr" style={{ textAlign: 'start' }}>{parent.phone}</dd></div>
        <div>
          <dt>كلمة المرور</dt>
          <dd>{parent.mustChangePassword ? 'مؤقتة (لم يغيرها بعد)' : 'اختارها ولي الأمر'}</dd>
        </div>
        <div className={styles.full}>
          <dt>الأبناء المرتبطون بالحساب</dt>
          <dd>
            {children.length ? (
              <span className={styles.chips}>
                {children.map((child) => (
                  child._id === currentStudentId
                    ? <span key={child._id} className={styles.chip}>{child.fullName}</span>
                    : <Link key={child._id} className={styles.chip} to={`/dashboard/admin/students/${child._id}`}>{child.fullName}</Link>
                ))}
              </span>
            ) : 'لا يوجد'}
          </dd>
        </div>
      </dl>
      {actionError && <p className={styles.formError} role="alert">{actionError}</p>}
      <div className={styles.rowActions}>
        <button type="button" className={styles.secondaryButton} onClick={() => setChanging((v) => !v)}>
          <ArrowLeftRight size={16} />تغيير ولي الأمر
        </button>
        <button type="button" className={styles.secondaryButton} onClick={resetPassword} disabled={resetting}>
          <KeyRound size={16} />{resetting ? 'جاري الإصدار...' : 'كلمة مرور مؤقتة جديدة'}
        </button>
      </div>
    </Card>
  );
}
