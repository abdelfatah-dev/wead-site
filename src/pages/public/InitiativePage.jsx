import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, Check, Clock, Flame, Share2, Star, Users } from 'lucide-react';
import { hasSession } from '../../services/api.js';
import { checkinOpenInitiative, getOpenInitiative, guestToken, joinOpenInitiative, saveGuestToken, siteMediaUrl } from '../../services/siteApi.js';
import { usePublicSite } from '../../services/publicSite.js';
import SiteFooter from '../../components/layout/SiteFooter.jsx';
import SiteHeader from '../../components/layout/SiteHeader.jsx';
import CoverArt from '../../components/ui/CoverArt.jsx';
import Loader from '../../components/ui/Loader.jsx';
import { META } from './services/serviceMeta.js';
import { dayText } from './publicFormat.js';
import h from './PublicHome.module.css';
import f from './JoinForm.module.css';
import s from './InitiativePage.module.css';

const ar = (n) => new Intl.NumberFormat('ar-EG', { useGrouping: false }).format(n);
const hhmm = (t) => (t ? `${ar(((Number(t.slice(0, 2)) + 11) % 12) + 1)}:${ar(t.slice(3)[0])}${ar(t.slice(4))} ${Number(t.slice(0, 2)) < 12 ? 'ص' : 'م'}` : '');
const LINKS = [{ to: '/', label: 'الرئيسية', end: true }, { to: '/services', label: 'الخدمات' }, { href: '/#join', label: 'طلب الانضمام' }];

function statusText(state) {
  return {
    not_started: `تبدأ المبادرة قريبًا بإذن الله.`, ended: 'انتهت المبادرة، تقبل الله من الجميع.',
    before_window: `التسجيل اليوم يبدأ ${hhmm(state.opensAt)}.`, closed_today: `انتهى تسجيل اليوم (حتى ${hhmm(state.closesAt)}). نلتقي غدًا بإذن الله.`, inactive: 'المبادرة متوقفة حاليًا.',
  }[state.state];
}

// آخر ١٤ يومًا من المبادرة: يوم مسجل أو فائت
function Days({ item }) {
  const today = item.windowState.day;
  const list = [];
  for (let d = new Date(`${today}T12:00:00Z`), i = 0; i < 14; i += 1, d.setUTCDate(d.getUTCDate() - 1)) {
    const key = d.toISOString().slice(0, 10);
    if (key >= item.startDay && key <= item.endDay) list.unshift(key);
  }
  return <ol className={s.days} aria-label="آخر الأيام">{list.map((d) => { const on = item.me.days.includes(d); return <li key={d} className={on ? s.dayOn : ''} aria-label={`${dayText(d)}: ${on ? 'مسجل' : 'غير مسجل'}`}>{on ? <Check size={16} aria-hidden="true" /> : ar(Number(d.slice(8)))}</li>; })}</ol>;
}

// صفحة مبادرة مفتوحة للجميع: مشاركة بالاسم فقط، وتسجيل يومي بضغطة
export default function InitiativePage() {
  const { id } = useParams();
  const { data: site } = usePublicSite();
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const load = useCallback(() => getOpenInitiative(id).then((x) => { setItem(x); setError(''); }).catch((e) => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (item?.name) document.title = `${item.name} | واعد`; }, [item?.name]);

  const run = async (action) => {
    setBusy(true); setProblem('');
    try { const data = await action(); if (data.token) saveGuestToken(id, data.token); setItem(data); } catch (e) {
      setProblem(e.message);
      if (e.code === 'GUEST_REQUIRED' && guestToken(id)) { saveGuestToken(id, ''); load(); }
    } finally { setBusy(false); }
  };
  const join = (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) { setProblem('اكتب اسمك أولًا.'); return; }
    run(() => joinOpenInitiative(id, form));
  };
  const image = site?.initiatives?.find((x) => String(x.id) === id)?.image;
  const services = site?.services?.visible === false ? [] : (site?.services?.items || Object.keys(META));
  const share = () => {
    const data = { title: item.name, url: window.location.href };
    if (navigator.share) navigator.share(data).catch(() => {}); else window.open(`https://wa.me/?text=${encodeURIComponent(`${item.name}\n${window.location.href}`)}`, '_blank', 'noopener');
  };
  const state = item?.windowState;
  const closed = item && ['ended', 'inactive'].includes(state.state);

  return (
    <div className={`${h.page} ${s.page}`}>
      <SiteHeader links={LINKS} />
      <main className={`${h.container} ${s.main}`}>
        <Link to="/#initiatives" className={s.back}><ArrowRight size={16} aria-hidden="true" />كل المبادرات</Link>
        {!item && !error && <Loader page text="جاري فتح المبادرة" />}
        {error && !item && <div className={f.card}><h1 className={f.title}>المبادرة غير متاحة</h1><p>{error}</p><div className={f.actions}><button type="button" className={f.next} onClick={load}>إعادة المحاولة</button></div></div>}
        {item && (
          <div className={s.grid}>
            <section className={s.info}>
              <div className={s.cover}>{image ? <img src={siteMediaUrl(image)} alt="" /> : <CoverArt seed={String(item.id)} icon={Star} height="100%" />}</div>
              <h1>{item.name}</h1>
              {item.description && <p className={s.desc}>{item.description}</p>}
              <ul className={s.facts}>
                <li><CalendarDays size={18} aria-hidden="true" />من {dayText(item.startDay)} إلى {dayText(item.endDay)}</li>
                <li><Clock size={18} aria-hidden="true" />التسجيل يوميًا من {hhmm(state.opensAt)} إلى {hhmm(state.closesAt)}</li>
                {item.participants > 0 && <li><Users size={18} aria-hidden="true" />المشاركون {ar(item.participants)}، سجّل منهم اليوم {ar(item.today)}</li>}
              </ul>
              <button type="button" className={f.back} onClick={share}><Share2 size={18} aria-hidden="true" />ادعُ غيرك للمشاركة</button>
            </section>

            {item.me ? (
              <section className={`${f.card} ${s.mine}`} aria-live="polite">
                <h2>أهلًا {item.me.name}</h2>
                <button type="button" className={`${s.check} ${item.me.doneToday ? s.checked : ''}`} disabled={busy || item.me.doneToday || !state.open} onClick={() => run(() => checkinOpenInitiative(id))}>
                  <Check size={38} aria-hidden="true" /><span>{item.me.doneToday ? 'سُجّل اليوم' : busy ? 'جاري التسجيل' : 'سجّل اليوم'}</span>
                </button>
                {!item.me.doneToday && !state.open && <p>{statusText(state)}</p>}
                {item.me.doneToday && <p>تقبل الله منك. نلتقي غدًا بإذن الله.</p>}
                <ul className={s.score}>
                  <li><strong>{ar(item.me.total)}</strong>يوم مسجل</li><li><strong>{ar(item.me.streak)}</strong><Flame size={15} aria-hidden="true" />متتالية</li><li><strong>{ar(item.me.points)}</strong>نقطة</li>
                </ul>
                <Days item={item} />
                {problem && <p className={f.error} role="alert">{problem}</p>}
                <p className={f.foot}>مشاركتك محفوظة على هذا الجهاز وهذا المتصفح.</p>
              </section>
            ) : closed ? <section className={`${f.card} ${s.mine}`}><h2>{statusText(state)}</h2></section> : (
              <form className={f.card} onSubmit={join} noValidate>
                <h2 className={f.title}>شارك معنا</h2>
                <label className={f.field}><span>اسمك</span><input value={form.name} maxLength={60} autoComplete="name" onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                <label className={f.field}><span>رقم الهاتف (اختياري)</span><input type="tel" inputMode="tel" dir="ltr" maxLength={16} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
                <div className={f.trap} aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></label></div>
                {problem && <p className={f.error} role="alert">{problem}</p>}
                <div className={f.actions}><button type="submit" className={f.next} disabled={busy}>{busy ? 'جاري التسجيل...' : 'أشارك في المبادرة'}</button></div>
                <p className={f.foot}>اسمك ورقمك يظهران لإدارة المركز فقط، ولا يظهران لباقي المشاركين.</p>
              </form>
            )}
          </div>
        )}
      </main>
      <SiteFooter services={services} contact={site?.contact} loggedIn={hasSession()} />
    </div>
  );
}
