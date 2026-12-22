import { Link } from 'react-router-dom';
import { LayoutDashboard, LogIn, Mail, Phone } from 'lucide-react';
import logo from '../../assets/logo.png';
import { META } from '../../pages/public/services/serviceMeta.js';
import s from './SiteFooter.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);

/*
 * تذييل الموقع العام الموحد (الرئيسية + الخدمات).
 * services: مفاتيح الخدمات الظاهرة، sections: روابط أقسام الصفحة الحالية [[id, label]]، contact: بيانات التواصل المنشورة.
 * data-site-footer: يسمح بنقل مساحة المشغل الثابت إلى داخل التذييل بدل شريط فاتح أسفله.
 */
export default function SiteFooter({ services = [], sections = [], contact, loggedIn, note }) {
  const phone = contact?.phone;
  const email = contact?.email;
  return (
    <footer className={s.footer} data-site-footer data-print="hide">
      <div className={s.inner}>
        <div className={s.brand}>
          <Link to="/" className={s.logo} aria-label="مركز واعد — الصفحة الرئيسية"><img src={logo} alt="" width="76" height="76" /></Link>
          <strong>مركز واعد لتعليم القرآن الكريم</strong>
          <p>{note || 'حلقات تحفيظ ومتابعة تعليمية، وخدمات قرآنية مجانية تعمل في متصفحك.'}</p>
          {(phone || email) && (
            <ul className={s.contact} aria-label="التواصل">
              {phone && <li><a href={`tel:${String(phone).replace(/[^\d+]/g, '')}`}><Phone size={16} aria-hidden="true" /><span dir="ltr">{phone}</span></a></li>}
              {email && <li><a href={`mailto:${email}`}><Mail size={16} aria-hidden="true" /><span dir="ltr">{email}</span></a></li>}
            </ul>
          )}
        </div>

        {services.length > 0 && (
          <nav className={`${s.group} ${s.services}`} aria-label="الخدمات القرآنية">
            <h2>الخدمات</h2>
            <ul className={s.twoCol}>
              {services.filter((k) => META[k]).map((k) => <li key={k}><Link to={`/services/${k}`}>{META[k][1]}</Link></li>)}
            </ul>
          </nav>
        )}

        <nav className={s.group} aria-label="روابط الموقع">
          <h2>الموقع</h2>
          <ul>
            <li><Link to="/">الصفحة الرئيسية</Link></li>
            <li><Link to="/services">كل الخدمات</Link></li>
            {sections.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
          </ul>
        </nav>

        <div className={s.group}>
          <h2>الحساب</h2>
          <p className={s.small}>لأولياء الأمور والطلاب والمعلمين بحسابات تصدرها إدارة المركز.</p>
          <Link to={loggedIn ? '/dashboard' : '/login'} className={s.cta}>
            {loggedIn ? <LayoutDashboard size={18} aria-hidden="true" /> : <LogIn size={18} aria-hidden="true" />}
            {loggedIn ? 'لوحة التحكم' : 'دخول المستخدمين'}
          </Link>
        </div>
      </div>
      <div className={s.bottom}>
        <p>© {ar(new Date().getFullYear())} مركز واعد لتعليم القرآن الكريم. جميع الحقوق محفوظة.</p>
      </div>
    </footer>
  );
}
