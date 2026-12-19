import { useEffect, useRef } from 'react';
import { Link, NavLink, useOutletContext } from 'react-router-dom';
import { ICON, META } from './serviceMeta.js';
import h from '../PublicHome.module.css';
import s from './PublicServices.module.css';

// رأس الخدمة + التنقل السريع بين الخدمات
export default function ServiceHead({ kind, children }) {
  const { shown } = useOutletContext();
  const Icon = ICON[kind];
  const track = useRef(null);
  // إظهار الخدمة الحالية داخل شريط التنقل الأفقي على الشاشات الضيقة
  useEffect(() => {
    const el = track.current?.querySelector('[aria-current="page"]');
    if (el && track.current.scrollWidth > track.current.clientWidth) track.current.scrollLeft += el.getBoundingClientRect().left - track.current.getBoundingClientRect().left - (track.current.clientWidth - el.offsetWidth) / 2;
  }, [kind]);
  return (
    <>
      <nav className={s.switcher} aria-label="الخدمات" data-print="hide">
        <div className={h.container}>
          <div className={s.switcherTrack} ref={track}>
            {shown.map((k) => {
              const I = ICON[k];
              return <NavLink key={k} to={`/services/${k}`} className={({ isActive }) => (isActive ? s.switchOn : '')}><I size={16} aria-hidden="true" />{META[k][1]}</NavLink>;
            })}
          </div>
        </div>
      </nav>
      <header className={`${h.container} ${s.serviceHead}`}>
        <div className={s.serviceTitle}>
          <span className={`${s.serviceIcon} ${s[`tone_${kind}`] || ''}`}><Icon size={26} aria-hidden="true" /></span>
          <div>
            <p className={s.crumbs}><Link to="/services">الخدمات</Link> / <span>{META[kind][1]}</span></p>
            <h1>{META[kind][1]}</h1>
            <p className={s.serviceDesc}>{META[kind][2]}</p>
          </div>
        </div>
        {children && <div className={s.serviceActions} data-print="hide">{children}</div>}
      </header>
    </>
  );
}

