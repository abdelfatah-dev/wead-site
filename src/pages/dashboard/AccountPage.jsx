import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import Card from '../../components/dashboard/Card.jsx';
import { ROLE_LABELS } from '../../config/navigation.js';
import { getStoredUser, updateMe } from '../../services/api.js';
import { useSelectedChild } from '../../context/ChildContext.jsx';
import s from './family/family.module.css';
import { AppDevicePanel, NotificationPreferencesPanel } from '../../components/pwa/PwaUi.jsx';

// الحساب: تعديل الاسم فقط. الهاتف (وسيلة الدخول) والأبناء المرتبطون تعدلهم الإدارة.
export default function AccountPage() {
  const user = getStoredUser();
  const { kids } = useSelectedChild();
  const isStudent = user?.role === 'student';
  const [name, setName] = useState(user?.name || '');
  const [state, setState] = useState({ busy: false, error: '', message: '' });

  const save = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', message: '' });
    try {
      await updateMe({ name });
      setState({ busy: false, error: '', message: 'تم حفظ البيانات.' });
    } catch (err) {
      setState({ busy: false, error: err.message, message: '' });
    }
  };

  return (
    <div className={s.page}>
      <div className={s.pageHead}><div><h2>حسابي</h2><p>بيانات الدخول والأمان.</p></div></div>
      <div className={s.grid}>
        <Card title="البيانات الشخصية" className={s.span6}>
          {isStudent ? (
            <dl className={s.facts}>
              <div><dt>الاسم</dt><dd>{user?.name}</dd></div>
              <div><dt>كود الدخول</dt><dd dir="ltr">{user?.phone}</dd></div>
            </dl>
          ) : (
            <form className={s.form} onSubmit={save}>
              <label className={s.field}>الاسم
                <input className={s.input} value={name} minLength={3} maxLength={60} onChange={(e) => setName(e.target.value)} />
              </label>
              <dl className={s.facts}>
                <div><dt>رقم الهاتف (للدخول)</dt><dd dir="ltr">{user?.phone}</dd></div>
                <div><dt>نوع الحساب</dt><dd>{ROLE_LABELS[user?.role]}</dd></div>
              </dl>
              {state.error && <p className={s.error} role="alert">{state.error}</p>}
              {state.message && <p className={s.success} role="status">{state.message}</p>}
              <div className={s.actions}><button type="submit" className={s.btnPrimary} disabled={state.busy || name.trim() === user?.name}>{state.busy ? 'جاري الحفظ...' : 'حفظ'}</button></div>
            </form>
          )}
          <p className={s.note}>{isStudent ? 'لتعديل بياناتك تواصل مع المعلم أو إدارة المركز.' : 'لتغيير رقم الهاتف تواصل مع إدارة المركز، لأنه وسيلة الدخول إلى حسابك.'}</p>
        </Card>
        <AppDevicePanel className={s.span12} />
        <NotificationPreferencesPanel className={s.span12} />
        <Card title="الأمان" className={s.span6}>
          <p className={s.sentence}>غيّر كلمة المرور إذا شعرت أن أحدًا آخر يعرفها. سيتم تسجيل الخروج من الأجهزة الأخرى.</p>
          <Link to="/change-password" className={s.btn}><KeyRound size={16} aria-hidden="true" />تغيير كلمة المرور</Link>
          <p className={s.note}>نسيت كلمة المرور؟ تواصل مع إدارة المركز لإصدار كلمة مرور مؤقتة جديدة.</p>
        </Card>
        {user?.role === 'parent' && (
          <Card title="الأبناء المرتبطون بحسابك" className={s.span12}>
            <ul className={s.list}>
              {kids.map((kid) => <li key={kid.id} className={s.item}><div className={s.itemMain}><strong>{kid.name}</strong><small>{kid.circle}</small></div></li>)}
            </ul>
            <p className={s.note}>إضافة ابن أو إزالة ربط تتم من خلال إدارة المركز فقط حفاظًا على خصوصية الأطفال. أرسل طلبًا إداريًا إذا كان هناك خطأ.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
