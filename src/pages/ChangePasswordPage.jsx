import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PasswordField from '../components/ui/PasswordField.jsx';
import Button from '../components/ui/Button.jsx';
import Notice from '../components/ui/Notice.jsx';
import TopBar from '../components/layout/TopBar.jsx';
import Footer from '../components/layout/Footer.jsx';
import BrandPanel from '../components/layout/BrandPanel.jsx';
import { changePassword, logout, mustChangePassword } from '../services/api.js';
import styles from './LoginPage.module.css';
import { nextFromSearch } from '../utils/safeNext.js';

const MIN_LENGTH = 8;

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // إلزامي: كلمة مؤقتة صادرة من الإدارة. اختياري: المستخدم عايز يغيّر كلمته بنفسه.
  const [required] = useState(mustChangePassword);
  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
    setNotice('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!values.currentPassword) return setNotice(required ? 'أدخل كلمة المرور المؤقتة.' : 'أدخل كلمة المرور الحالية.');
    if (values.newPassword.length < MIN_LENGTH) return setNotice(`كلمة المرور الجديدة يجب ألا تقل عن ${MIN_LENGTH} أحرف.`);
    if (values.newPassword !== values.confirmPassword) return setNotice('تأكيد كلمة المرور غير مطابق.');

    try {
      setLoading(true);
      await changePassword(values.currentPassword, values.newPassword);
      // العودة للوجهة الأصلية (إشعار/رابط) إن كانت مسارًا داخليًا آمنًا، وإلا الرئيسية
      navigate(nextFromSearch(location.search) || '/dashboard', { replace: true, state: { passwordChanged: true } });
    } catch (error) {
      // المدخلات تفضل كما هي علشان المستخدم يصحح بس الخطأ
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className={styles.page}>
      <TopBar />
      <main className={styles.main}>
        <div className={styles.card}>
          <section className={styles.formSide}>
            <header className={styles.header}>
              <h1 className={styles.title}>{required ? 'اختر كلمة مرور جديدة' : 'تغيير كلمة المرور'}</h1>
              <p className={styles.subtitle}>
                {required
                  ? 'كلمة المرور الحالية مؤقتة. اختر كلمة مرور خاصة بك لتتمكن من الدخول.'
                  : 'أدخل كلمة المرور الحالية ثم اختر كلمة مرور جديدة.'}
              </p>
            </header>
            <form className={styles.form} onSubmit={submit} noValidate>
              <PasswordField
                label={required ? 'كلمة المرور المؤقتة' : 'كلمة المرور الحالية'}
                name="currentPassword"
                value={values.currentPassword}
                onChange={update}
                autoComplete="current-password"
              />
              <PasswordField
                label="كلمة المرور الجديدة"
                name="newPassword"
                value={values.newPassword}
                onChange={update}
                autoComplete="new-password"
                hint={`${MIN_LENGTH} أحرف أو أرقام على الأقل`}
              />
              <PasswordField label="تأكيد كلمة المرور" name="confirmPassword" value={values.confirmPassword} onChange={update} autoComplete="new-password" />
              <Button type="submit" icon={ArrowLeft} disabled={loading}>
                {loading ? 'جاري الحفظ...' : 'حفظ كلمة المرور'}
              </Button>
              {notice && <p className={styles.status} role="alert">{notice}</p>}
              {required ? (
                <button type="button" className={styles.skipButton} onClick={signOut} disabled={loading}>
                  تسجيل الخروج
                </button>
              ) : (
                <button type="button" className={styles.skipButton} onClick={() => navigate(-1)} disabled={loading}>
                  رجوع
                </button>
              )}
            </form>
            {required && (
              <div className={styles.noticeWrap}>
                <Notice title="تنبيه:">لحماية بيانات الأبناء، لا يمكن استخدام المنصة بكلمة المرور المؤقتة. لا تشارك كلمة المرور مع أحد.</Notice>
              </div>
            )}
          </section>
          <BrandPanel />
        </div>
      </main>
      <Footer />
    </div>
  );
}
