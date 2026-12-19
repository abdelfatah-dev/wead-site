import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock, Headphones, LayoutDashboard, LogIn, Menu, X } from 'lucide-react';
import logo from '../../../assets/logo.png';
import { AudioPlayerProvider } from '../../../context/AudioPlayerContext.jsx';
import { getPublicSite } from '../../../services/siteApi.js';
import { hasSession } from '../../../services/api.js';
import { CITIES, SERVICES, hijriText, read } from './serviceData.js';
import { ICON, META } from './serviceMeta.js';
import { countdown, nextPrayer, time12 } from './prayerUtils.js';
import h from '../PublicHome.module.css';
import s from './PublicServices.module.css';

const ALL = SERVICES.map((x) => x[0]);

const TOOLS = {
  quran: lazy(() => import('./tools/QuranService.jsx')),
  listen: lazy(() => import('./tools/ListenService.jsx')),
  qibla: lazy(() => import('./tools/QiblaService.jsx')),
  prayer: lazy(() => import('./tools/PrayerService.jsx')),
  adhkar: lazy(() => import('./tools/AdhkarService.jsx')),
  hijri: lazy(() => import('./tools/HijriService.jsx')),
  khatma: lazy(() => import('./tools/KhatmaService.jsx')),
  tasbeeh: lazy(() => import('./tools/TasbeehService.jsx')),
};

// الإطار المشترك: شريط الموقع + المشغل المستمر بين الخدمات + التذييل
export function ServicesLayout() {
  const [keys, setKeys] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const loggedIn = hasSession();
  useEffect(() => {
    getPublicSite()
      .then((x) => setKeys(x.services?.visible === false ? [] : (x.services?.items || ALL).filter((k) => META[k])))
      .catch(() => setKeys(ALL));
  }, []);
  const shown = keys || ALL;

  return (
    <AudioPlayerProvider>
      <div className={`${h.page} ${s.page}`}>
        <a href="#main" className={h.skip} data-print="hide">انتقل إلى المحتوى</a>
        <header className={h.topbar} data-print="hide">
          <div className={h.container}>
            <Link to="/" className={h.brand} aria-label="مركز واعد — الصفحة الرئيسية">
              <img src={logo} alt="واعد" width="110" height="56" />
            </Link>
            <nav className={`${h.nav} ${menuOpen ? h.navOpen : ''}`} aria-label="التنقل الرئيسي">
              <Link to="/" onClick={() => setMenuOpen(false)}>الرئيسية</Link>
              <NavLink to="/services" end onClick={() => setMenuOpen(false)} className={({ isActive }) => (isActive ? s.navActive : '')}>الخدمات</NavLink>
              {shown.slice(0, 4).map((k) => <NavLink key={k} to={`/services/${k}`} onClick={() => setMenuOpen(false)} className={({ isActive }) => (isActive ? s.navActive : '')}>{META[k][1]}</NavLink>)}
            </nav>
            <div className={h.topActions}>
              {loggedIn
                ? <Link to="/dashboard" className={h.btnPrimary}><LayoutDashboard size={18} aria-hidden="true" />لوحة التحكم</Link>
                : <Link to="/login" className={h.btnPrimary}><LogIn size={18} aria-hidden="true" />تسجيل الدخول</Link>}
              <button type="button" className={h.menuBtn} aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'} aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
                {menuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
        </header>

        <div className={`${h.container} ${s.printBrand}`} data-print="only">
          <span><img src={logo} alt="" /> <strong>خدمات مركز واعد</strong></span>
          <span dir="ltr">{window.location.host}{pathname}</span>
        </div>
        <main id="main" className={s.main}>
          <Outlet context={{ keys, shown }} />
        </main>

        <footer className={s.footer}>
          <div className={`${h.container} ${s.footerInner}`}>
            <div className={s.footerBrand}>
              <img src={logo} alt="واعد" width="96" height="49" />
              <p>أدوات مجانية تعمل في متصفحك، وتُحفظ تفضيلاتك على هذا الجهاز فقط.</p>
            </div>
            <nav aria-label="خدمات واعد" className={s.footerLinks}>
              {shown.map((k) => <Link key={k} to={`/services/${k}`}>{META[k][1]}</Link>)}
            </nav>
            <p className={s.copy}>© {new Date().getFullYear()} مركز واعد لتعليم القرآن الكريم · <Link to="/">الصفحة الرئيسية</Link></p>
          </div>
        </footer>
      </div>
    </AudioPlayerProvider>
  );
}

function useTitle(title) {
  useEffect(() => { document.title = `${title} | واعد`; }, [title]);
}

// لوحة "اليوم": بيانات محسوبة فعليًا (التاريخ الهجري والصلاة القادمة) — بلا أرقام أو إحصائيات وهمية
function TodayPanel({ shown }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const city = read('prayer-city', 0);
  const method = read('prayer-method', 'Egypt');
  const minute = Math.floor(now.getTime() / 60000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const next = useMemo(() => nextPrayer(city, method, new Date()), [city, method, minute]);
  const offset = read('hijri-offset', 0);
  return (
    <aside className={s.today} aria-label="اليوم">
      {shown.includes('hijri') && (
        <Link to="/services/hijri" className={s.todayRow}>
          <span className={s.todayIcon}><CalendarDays size={20} aria-hidden="true" /></span>
          <span><small>اليوم</small><strong>{hijriText(now, offset)}</strong></span>
        </Link>
      )}
      {shown.includes('prayer') && (
        <Link to="/services/prayer" className={`${s.todayRow} ${s.todayPrayer}`}>
          <span className={s.todayIcon}><Clock size={20} aria-hidden="true" /></span>
          <span>
            <small>الصلاة القادمة · {CITIES[city]?.name}</small>
            <strong>{next.name} {time12(next.text)}</strong>
          </span>
          <span className={s.todayCount} aria-label="الوقت المتبقي"><small>بعد</small>{countdown(next.at - now.getTime())}</span>
        </Link>
      )}
    </aside>
  );
}

function ServiceCard({ k, variant }) {
  const Icon = ICON[k];
  const [, name, desc] = META[k];
  return (
    <Link to={`/services/${k}`} className={`${s.card} ${variant ? s[variant] : ''} ${s[`tone_${k}`] || ''}`}>
      <span className={s.cardIcon}><Icon size={variant === 'feature' ? 28 : 24} aria-hidden="true" /></span>
      <span className={s.cardBody}>
        <strong>{name}</strong>
        <span>{desc}</span>
      </span>
      <span className={s.cardGo} aria-hidden="true"><ArrowLeft size={18} /></span>
      {variant === 'feature' && <span className={s.mushafArt} aria-hidden="true"><i /><i /><i /><i /><i /></span>}
    </Link>
  );
}

const GROUPS = [
  { id: 'quran-group', title: 'القرآن الكريم', text: 'اقرأ واستمع ونظّم ختمتك.', keys: ['quran', 'listen', 'khatma'] },
  { id: 'worship-group', title: 'عبادتك اليومية', text: 'أدوات صغيرة ترافقك طوال اليوم.', keys: ['prayer', 'qibla', 'adhkar', 'tasbeeh'] },
  { id: 'calendar-group', title: 'التقويم', text: 'التاريخ الهجري والميلادي معًا.', keys: ['hijri'] },
];

export function ServicesHub() {
  const { keys, shown } = useOutletContext();
  useTitle('الخدمات العامة');
  if (keys !== null && !keys.length) {
    return <section className={s.hubEmpty}><h1>الخدمات غير متاحة حاليًا</h1><p>يمكنك زيارة <Link to="/">الصفحة الرئيسية</Link> لمعرفة المزيد عن مركز واعد.</p></section>;
  }
  const primary = shown.includes('quran') ? 'quran' : shown[0];
  return (
    <>
      <section className={s.hubHero}>
        <div className={`${h.container} ${s.hubHeroGrid}`}>
          <div className={s.hubIntro}>
            <span className={s.eyebrow}>خدمات واعد العامة · بلا تسجيل</span>
            <h1>رفيقك اليومي مع القرآن والعبادة</h1>
            <p>المصحف، الاستماع، مواقيت الصلاة، القبلة والأذكار — في مكان واحد يعمل من متصفحك ويحترم خصوصيتك.</p>
            <div className={s.heroActions}>
              {primary && <Link to={`/services/${primary}`} className={h.btnAccent}>{META[primary][1]}<ArrowLeft size={18} aria-hidden="true" /></Link>}
              {shown.includes('listen') && <Link to="/services/listen" className={h.btnGhost}><Headphones size={18} aria-hidden="true" />استمع للقرآن</Link>}
            </div>
          </div>
          {(shown.includes('prayer') || shown.includes('hijri')) && <TodayPanel shown={shown} />}
        </div>
      </section>

      <div className={`${h.container} ${s.hubBody}`}>
        {keys === null && <div className={s.skeletonGrid} aria-hidden="true"><i /><i /><i /></div>}
        {keys !== null && GROUPS.map((g) => {
          const items = g.keys.filter((k) => shown.includes(k));
          if (!items.length) return null;
          const [first, ...rest] = items;
          const featured = g.id === 'quran-group' && first === 'quran';
          return (
            <section key={g.id} className={s.group} aria-labelledby={g.id}>
              <header className={s.groupHead}>
                <h2 id={g.id}>{g.title}</h2>
                <p>{g.text}</p>
              </header>
              <div className={`${s.groupGrid} ${featured ? s.withFeature : ''} ${items.length === 1 ? s.single : ''}`}>
                <ServiceCard k={first} variant={featured ? 'feature' : items.length === 1 ? 'wide' : undefined} />
                {rest.map((k) => <ServiceCard key={k} k={k} />)}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

export function PublicServicePage() {
  const { service } = useParams();
  useTitle(META[service]?.[1] || 'الخدمات');
  const Tool = TOOLS[service];
  if (!Tool) return <ServicesHub />;
  return (
    <Suspense fallback={<div className={s.toolLoading} role="status">جاري فتح الخدمة…</div>}>
      <Tool />
    </Suspense>
  );
}
