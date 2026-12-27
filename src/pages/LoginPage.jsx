import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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
import { syncPrefs } from '../services/prefs.js';
import { nextFromSearch, withNext } from '../utils/safeNext.js';

function validate({ username, password }) {
  const errors = {};
  if (!username.trim()) errors.username = 'من فضلك أدخل رقم الهاتف أو كود الطالب.';
  if (!password) errors.password = 'من فضلك أدخل كلمة المرور.';
  return errors;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ username: '', password: '' });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(
    location.state?.sessionExpired ? 'انتهت الجلسة، سجّل الدخول مرة أخرى.' : '',
  );
  const [showRecovery, setShowRecovery] = useState(false);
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
      // أدوار غير معروفة للواجهة لا تدخل (الحماية الفعلية في الـbackend)
      if (!['parent', 'admin', 'teacher', 'supervisor', 'student'].includes(data.user.role)) {
        clearSession();
        setNotice('هذا الحساب لا يملك بوابة في المنصة. تواصل مع إدارة المركز.');
        return;
      }
      syncPrefs();
      // العودة للوجهة الأصلية (إشعار/رابط) بعد التحقق أنها مسار داخلي آمن؛ الصلاحية تتحقق منها الصفحة نفسها عبر الـAPI
      // ولو كلمة المرور مؤقتة: الوجهة تنتقل مع صفحة التغيير وتُستعاد بعد نجاحه
      const next = nextFromSearch(location.search);
      navigate(data.user.passwordChangeRequired ? withNext('/change-password', next) : next || '/dashboard', { replace: true });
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
              <p className={styles.subtitle}>سجّل دخولك برقم هاتفك، أو بكود الطالب الذي أعطاه لك المركز.</p>
            </header>

            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              <TextField
                ref={usernameRef}
                label="رقم الهاتف أو كود الطالب"
                icon={User}
                name="username"
                value={values.username}
                onChange={handleChange}
                error={errors.username}
                placeholder="أدخل رقم الهاتف أو كود الطالب"
                autoComplete="username"
                inputMode="numeric"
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
                  <button
                    type="button"
                    className={styles.forgot}
                    onClick={() => setShowRecovery((open) => !open)}
                    aria-expanded={showRecovery}
                    aria-controls="password-recovery"
                  >
                    نسيت كلمة المرور؟
                  </button>
                }
              />

              <Button type="submit" icon={ArrowLeft} disabled={loading}>
                {loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
              </Button>

              {showRecovery && (
                <div id="password-recovery" className={styles.recovery} role="note">
                  <strong>استعادة الدخول</strong>
                  <p>
                    تواصل مع إدارة المركز وأخبرهم برقم هاتفك المسجل. ستصدر لك الإدارة كلمة مرور مؤقتة جديدة،
                    وبعد الدخول بها ستختار كلمة مرور خاصة بك.
                  </p>
                </div>
              )}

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
              <p className={styles.homeLink}><Link to="/">تعرّف على مركز واعد وبرامجه</Link></p>
            </div>
          </section>

          <BrandPanel />
        </div>
      </main>

      <Footer />
    </div>
  );
}
