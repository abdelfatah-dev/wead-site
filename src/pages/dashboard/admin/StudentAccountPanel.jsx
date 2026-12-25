import { useState } from 'react';
import { KeyRound, Power, UserPlus } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { getStudentAccount, issueStudentAccount, setStudentAccountStatus } from '../../../services/api.js';
import { CredentialsNotice } from './shared.jsx';
import { useLoader } from './helpers.js';
import styles from '../AdminDirectoryPage.module.css';
import Loader from '../../../components/ui/Loader.jsx';

// حساب دخول الطالب: تنشئه الإدارة فقط (لا تسجيل ذاتي للأطفال). الدخول بكود الطالب وكلمة مرور مؤقتة.
export default function StudentAccountPanel({ student }) {
  const { data, error, setData } = useLoader(() => getStudentAccount(student._id), [student._id]);
  const [credentials, setCredentials] = useState(null);
  const [state, setState] = useState({ busy: false, error: '', message: '' });

  const run = async (action, after) => {
    setState({ busy: true, error: '', message: '' });
    try {
      const result = await action();
      after(result);
      setState({ busy: false, error: '', message: result.message });
    } catch (err) {
      setState({ busy: false, error: err.message, message: '' });
    }
  };
  const issue = () => run(() => issueStudentAccount(student._id), (result) => {
    setData(result.data.account);
    setCredentials({ name: student.fullName, phone: result.data.credentials.login, temporaryPassword: result.data.credentials.password });
  });
  const toggle = () => run(() => setStudentAccountStatus(student._id, !data.active), (result) => setData(result.data));

  return (
    <Card title="حساب الطالب على المنصة">
      {error ? <p className={styles.formError}>{error}</p> : !data ? <Loader /> : data.exists ? (
        <div className={styles.details}>
          <p>كود الدخول: <strong dir="ltr">{data.login}</strong>{' '}
            <Badge tone={data.active ? 'success' : 'neutral'}>{data.active ? 'مفعل' : 'موقوف'}</Badge>{' '}
            {data.passwordChangeRequired && <Badge tone="warning">لم يغيّر كلمة المرور المؤقتة</Badge>}
          </p>
          <p className={styles.hintText}>يرى الطالب واجباته وتقدمه فقط، ولا يستطيع تعديل أي سجل.</p>
          <div className={styles.formActions} style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
            <button type="button" className={styles.secondaryButton} onClick={issue} disabled={state.busy}><KeyRound size={16} />كلمة مرور مؤقتة جديدة</button>
            <button type="button" className={styles.secondaryButton} onClick={toggle} disabled={state.busy}><Power size={16} />{data.active ? 'إيقاف الحساب' : 'تفعيل الحساب'}</button>
          </div>
        </div>
      ) : (
        <div className={styles.details}>
          <p className={styles.hintText}>لا يوجد حساب لهذا الطالب. أنشئه فقط إذا كان عمر الطالب مناسبًا وبعلم ولي الأمر؛ سيرى واجباته وتقدمه فقط.</p>
          <button type="button" className={styles.primaryButton} onClick={issue} disabled={state.busy || !student.active}><UserPlus size={16} />إنشاء حساب للطالب</button>
        </div>
      )}
      {state.error && <p className={styles.formError} role="alert">{state.error}</p>}
      <CredentialsNotice credentials={credentials} onDismiss={() => setCredentials(null)} />
    </Card>
  );
}
