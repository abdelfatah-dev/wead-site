import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, LogIn, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import logo from '../../assets/logo-trim.webp';
import { META } from '../../pages/public/services/serviceMeta.js';
import { SOCIALS, digits, waLink } from '../../pages/public/publicFormat.js';
import FloatingActions from './FloatingActions.jsx';
import s from './SiteFooter.module.css';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
const SECTIONS = [['programs', 'البرامج'], ['faq', 'الأسئلة الشائعة'], ['contact', 'تواصل معنا'], ['join', 'طلب الانضمام']];

/*
 * تذييل الموقع العام الموحد (الرئيسية + الخدمات + المبادرات).
 * services: مفاتيح الخدمات الظاهرة، sections: أقسام الصفحة الرئيسية [[id, label]]، contact: بيانات التواصل المنشورة.
 * data-site-footer: يسمح بنقل مساحة المشغل الثابت إلى داخل التذييل بدل شريط فاتح أسفله.
 */
export default function SiteFooter({ services = [], sections = SECTIONS, contact, loggedIn, note }) {
  const home = useLocation().pathname === '/';
  const external = { target: '_blank', rel: 'noopener noreferrer' };
  const reach = [
    contact?.phone && [Phone, contact.phone, `tel:${digits(contact.phone)}`, {}, 'اتصال'],
    contact?.whatsapp && [MessageCircle, contact.whatsapp, waLink(contact.whatsapp), external, 'واتساب'],
    contact?.email && [Mail, contact.email, `mailto:${contact.email}`, {}, 'البريد'],
  ].filter(Boolean);
  const socials = Object.entries(contact?.socials || {}).filter(([, url]) => url);
  return (
    <>
    <footer className={s.footer} data-site-footer data-print="hide">
      <div className={s.inner}>
        <div className={s.brand}>
          <Link to="/" className={s.logo} aria-label="مركز واعد — الصفحة الرئيسية"><img src={logo} alt="" width="59" height="60" /></Link>
          <strong>مركز واعد لتعليم القرآن الكريم</strong>
          <p>{note || 'حلقات تحفيظ ومتابعة تعليمية، وخدمات قرآنية مجانية تعمل في متصفحك.'}</p>
          <Link to={loggedIn ? '/dashboard' : '/login'} className={s.cta}>
            {loggedIn ? <LayoutDashboard size={18} aria-hidden="true" /> : <LogIn size={18} aria-hidden="true" />}
            {loggedIn ? 'لوحة التحكم' : 'تسجيل الدخول'}
          </Link>
        </div>

        {services.length > 0 && (
          <nav className={`${s.group} ${s.services}`} aria-label="الخدمات القرآنية">
            <h2>الخدمات</h2>
            <ul>{services.filter((k) => META[k]).map((k) => <li key={k}><Link to={`/services/${k}`}>{META[k][3] || META[k][1]}</Link></li>)}</ul>
          </nav>
        )}

        <nav className={s.group} aria-label="روابط الموقع">
          <h2>الموقع</h2>
          <ul>
            <li><Link to="/">الرئيسية</Link></li>
            {sections.map(([id, label]) => <li key={id}><a href={home ? `#${id}` : `/#${id}`}>{label}</a></li>)}
          </ul>
        </nav>

        {(reach.length > 0 || socials.length > 0 || contact?.address) && (
          <div className={s.group}>
            <h2>التواصل</h2>
            <ul>
              {reach.map(([Icon, value, href, props, label]) => <li key={href}><a href={href} aria-label={`${label}: ${value}`} {...props}><Icon size={17} aria-hidden="true" /><span dir="ltr">{value}</span></a></li>)}
              {contact?.address && <li className={s.address}><MapPin size={17} aria-hidden="true" /><span>{contact.address}</span></li>}
              {socials.map(([key, url]) => <li key={key}><a href={url} {...external}>{SOCIALS[key] || key}</a></li>)}
            </ul>
          </div>
        )}
      </div>
      <p className={s.bottom}>© {ar(new Date().getFullYear())} مركز واعد لتعليم القرآن الكريم</p>
    </footer>
    <FloatingActions whatsapp={contact?.whatsapp} />
    </>
  );
}
