import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, UserRound } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { getUser, resetUserPassword } from '../../../services/api.js';
import { CredentialsNotice } from './shared.jsx';
import { useLoader } from './helpers.js';
import styles from '../AdminDirectoryPage.module.css';

// بيانات ولي الأمر داخل ملف الطالب + استعادة الدخول بكلمة مرور مؤقتة
export default function ParentPanel({ parentId, currentStudentId }) {
  const { data: parent, loading, error, reload } = useLoader(() => getUser(parentId), [parentId]);
  const [credentials, setCredentials] = useState(null);
  const [actionError, setActionError] = useState('');
  const [resetting, setResetting] = useState(false);

  if (loading && !parent) return <Card title="ولي الأمر"><EmptyState>جاري التحميل...</EmptyState></Card>;
  if (error || !parent) return <Card title="ولي الأمر"><EmptyState icon={UserRound}>{error || 'تعذر تحميل بيانات ولي الأمر.'}</EmptyState></Card>;

  const resetPassword = async () => {
    const confirmed = window.confirm(
      `إصدار كلمة مرور مؤقتة جديدة لـ ${parent.name}؟\nستتوقف كلمة المرور الحالية ويُسجَّل خروجه من كل الأجهزة.`,
    );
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
      <dl className={styles.details}>
        <div><dt>الاسم</dt><dd>{parent.name}</dd></div>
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
        <button type="button" className={styles.secondaryButton} onClick={resetPassword} disabled={resetting}>
          <KeyRound size={16} />{resetting ? 'جاري الإصدار...' : 'كلمة مرور مؤقتة جديدة'}
        </button>
      </div>
    </Card>
  );
}
