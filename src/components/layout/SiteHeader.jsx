import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { LayoutDashboard, LogIn, Menu, Moon, Sun, X } from 'lucide-react';
import logo from '../../assets/logo-trim.webp';
import { hasSession } from '../../services/api.js';
import { toggleTheme, useDark } from '../../utils/theme.js';
import s from './SiteHeader.module.css';

// شريط الموقع العام الموحد. links: [{ to | href, label, end? }]
export default function SiteHeader({ links }) {
  const [open, setOpen] = useState(false);
  const loggedIn = hasSession();
  const dark = useDark();
  const close = () => setOpen(false);
  return (
    <header className={s.topbar} data-print="hide">
      <div className={s.inner}>
        <Link to="/" className={s.brand} aria-label="مركز واعد — الصفحة الرئيسية" onClick={() => { close(); window.scrollTo({ top: 0 }); }}>
          <img src={logo} alt="واعد" width="47" height="48" />
        </Link>
        <nav className={`${s.nav} ${open ? s.navOpen : ''}`} aria-label="التنقل الرئيسي">
          {links.map((x) => (x.href
            ? <a key={x.href} href={x.href} onClick={close}>{x.label}</a>
            : <NavLink key={x.to} to={x.to} end={x.end} onClick={close} className={({ isActive }) => (isActive ? s.active : '')}>{x.label}</NavLink>))}
        </nav>
        <div className={s.actions}>
          <button type="button" className={s.themeBtn} aria-label={dark ? 'الوضع الفاتح' : 'الوضع الداكن'} title={dark ? 'الوضع الفاتح' : 'الوضع الداكن'} onClick={toggleTheme}>{dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}</button>
          <Link to={loggedIn ? '/dashboard' : '/login'} className={s.login}>
            {loggedIn ? <LayoutDashboard size={18} aria-hidden="true" /> : <LogIn size={18} aria-hidden="true" />}
            {loggedIn ? 'لوحة التحكم' : 'تسجيل الدخول'}
          </Link>
          <button type="button" className={s.menuBtn} aria-label={open ? 'إغلاق القائمة' : 'فتح القائمة'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}
