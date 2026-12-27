import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CalendarDays, Clock, Target } from 'lucide-react';
import logo from '../../../assets/logo-trim.webp';
import { AudioPlayerProvider } from '../../../context/AudioPlayerContext.jsx';
import SiteFooter from '../../../components/layout/SiteFooter.jsx';
import SiteHeader from '../../../components/layout/SiteHeader.jsx';
import Loader from '../../../components/ui/Loader.jsx';
import { usePublicSite } from '../../../services/publicSite.js';
import { hasSession } from '../../../services/api.js';
import { APPLIED } from '../../../services/prefs.js';
import { SERVICES, hijriText, khatmaPlan, read } from './serviceData.js';
import { placeOf } from './places.js';
import { ICON, META, TOP } from './serviceMeta.js';
import { ar, countdown, nextPrayer, time12 } from './prayerUtils.js';
import h from '../PublicHome.module.css';
import s from './PublicServices.module.css';

const ALL = SERVICES.map((x) => x[0]);

const TOOLS = {
  quran: lazy(() => import('./tools/QuranService.jsx')),
  tafsir: lazy(() => import('./tools/TafsirService.jsx')),
  search: lazy(() => import('./tools/SearchService.jsx')),
  quiz: lazy(() => import('./tools/QuizService.jsx')),
  zakat: lazy(() => import('./tools/ZakatService.jsx')),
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
  const { data, loading } = usePublicSite();
  const { pathname } = useLocation();
  // أثناء أول تحميل نعرض كل الخدمات فورًا بدل انتظار الخادم
  const shown = data?.services?.visible === false ? [] : (data?.services?.items || ALL).filter((k) => META[k]);
  const links = [
    { to: '/', label: 'الرئيسية', end: true }, { to: '/services', label: 'كل الخدمات', end: true },
    ...TOP.filter((k) => shown.includes(k)).slice(0, 5).map((k) => ({ to: `/services/${k}`, label: META[k][3] || META[k][1] })),
  ];

  return (
    <AudioPlayerProvider>
      <div className={`${h.page} ${s.page}`}>
        <a href="#main" className={h.skip} data-print="hide">انتقل إلى المحتوى</a>
        <SiteHeader links={links} />

        <div className={`${h.container} ${s.printBrand}`} data-print="only">
          <span><img src={logo} alt="" /> <strong>خدمات مركز واعد</strong></span>
          <span dir="ltr">{window.location.host}{pathname}</span>
        </div>
        <main id="main" className={s.main}>
          <Outlet context={{ shown, loading }} />
        </main>

        <SiteFooter services={shown} contact={data?.contact} loggedIn={hasSession()} note={hasSession() ? 'أدوات قرآنية مجانية، وعلاماتك وتفضيلاتك محفوظة على حسابك.' : 'أدوات قرآنية مجانية تعمل في متصفحك، وتُحفظ تفضيلاتك على هذا الجهاز فقط.'} />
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
  const last = shown.includes('quran') ? read('quran-position', null)?.page : 0;
  const resume = last > 1 ? last : 0;
  const plan = shown.includes('khatma') ? read('khatma', null) : null;
  const daily = plan?.days ? khatmaPlan(plan.days, plan.page, plan.sessions || 1).daily : 0;
  const from = daily ? plan.page + plan.done * daily : 0;
  const wird = from > 0 && from <= 604 ? `من صفحة ${ar(from)} إلى ${ar(Math.min(604, from + daily - 1))}` : '';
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
            <small>الصلاة القادمة · {placeOf(city).name}</small>
            <strong>{next.name} {time12(next.text)}</strong>
          </span>
          <span className={s.todayCount} aria-label="الوقت المتبقي"><small>بعد</small>{countdown(next.at - now.getTime())}</span>
        </Link>
      )}
      {resume > 0 && (
        <Link to={`/services/quran?page=${resume}`} className={s.todayRow}>
          <span className={s.todayIcon}><BookOpen size={20} aria-hidden="true" /></span>
          <span><small>أكمل من حيث توقفت</small><strong>صفحة {ar(resume)}</strong></span>
        </Link>
      )}
      {wird && (
        <Link to="/services/khatma" className={s.todayRow}>
          <span className={s.todayIcon}><Target size={20} aria-hidden="true" /></span>
          <span><small>ورد الختمة</small><strong>{wird}</strong></span>
        </Link>
      )}
    </aside>
  );
}

function ServiceCard({ k }) {
  const Icon = ICON[k];
  const [, name, desc] = META[k];
  return (
    <Link to={`/services/${k}`} className={`${s.card} ${s[`tone_${k}`] || ''}`}>
      <span className={s.cardIcon}><Icon size={24} aria-hidden="true" /></span>
      <span className={s.cardBody}><strong>{name}</strong><span>{desc}</span></span>
      <ArrowLeft size={18} className={s.cardGo} aria-hidden="true" />
    </Link>
  );
}

const GROUPS = [
  { id: 'quran-group', title: 'مع القرآن', text: 'اقرأ وافهم واستمع.', keys: ['quran', 'tafsir', 'search', 'listen'] },
  { id: 'hifz-group', title: 'وردك وحفظك', text: 'نظّم ختمتك وراجع محفوظك.', keys: ['khatma', 'quiz'] },
  { id: 'worship-group', title: 'عبادتك اليومية', text: 'أدوات ترافقك طوال اليوم.', keys: ['prayer', 'adhkar', 'qibla', 'tasbeeh'] },
  { id: 'tools-group', title: 'التقويم والحساب', text: 'مناسبات العام وزكاة المال.', keys: ['hijri', 'zakat'] },
];

export function ServicesHub() {
  const { shown } = useOutletContext();
  useTitle('الخدمات العامة');
  if (!shown.length) {
    return <section className={s.hubEmpty}><h1>الخدمات غير متاحة حاليًا</h1><p>يمكنك زيارة <Link to="/">الصفحة الرئيسية</Link> لمعرفة المزيد عن مركز واعد.</p></section>;
  }
  return (
    <>
      <section className={s.hubHero}>
        <div className={`${h.container} ${s.hubHeroGrid}`}>
          <div className={s.hubIntro}>
            <h1>رفيقك اليومي مع القرآن والعبادة</h1>
            <p>{ar(shown.length)} خدمة مجانية بدون تسجيل. {hasSession() ? 'ما تحفظه تجده في كل أجهزتك.' : 'ما تحفظه يبقى على جهازك.'}</p>
            <div className={s.heroActions}>
              <Link to={`/services/${shown.includes('quran') ? 'quran' : shown[0]}`} className={h.btnAccent}>{META[shown.includes('quran') ? 'quran' : shown[0]][1]}<ArrowLeft size={18} aria-hidden="true" /></Link>
              {shown.includes('adhkar') && <Link to="/services/adhkar" className={h.btnGhost}>أذكار اليوم</Link>}
            </div>
          </div>
          {(shown.includes('prayer') || shown.includes('hijri')) && <TodayPanel shown={shown} />}
        </div>
      </section>

      <div className={`${h.container} ${s.hubBody}`}>
        {GROUPS.map((g) => {
          const items = g.keys.filter((k) => shown.includes(k));
          if (!items.length) return null;
          return (
            <section key={g.id} className={s.group} aria-labelledby={g.id}>
              <header className={s.groupHead}><h2 id={g.id}>{g.title}</h2><p>{g.text}</p></header>
              <div className={`${s.groupGrid} ${items.length % 2 ? s.odd : ''}`}>{items.map((k) => <ServiceCard key={k} k={k} />)}</div>
            </section>
          );
        })}
      </div>
    </>
  );
}

// إعدادات وصلت من جهاز آخر: الأداة المفتوحة تُقرأ من جديد. المصحف يتابعها بنفسه حتى لا تنقطع القراءة
function useApplied(service) {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (service === 'quran') return undefined;
    const bump = ({ detail }) => { if (!detail || detail.some((k) => !['theme', 'quran-marks', 'quran-position'].includes(k))) setVersion((v) => v + 1); };
    window.addEventListener(APPLIED, bump);
    return () => window.removeEventListener(APPLIED, bump);
  }, [service]);
  return version;
}

export function PublicServicePage() {
  const { service } = useParams();
  const version = useApplied(service);
  useTitle(META[service]?.[1] || 'الخدمات');
  const Tool = TOOLS[service];
  if (!Tool) return <ServicesHub />;
  return (
    <Suspense fallback={<Loader page text="جاري فتح الخدمة" />}>
      <Tool key={version} />
    </Suspense>
  );
}
