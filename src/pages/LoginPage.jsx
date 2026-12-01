import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, ArrowLeft } from 'lucide-react';
import TextField from '../components/ui/TextField.jsx';
import PasswordField from '../components/ui/PasswordField.jsx';
import Button from '../components/ui/Button.jsx';
import Notice from '../components/ui/Notice.jsx';
import TopBar from '../components/layout/TopBar.jsx';
import Footer from '../components/layout/Footer.jsx';
import BrandPanel from '../components/layout/BrandPanel.jsx';
import styles from './LoginPage.module.css';
import { clearSession, login, saveSession } from '../services/api.js';

function validate({ username, password }) {
  const errors = {};
  if (!username.trim()) errors.username = 'من فضلك أدخل رقم الهاتف.';
  if (!password) errors.password = 'من فضلك أدخل كلمة المرور.';
  return errors;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState({ username: '', password: '' });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
    setNotice('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (found.username) return usernameRef.current?.focus();
    if (found.password) return passwordRef.current?.focus();

    try {
      setLoading(true);
      const data = await login(values.username.trim(), values.password);
      saveSession(data);
      if (!['parent', 'admin'].includes(data.user.role)) {
        clearSession();
        setNotice('لوحة المعلم قيد التجهيز وستتاح قريبًا. المتاح حاليًا: لوحة ولي الأمر ولوحة الإدارة.');
        return;
      }
      navigate(data.user.mustChangePassword ? '/change-password' : '/dashboard', { replace: true });
    } catch (error) {
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <TopBar />

      <main className={styles.main}>
        <div className={styles.card}>
          <section className={styles.formSide}>
            <header className={styles.header}>
              <h1 className={styles.title}>أهلاً بك في مركز واعد</h1>
              <p className={styles.subtitle}>سجّل دخولك برقم هاتفك لمتابعة الحلقات والطلاب والتقارير.</p>
            </header>

            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              <TextField
                ref={usernameRef}
                label="رقم الهاتف"
                icon={User}
                name="username"
                value={values.username}
                onChange={handleChange}
                error={errors.username}
                placeholder="أدخل رقم الهاتف"
                autoComplete="tel"
              />

              <PasswordField
                ref={passwordRef}
                label="كلمة المرور"
                name="password"
                value={values.password}
                onChange={handleChange}
                error={errors.password}
                placeholder="••••••••"
                autoComplete="current-password"
                labelExtra={
                  <a href="#" className={styles.forgot}>
                    نسيت كلمة المرور؟
                  </a>
                }
              />

              <Button type="submit" icon={ArrowLeft} disabled={loading}>
                {loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
              </Button>

              {notice && (
                <p className={styles.status} role="status">
                  {notice}
                </p>
              )}
            </form>

            <div className={styles.noticeWrap}>
              <Notice title="تنبيه:">
                بيانات الدخول يتم توفيرها من إدارة المركز لكل مستخدم (أولياء الأمور
                والمعلمين والإدارة). في حال وجود أي استفسار، يُرجى التواصل مع إدارة
                المركز أو الدعم الفني.
              </Notice>
            </div>
          </section>

          <BrandPanel />
        </div>
      </main>

      <Footer />
    </div>
  );
}
