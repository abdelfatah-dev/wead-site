import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import {
  BookOpen, ChevronDown, LayoutDashboard, LogIn, Mail, MapPin, Menu, MessageCircle, Monitor, Phone, Users, X,
} from 'lucide-react';
import logo from '../../assets/logo.png';
import { hasSession } from '../../services/api.js';
import { getPublicSite, siteMediaUrl } from '../../services/siteApi.js';
import SiteFooter from '../../components/layout/SiteFooter.jsx';
import { SERVICES } from './services/serviceData.js';

const SERVICE_KEYS = SERVICES.map((x) => x[0]);
import { InstallAppButton } from '../../components/pwa/PwaUi.jsx';
import JoinForm from './JoinForm.jsx';
import s from './PublicHome.module.css';

const MODE_LABELS = { in_person: 'حضوري', online: 'أونلاين', hybrid: 'حضوري وأونلاين' };
const DEFAULT_HERO = {
  title: 'مركز واعد لتعليم القرآن الكريم',
  subtitle: 'حلقات لتحفيظ القرآن الكريم ومتابعة تعليمية وتربوية لأبنائكم، مع تواصل مستمر بين المعلم وولي الأمر.',
};

const dateText = (day) => (day ? new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${day}T12:00:00Z`)) : '');
const digits = (value) => String(value || '').replace(/[^\d+]/g, '');
const waLink = (value) => {
  let n = digits(value).replace(/^\+/, '');
  if (n.startsWith('0')) n = `2${n}`;
  return `https://wa.me/${n}`;
};

// ظهور تدريجي خفيف عند التمرير (يُلغى مع تقليل الحركة من CSS)
function Reveal({ as: Tag = 'section', className = '', children, ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window)) { setShown(true); return undefined; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); observer.disconnect(); }
    }, { rootMargin: '0px 0px -10% 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <Tag ref={ref} className={`${className} ${s.reveal} ${shown ? s.shown : ''}`} {...rest}>{children}</Tag>;
}

function SectionHead({ eyebrow, title, text }) {
  return (
    <header className={s.sectionHead}>
      {eyebrow && <span className={s.eyebrow}>{eyebrow}</span>}
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </header>
  );
}

function Faq({ items }) {
  const [open, setOpen] = useState(0);
  return (
    <div className={s.faq}>
      {items.map((item, index) => {
        const isOpen = open === index;
        return (
          <div key={item.q} className={`${s.faqItem} ${isOpen ? s.faqOpen : ''}`}>
            <h3>
              <button type="button" aria-expanded={isOpen} aria-controls={`faq-${index}`} id={`faq-q-${index}`} onClick={() => setOpen(isOpen ? -1 : index)}>
                <span>{item.q}</span><ChevronDown size={20} aria-hidden="true" />
              </button>
            </h3>
            <div id={`faq-${index}`} role="region" aria-labelledby={`faq-q-${index}`} hidden={!isOpen} className={s.faqAnswer}>
              <p>{item.a}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function PublicHome() {
  const location = useLocation();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [joinProgram, setJoinProgram] = useState('');
  const loggedIn = hasSession();
  const next = new URLSearchParams(location.search).get('next');

  useEffect(() => {
    if (next) return undefined;
    let alive = true;
    getPublicSite().then((result) => { if (alive) setData(result); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [next]);

  // روابط الدخول القديمة (/?next=...) تبقى صالحة
  if (next) return <Navigate to={`/login${location.search}`} replace />;

  const hero = { ...DEFAULT_HERO, ...(data?.hero?.title ? { title: data.hero.title } : {}), ...(data?.hero?.subtitle ? { subtitle: data.hero.subtitle } : {}) };
  const heroImage = siteMediaUrl(data?.hero?.image);
  const programs = data?.programs || [];
  const join = data ? data.join : { enabled: true, intro: '' };
  const contact = data?.contact;
  const nav = [
    data?.about && ['about', 'عن المركز'],
    programs.length && ['programs', 'البرامج'],
    data?.stats && ['stats', 'واعد بالأرقام'],
    data?.news?.length && ['news', 'الإنجازات والمبادرات'],
    data?.faq?.length && ['faq', 'الأسئلة الشائعة'],
    contact && ['contact', 'تواصل معنا'],
    join.enabled && ['join', 'طلب الانضمام'],
  ].filter(Boolean);
  const chooseProgram = (id) => {
    setJoinProgram(id);
    document.getElementById('join')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className={s.page}>
      <a href="#main" className={s.skip} data-print="hide">انتقل إلى المحتوى</a>
      <header className={s.topbar}>
        <div className={s.container}>
          <a href="#top" className={s.brand} aria-label="مركز واعد — أعلى الصفحة">
            <img src={logo} alt="واعد" width="110" height="56" />
          </a>
          <nav className={`${s.nav} ${menuOpen ? s.navOpen : ''}`} aria-label="أقسام الصفحة">
            <Link to="/services" onClick={() => setMenuOpen(false)}>الخدمات</Link>
            {nav.map(([id, label]) => <a key={id} href={`#${id}`} onClick={() => setMenuOpen(false)}>{label}</a>)}
          </nav>
          <div className={s.topActions}>
            {loggedIn ? (
              <Link to="/dashboard" className={s.btnPrimary}><LayoutDashboard size={18} aria-hidden="true" />لوحة التحكم</Link>
            ) : (
              <Link to="/login" className={s.btnPrimary}><LogIn size={18} aria-hidden="true" />تسجيل الدخول</Link>
            )}
            {(
              <button type="button" className={s.menuBtn} aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'} aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
                {menuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main">
        <section id="top" className={s.hero}>
          <div className={`${s.container} ${s.heroGrid}`}>
            <div className={s.heroText}>
              <span className={s.heroBadge}><BookOpen size={16} aria-hidden="true" />تعليم القرآن الكريم</span>
              <h1>{hero.title}</h1>
              <p>{hero.subtitle}</p>
              <div className={s.heroActions}>
                {join.enabled && <a href="#join" className={s.btnAccent}>اطلب الانضمام</a>}
                {programs.length > 0 && <a href="#programs" className={s.btnGhost}>تعرف على البرامج</a>}
              </div>
              <div className={s.install}><InstallAppButton variant="primary" /></div>
            </div>
            <div className={s.heroVisual} aria-hidden={heroImage ? undefined : 'true'}>
              {heroImage ? (
                <img src={heroImage} alt="" className={s.heroImage} loading="eager" />
              ) : (
                <div className={s.heroMark}><img src={logo} alt="" width="260" height="132" /></div>
              )}
            </div>
          </div>
          {failed && <p className={`${s.container} ${s.offline}`} role="status">تعذر تحميل بعض محتوى الموقع الآن. يمكنك تسجيل الدخول أو إرسال طلب انضمام.</p>}
        </section>

        {data?.about && (
          <Reveal id="about" className={s.section}>
            <div className={s.container}>
              <SectionHead eyebrow="من نحن" title="عن مركز واعد" text={data.about.text} />
              {(data.about.vision || data.about.mission) && (
                <div className={s.twoCards}>
                  {data.about.vision && <article className={s.card}><h3>رؤيتنا</h3><p>{data.about.vision}</p></article>}
                  {data.about.mission && <article className={s.card}><h3>رسالتنا</h3><p>{data.about.mission}</p></article>}
                </div>
              )}
            </div>
          </Reveal>
        )}

        {programs.length > 0 && (
          <Reveal id="programs" className={`${s.section} ${s.tinted}`}>
            <div className={s.container}>
              <SectionHead eyebrow="البرامج والحلقات" title="برامجنا المتاحة" text="برامج حضورية وأونلاين تناسب الأعمار والمستويات المختلفة." />
              <div className={s.grid}>
                {programs.map((program) => (
                  <article key={program.id} className={s.programCard}>
                    {(program.coverImage || program.image) && (
                      <img
                        src={siteMediaUrl(program.coverImage || program.image)}
                        alt={program.coverAlt || `صورة برنامج ${program.name}`}
                        loading="lazy"
                        className={s.programImage}
                      />
                    )}
                    <div className={s.programBody}>
                    <div className={s.programTop}>
                      <span className={`${s.mode} ${program.deliveryMode === 'online' ? s.modeOnline : ''}`}>
                        {program.deliveryMode === 'online' ? <Monitor size={14} aria-hidden="true" /> : <Users size={14} aria-hidden="true" />}
                        {MODE_LABELS[program.deliveryMode] || 'حضوري'}
                      </span>
                      {program.openForRegistration && <span className={s.open}>التسجيل مفتوح</span>}
                    </div>
                    <h3>{program.name}</h3>
                    {program.summary && <p>{program.summary}</p>}
                    {program.audience && <p className={s.meta}><strong>الفئة:</strong> {program.audience}</p>}
                    {(program.startDate || program.endDate) && (
                      <p className={s.meta}>{program.startDate && `يبدأ ${dateText(program.startDate)}`}{program.startDate && program.endDate ? ' · ' : ''}{program.endDate && `ينتهي ${dateText(program.endDate)}`}</p>
                    )}
                    {join.enabled && <button type="button" className={s.cardLink} onClick={() => chooseProgram(String(program.id))}>اطلب الانضمام لهذا البرنامج</button>}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </Reveal>
        )}

        {data?.features?.length > 0 && (
          <Reveal className={s.section}>
            <div className={s.container}>
              <SectionHead eyebrow="لماذا واعد" title="مميزات المركز" />
              <div className={s.grid}>
                {data.features.map((feature, index) => (
                  <article key={feature.title} className={s.feature}>
                    <span className={s.featureNum} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <h3>{feature.title}</h3>
                    {feature.text && <p>{feature.text}</p>}
                  </article>
                ))}
              </div>
            </div>
          </Reveal>
        )}

        {data?.stats && (
          <Reveal id="stats" className={s.section}>
            <div className={s.container}>
              <SectionHead eyebrow="واعد بالأرقام" title="بفضل الله ثم بجهد معلمينا وطلابنا" />
              <ul className={s.statsGrid}>
                {[
                  [data.stats.students, 'طالب وطالبة'],
                  [data.stats.halaqas, 'حلقة'],
                  [data.stats.sessions, 'جلسة متسجلة'],
                  [data.stats.memorizedAyahs, 'آية اتحفظت'],
                ].filter(([n]) => n > 0).map(([n, label]) => (
                  <li key={label}><strong>{new Intl.NumberFormat('ar-EG').format(n)}</strong><span>{label}</span></li>
                ))}
              </ul>
            </div>
          </Reveal>
        )}

        {data?.news?.length > 0 && (
          <Reveal id="news" className={`${s.section} ${s.tinted}`}>
            <div className={s.container}>
              <SectionHead eyebrow="من أخبارنا" title="الإنجازات والمبادرات" />
              <div className={s.grid}>
                {data.news.map((item) => (
                  <article key={item.id} className={s.newsCard}>
                    {item.image && <img src={siteMediaUrl(item.image)} alt={item.imageAlt || `صورة ${item.title}`} loading="lazy" className={s.newsImage} />}
                    <div className={s.newsBody}>
                      {item.day && <time dateTime={item.day}>{dateText(item.day)}</time>}
                      <h3>{item.title}</h3>
                      {item.body && <p>{item.body}</p>}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </Reveal>
        )}

        {data?.faq?.length > 0 && (
          <Reveal id="faq" className={s.section}>
            <div className={`${s.container} ${s.narrow}`}>
              <SectionHead eyebrow="استفسارات" title="الأسئلة الشائعة" />
              <Faq items={data.faq} />
            </div>
          </Reveal>
        )}

        {join.enabled && (
          <Reveal id="join" className={`${s.section} ${s.joinSection}`}>
            <div className={`${s.container} ${s.joinGrid}`}>
              <div className={s.joinIntro}>
                <span className={s.eyebrow}>انضم إلينا</span>
                <h2>طلب الانضمام</h2>
                <p>{join.intro || 'اترك بياناتك وسيتواصل معك فريق المركز لتحديد الحلقة أو البرنامج المناسب. إرسال الطلب لا يعني إنشاء حساب؛ الحساب تُصدره الإدارة بعد المتابعة.'}</p>
              </div>
              <JoinForm programs={programs} program={joinProgram} onProgramChange={setJoinProgram} />
            </div>
          </Reveal>
        )}

        {contact && (
          <Reveal id="contact" className={s.section}>
            <div className={s.container}>
              <SectionHead eyebrow="نسعد بتواصلكم" title="تواصل معنا" />
              <div className={s.contactGrid}>
                {contact.phone && <a className={s.contactCard} href={`tel:${digits(contact.phone)}`}><Phone size={22} aria-hidden="true" /><span>اتصل بنا</span><strong dir="ltr">{contact.phone}</strong></a>}
                {contact.whatsapp && <a className={s.contactCard} href={waLink(contact.whatsapp)} target="_blank" rel="noopener noreferrer"><MessageCircle size={22} aria-hidden="true" /><span>واتساب</span><strong dir="ltr">{contact.whatsapp}</strong></a>}
                {contact.email && <a className={s.contactCard} href={`mailto:${contact.email}`}><Mail size={22} aria-hidden="true" /><span>البريد الإلكتروني</span><strong dir="ltr">{contact.email}</strong></a>}
                {contact.address && (
                  contact.mapUrl
                    ? <a className={s.contactCard} href={contact.mapUrl} target="_blank" rel="noopener noreferrer"><MapPin size={22} aria-hidden="true" /><span>العنوان (افتح الخريطة)</span><strong>{contact.address}</strong></a>
                    : <div className={s.contactCard}><MapPin size={22} aria-hidden="true" /><span>العنوان</span><strong>{contact.address}</strong></div>
                )}
              </div>
              {Object.keys(contact.socials || {}).length > 0 && (
                <ul className={s.socials} aria-label="حسابات المركز">
                  {Object.entries(contact.socials).map(([key, url]) => (
                    <li key={key}><a href={url} target="_blank" rel="noopener noreferrer">{{ facebook: 'فيسبوك', instagram: 'إنستجرام', youtube: 'يوتيوب', telegram: 'تيليجرام' }[key] || key}</a></li>
                  ))}
                </ul>
              )}
            </div>
          </Reveal>
        )}
      </main>

      <SiteFooter
        services={data?.services?.visible === false ? [] : (data?.services?.items || SERVICE_KEYS)}
        sections={nav.filter(([id]) => ['programs', 'contact', 'join'].includes(id))}
        contact={contact}
        loggedIn={loggedIn}
      />
    </div>
  );
}
