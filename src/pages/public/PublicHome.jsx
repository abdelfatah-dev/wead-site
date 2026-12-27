import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft, BookOpen, CalendarDays, ChevronDown, ClipboardCheck, Globe2, HeartHandshake, KeyRound, Mail, MapPin, MessageCircle, Monitor, Phone, PhoneCall, Sparkles, Users,
} from 'lucide-react';
import logo from '../../assets/logo-trim.webp';
import { hasSession } from '../../services/api.js';
import { siteMediaUrl } from '../../services/siteApi.js';
import { usePublicSite } from '../../services/publicSite.js';
import SiteFooter from '../../components/layout/SiteFooter.jsx';
import SiteHeader from '../../components/layout/SiteHeader.jsx';
import CoverArt from '../../components/ui/CoverArt.jsx';
import { SkeletonCards } from '../../components/ui/Loader.jsx';
import { InstallAppButton } from '../../components/pwa/PwaUi.jsx';
import { SERVICES } from './services/serviceData.js';
import { ICON, META, TOP } from './services/serviceMeta.js';
import ContactSheet from '../../components/contact/ContactSheet.jsx';
import JoinForm from './JoinForm.jsx';
import { Reveal, SectionHead } from './publicBits.jsx';
import { SOCIALS, dayText, digits, waLink } from './publicFormat.js';
import s from './PublicHome.module.css';

const MODE_LABELS = { in_person: 'حضوري', online: 'أونلاين', hybrid: 'حضوري وأونلاين' };
const DEFAULT_HERO = {
  title: 'مركز واعد لتعليم القرآن الكريم',
  subtitle: 'حلقات لتحفيظ القرآن الكريم ومتابعة تعليمية وتربوية لأبنائكم، مع تواصل مستمر بين المعلم وولي الأمر.',
};
const JOIN_STEPS = [
  [ClipboardCheck, 'ترسل الطلب', 'حلقة أو برنامج، حضوري أو أونلاين.'],
  [PhoneCall, 'نتواصل معك', 'نتعرف على المستوى والوقت المناسب.'],
  [KeyRound, 'تبدأ معنا', 'نحدد الحلقة وتصلك بيانات الدخول للمتابعة.'],
];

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
                <span>{item.q}</span><i aria-hidden="true"><ChevronDown size={18} /></i>
              </button>
            </h3>
            <div id={`faq-${index}`} role="region" aria-labelledby={`faq-q-${index}`} className={s.faqAnswer} inert={!isOpen}>
              <div><p>{item.a}</p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// غلاف البطاقة: الصورة المرفوعة من لوحة التحكم، أو غلاف زخرفي بهوية واعد
function Cover({ item, icon, children }) {
  return (
    <div className={s.cover}>
      {item.image
        ? <img src={siteMediaUrl(item.image)} alt={item.imageAlt || item.name} loading="lazy" />
        : <CoverArt seed={String(item.id)} icon={icon} height="100%" />}
      <div className={s.coverTags}>{children}</div>
    </div>
  );
}

function ProgramCard({ program, onChoose }) {
  const Icon = program.deliveryMode === 'online' ? Monitor : program.deliveryMode === 'hybrid' ? Globe2 : Users;
  return (
    <article className={s.mediaCard}>
      <Cover item={program} icon={BookOpen}>
        <span className={s.tag}><Icon size={14} aria-hidden="true" />{MODE_LABELS[program.deliveryMode] || 'حضوري'}</span>
        {program.openForRegistration && <span className={`${s.tag} ${s.tagOpen}`}>التسجيل مفتوح</span>}
      </Cover>
      <div className={s.mediaBody}>
        <h3>{program.name}</h3>
        {program.summary && <p>{program.summary}</p>}
        <ul className={s.facts}>
          {program.audience && <li><Users size={16} aria-hidden="true" />{program.audience}</li>}
          {(program.startDate || program.endDate) && (
            <li><CalendarDays size={16} aria-hidden="true" />{[program.startDate && `من ${dayText(program.startDate)}`, program.endDate && `إلى ${dayText(program.endDate)}`].filter(Boolean).join(' ')}</li>
          )}
        </ul>
        {onChoose && <button type="button" className={s.cardAction} onClick={() => onChoose(String(program.id))}>اطلب الانضمام<ArrowLeft size={17} aria-hidden="true" /></button>}
      </div>
    </article>
  );
}

function InitiativeCard({ item }) {
  return (
    <article className={s.mediaCard}>
      <Cover item={item} icon={Sparkles}>
        {item.openToAll && <span className={`${s.tag} ${s.tagOpen}`}><HeartHandshake size={14} aria-hidden="true" />مفتوحة للجميع</span>}
        {item.status === 'ended' && <span className={s.tag}>انتهت</span>}
      </Cover>
      <div className={s.mediaBody}>
        <h3>{item.name}</h3>
        {item.summary && <p>{item.summary}</p>}
        <ul className={s.facts}><li><CalendarDays size={16} aria-hidden="true" />من {dayText(item.startDay)} إلى {dayText(item.endDay)}</li></ul>
        {item.openToAll && <Link to={`/initiative/${item.id}`} className={s.cardAction}>شارك الآن<ArrowLeft size={17} aria-hidden="true" /></Link>}
      </div>
    </article>
  );
}

const gridClass = (n) => `${s.cards} ${n === 1 ? s.solo : ''}`;

export default function PublicHome() {
  const location = useLocation();
  const { data, failed, loading } = usePublicSite();
  const [joinProgram, setJoinProgram] = useState('');
  const next = new URLSearchParams(location.search).get('next');

  // الوصول من صفحة أخرى إلى قسم بعينه (/#join): بعد اكتمال المحتوى حتى لا تتغير الأماكن
  const [writing, setWriting] = useState(false);
  useEffect(() => { if (!loading && window.location.hash.length > 1) document.getElementById(window.location.hash.slice(1))?.scrollIntoView(); }, [loading]);

  // روابط الدخول القديمة (/?next=...) تبقى صالحة
  if (next) return <Navigate to={`/login${location.search}`} replace />;

  const hero = { title: data?.hero?.title || DEFAULT_HERO.title, subtitle: data?.hero?.subtitle || DEFAULT_HERO.subtitle };
  const heroImage = siteMediaUrl(data?.hero?.image);
  const programs = data?.programs || [];
  const initiatives = data?.initiatives || [];
  const join = data ? data.join : { enabled: true, intro: '' };
  const contact = data?.contact;
  const services = data?.services?.visible === false ? [] : (data?.services?.items || SERVICES.map((x) => x[0])).filter((k) => META[k]);
  // أثناء أول تحميل تظهر الروابط الأساسية فورًا وأقسامها بهيكل مؤقت، فلا يتغير الشريط فجأة
  const has = (value) => loading || Boolean(value);
  const sections = [
    has(programs.length) && ['programs', 'البرامج'],
    initiatives.length > 0 && ['initiatives', 'المبادرات'],
    data?.news?.length > 0 && ['news', 'الأخبار'],
    has(data?.faq?.length) && ['faq', 'الأسئلة الشائعة'],
    has(contact) && ['contact', 'تواصل معنا'],
    join.enabled && ['join', 'طلب الانضمام'],
  ].filter(Boolean);
  const links = [
    ...(services.length ? [{ to: '/services', label: 'الخدمات' }] : []),
    ...(data?.about ? [{ href: '#about', label: 'عن المركز' }] : []),
    ...sections.map(([id, label]) => ({ href: `#${id}`, label })),
  ];
  const chooseProgram = (id) => {
    setJoinProgram(id);
    document.getElementById('join')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const contactCards = contact ? [
    contact.phone && [Phone, 'اتصل بنا', contact.phone, `tel:${digits(contact.phone)}`, true],
    contact.whatsapp && [MessageCircle, 'واتساب', contact.whatsapp, waLink(contact.whatsapp), true],
    contact.email && [Mail, 'البريد الإلكتروني', contact.email, `mailto:${contact.email}`, true],
    contact.address && [MapPin, contact.mapUrl ? 'العنوان، افتح الخريطة' : 'العنوان', contact.address, contact.mapUrl],
  ].filter(Boolean) : [];
  const socials = Object.entries(contact?.socials || {}).filter(([, url]) => url);
  const stats = data?.stats ? [
    [data.stats.students, 'طالب وطالبة'], [data.stats.halaqas, 'حلقة'], [data.stats.sessions, 'جلسة مسجلة'], [data.stats.memorizedAyahs, 'آية محفوظة'],
  ].filter(([n]) => n > 0) : [];

  return (
    <div className={s.page}>
      <a href="#main" className={s.skip} data-print="hide">انتقل إلى المحتوى</a>
      <SiteHeader links={links} />

      <main id="main">
        <section id="top" className={s.hero}>
          <div className={`${s.container} ${s.heroGrid}`}>
            <div className={s.heroText}>
              <span className={s.heroBadge}><BookOpen size={16} aria-hidden="true" />تعليم القرآن الكريم</span>
              <h1>{hero.title}</h1>
              <p>{hero.subtitle}</p>
              <div className={s.heroActions}>
                {join.enabled && <a href="#join" className={s.btnAccent}>اطلب الانضمام</a>}
                {services.length > 0 && <Link to="/services" className={s.btnGhost}>الخدمات القرآنية المجانية</Link>}
              </div>
              <div className={s.install}><InstallAppButton variant="primary" /></div>
            </div>
            <div className={s.heroVisual} aria-hidden="true">
              {heroImage ? <img src={heroImage} alt="" className={s.heroImage} loading="eager" /> : <div className={s.heroMark}><img src={logo} alt="" width="200" height="205" /></div>}
            </div>
          </div>
          {failed && !data && <p className={`${s.container} ${s.offline}`} role="status">تعذر تحميل بعض محتوى الموقع الآن. يمكنك تسجيل الدخول أو إرسال طلب انضمام.</p>}
        </section>

        {services.length > 0 && (
          <nav className={`${s.container} ${s.quick}`} aria-label="خدمات سريعة">
            <ul>
              {TOP.filter((k) => services.includes(k)).map((k) => { const Icon = ICON[k]; return <li key={k}><Link to={`/services/${k}`}><Icon size={22} aria-hidden="true" /><span>{META[k][3] || META[k][1]}</span></Link></li>; })}
              <li><Link to="/services" className={s.quickAll}><ArrowLeft size={22} aria-hidden="true" /><span>كل الخدمات</span></Link></li>
            </ul>
          </nav>
        )}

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

        {has(programs.length) && (
          <Reveal id="programs" className={s.section}>
            <div className={s.container}>
              <SectionHead eyebrow="البرامج والحلقات" title="برامجنا المتاحة" text="اختر البرنامج المناسب واطلب الانضمام إليه مباشرة." />
              {loading ? <SkeletonCards height={300} /> : <div className={gridClass(programs.length)}>{programs.map((p) => <ProgramCard key={p.id} program={p} onChoose={join.enabled ? chooseProgram : null} />)}</div>}
            </div>
          </Reveal>
        )}

        {initiatives.length > 0 && (
          <Reveal id="initiatives" className={`${s.section} ${s.tinted}`}>
            <div className={s.container}>
              <SectionHead eyebrow="مبادرات واعد" title="شاركنا الخير" text={initiatives.some((i) => i.openToAll) ? 'المبادرات المفتوحة للجميع يمكنك المشاركة فيها من هنا بدون حساب.' : undefined} />
              <div className={gridClass(initiatives.length)}>{initiatives.map((i) => <InitiativeCard key={i.id} item={i} />)}</div>
            </div>
          </Reveal>
        )}

        {data?.features?.length > 0 && (
          <Reveal className={s.section}>
            <div className={s.container}>
              <SectionHead eyebrow="لماذا واعد" title="مميزات المركز" />
              <div className={s.cards}>
                {data.features.map((feature) => (
                  <article key={feature.title} className={s.feature}>
                    <span className={s.featureMark} aria-hidden="true"><Sparkles size={20} /></span>
                    <div><h3>{feature.title}</h3>{feature.text && <p>{feature.text}</p>}</div>
                  </article>
                ))}
              </div>
            </div>
          </Reveal>
        )}

        {stats.length > 0 && (
          <Reveal id="stats" className={s.statsBand}>
            <div className={s.container}>
              <h2>واعد بالأرقام</h2>
              <ul>{stats.map(([n, label]) => <li key={label}><strong>{new Intl.NumberFormat('ar-EG').format(n)}</strong><span>{label}</span></li>)}</ul>
            </div>
          </Reveal>
        )}

        {data?.news?.length > 0 && (
          <Reveal id="news" className={s.section}>
            <div className={s.container}>
              <SectionHead eyebrow="من أخبارنا" title="أخبار وإنجازات" />
              <div className={gridClass(data.news.length)}>
                {data.news.map((item) => (
                  <article key={item.id} className={s.mediaCard}>
                    {item.image && <div className={s.cover}><img src={siteMediaUrl(item.image)} alt={item.imageAlt || item.title} loading="lazy" /></div>}
                    <div className={s.mediaBody}>
                      {item.day && <time dateTime={item.day}>{dayText(item.day, true)}</time>}
                      <h3>{item.title}</h3>
                      {item.body && <p>{item.body}</p>}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </Reveal>
        )}

        {join.enabled && (
          <Reveal id="join" className={`${s.section} ${s.tinted}`}>
            <div className={`${s.container} ${s.joinGrid}`}>
              <div className={s.joinIntro}>
                <SectionHead start eyebrow="انضم إلينا" title="طلب الانضمام" text={join.intro || 'ثلاث خطوات قصيرة، وبعدها يتواصل معك فريق المركز.'} />
                <ol className={s.path}>{JOIN_STEPS.map(([Icon, title, text]) => <li key={title}><span><Icon size={20} aria-hidden="true" /></span><div><strong>{title}</strong><p>{text}</p></div></li>)}</ol>
              </div>
              <JoinForm programs={programs} program={joinProgram} onProgramChange={setJoinProgram} />
            </div>
          </Reveal>
        )}

        {has(data?.faq?.length) && (
          <Reveal id="faq" className={s.section}>
            <div className={`${s.container} ${s.faqGrid}`}>
              <div className={s.faqSide}>
                <SectionHead start eyebrow="استفسارات" title="الأسئلة الشائعة" text="إجابات سريعة عن أكثر ما يُسأل عنه." />
                {contact?.whatsapp && <a className={s.btnSoft} href={waLink(contact.whatsapp)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" />اسألنا على واتساب</a>}
              </div>
              {loading ? <SkeletonCards count={3} height={62} className={s.stackSkeleton} /> : <Faq items={data.faq} />}
            </div>
          </Reveal>
        )}

        {has(contact) && (
          <Reveal id="contact" className={s.section}>
            <div className={s.container}>
              <div className={s.contactPanel}>
                <SectionHead start eyebrow="نسعد بتواصلكم" title="تواصل معنا" text="للاستفسار عن الحلقات والمواعيد والبرامج." />
                <div className={s.contactSide}>
                  <button type="button" className={s.contactWrite} onClick={() => setWriting(true)}><MessageCircle size={20} aria-hidden="true" />اكتب رسالة للمركز</button>
                  {loading && <SkeletonCards count={2} height={76} />}
                  <ul className={s.contactList}>
                    {contactCards.map(([Icon, label, value, href, ltr]) => {
                      const body = <><span className={s.contactIcon}><Icon size={20} aria-hidden="true" /></span><span><small>{label}</small><strong dir={ltr ? 'ltr' : undefined}>{value}</strong></span></>;
                      const external = href?.startsWith('http');
                      return <li key={label}>{href ? <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{body}</a> : <div>{body}</div>}</li>;
                    })}
                  </ul>
                  {socials.length > 0 && <ul className={s.socials} aria-label="حسابات المركز">{socials.map(([key, url]) => <li key={key}><a href={url} target="_blank" rel="noopener noreferrer">{SOCIALS[key] || key}</a></li>)}</ul>}
                </div>
              </div>
            </div>
          </Reveal>
        )}
      </main>

      <SiteFooter services={services} sections={sections} contact={contact} loggedIn={hasSession()} />
      {writing && <ContactSheet contact={contact} onClose={() => setWriting(false)} />}
    </div>
  );
}
