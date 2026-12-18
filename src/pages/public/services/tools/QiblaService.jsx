import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Info, LocateFixed, MapPin, Smartphone } from 'lucide-react';
import Select from '../../../../components/ui/Select.jsx';
import { Btn, Field } from '../../../../components/ui/Controls.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { CITIES, qiblaBearing } from '../serviceData.js';
import { ar } from '../prayerUtils.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const CARDINALS = [[0, 'ش'], [90, 'ق'], [180, 'ج'], [270, 'غ']];
const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

function Compass({ bearing, heading }) {
  const dial = heading == null ? 0 : -heading;
  const diff = heading == null ? null : Math.abs(((bearing - heading + 540) % 360) - 180);
  const aligned = diff != null && diff < 5;
  return (
    <div className={`${t.compass} ${aligned ? t.aligned : ''}`}>
      {heading != null && <span className={t.phoneMark} aria-hidden="true" />}
      <svg viewBox="0 0 300 300" role="img" aria-label={`اتجاه القبلة ${ar(bearing.toFixed(0))} درجة من الشمال`}>
        <defs>
          <radialGradient id="dialFace" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#eef5f6" />
          </radialGradient>
        </defs>
        <g className={t.dial} style={{ transform: `rotate(${dial}deg)` }}>
          <circle cx="150" cy="150" r="140" fill="url(#dialFace)" stroke="var(--color-border)" strokeWidth="2" />
          {TICKS.map((d) => (
            <line key={d} x1="150" y1={d % 30 ? 18 : 14} x2="150" y2={d % 30 ? 26 : 34} stroke={d === 0 ? '#c2410c' : d % 30 ? '#b8c8cc' : '#6b8187'} strokeWidth={d % 30 ? 1.5 : 2.5} strokeLinecap="round" transform={`rotate(${d} 150 150)`} />
          ))}
          {CARDINALS.map(([d, l]) => (
            <text key={d} x="150" y="58" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${d} 150 150) rotate(${-d - dial} 150 58)`} className={d === 0 ? t.north : t.cardinal}>{l}</text>
          ))}
          <g transform={`rotate(${bearing} 150 150)`}>
            <line x1="150" y1="150" x2="150" y2="62" stroke="var(--color-teal)" strokeWidth="5" strokeLinecap="round" />
            <path d="M150 52 L140 72 L160 72 Z" fill="var(--color-teal)" />
            <g transform="translate(150 40)">
              <rect x="-13" y="-13" width="26" height="26" rx="4" fill="#17323a" transform={`rotate(${-bearing - dial})`} />
              <rect x="-13" y="-6" width="26" height="4" fill="#f5b820" transform={`rotate(${-bearing - dial})`} />
            </g>
          </g>
          <circle cx="150" cy="150" r="9" fill="var(--color-teal)" stroke="#fff" strokeWidth="3" />
        </g>
      </svg>
    </div>
  );
}

export default function QiblaService() {
  const [city, setCity] = useState(0);
  const [coords, setCoords] = useState(CITIES[0]);
  const [locating, setLocating] = useState('idle'); // idle | busy | denied
  const [heading, setHeading] = useState(null);
  const [sensor, setSensor] = useState('waiting'); // waiting | permission | active | unavailable
  const got = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const bearing = qiblaBearing(coords.lat, coords.lng);

  useEffect(() => {
    const f = (e) => {
      const v = e.webkitCompassHeading ?? (e.alpha == null ? null : 360 - e.alpha);
      if (v == null) return;
      got.current = true;
      setHeading(v);
      setSensor('active');
    };
    window.addEventListener('deviceorientationabsolute', f);
    window.addEventListener('deviceorientation', f);
    // iOS يتطلب إذنًا صريحًا؛ على الأجهزة بلا شاشة لمس لا يوجد مستشعر اتجاه عادةً
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    const needsPermission = attempt === 0 && touch && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
    const timer = setTimeout(() => { if (!got.current) setSensor(needsPermission ? 'permission' : 'unavailable'); }, 2000);
    return () => { clearTimeout(timer); window.removeEventListener('deviceorientationabsolute', f); window.removeEventListener('deviceorientation', f); };
  }, [attempt]);

  const askSensor = () => DeviceOrientationEvent.requestPermission?.()
    .then((r) => { if (r === 'granted') { setSensor('waiting'); setAttempt((n) => n + 1); } else setSensor('unavailable'); })
    .catch(() => setSensor('unavailable'));
  const locate = () => {
    if (!navigator.geolocation) { setLocating('denied'); return; }
    setLocating('busy');
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ name: 'موقعي الحالي', lat: p.coords.latitude, lng: p.coords.longitude }); setCity(-1); setLocating('idle'); },
      () => setLocating('denied'),
      { timeout: 10000 },
    );
  };
  const diff = heading == null ? null : Math.round(((bearing - heading + 540) % 360) - 180);

  return (
    <>
      <ServiceHead kind="qibla" />
      <div className={`${h.container} ${t.split} ${t.splitCompass}`}>
        <section className={`${t.panel} ${t.compassPanel}`} aria-label="البوصلة">
          <div className={`${t.sensorPill} ${t[`sensor_${sensor}`]}`} role="status">
            {sensor === 'active' ? <><CheckCircle2 size={16} aria-hidden="true" />البوصلة تعمل</> : sensor === 'waiting' ? <><Smartphone size={16} aria-hidden="true" />جاري قراءة مستشعر الاتجاه…</> : sensor === 'permission' ? <><Smartphone size={16} aria-hidden="true" />يلزم السماح بمستشعر الاتجاه</> : <><Info size={16} aria-hidden="true" />لا يتوفر مستشعر اتجاه — استخدم الزاوية</>}
          </div>
          <Compass bearing={bearing} heading={heading} />
          <div className={t.bearingRead}>
            <strong>{ar(bearing.toFixed(1))}°</strong>
            <span>من الشمال الجغرافي باتجاه عقارب الساعة</span>
          </div>
          {sensor === 'active' && (
            <p className={`${t.turnHint} ${Math.abs(diff) < 5 ? t.turnOk : ''}`} aria-live="polite">
              {Math.abs(diff) < 5 ? 'أنت تتجه نحو القبلة' : diff > 0 ? `استدر يمينًا ${ar(Math.abs(diff))}°` : `استدر يسارًا ${ar(Math.abs(diff))}°`}
            </p>
          )}
          {sensor === 'permission' && <Btn icon={Smartphone} onClick={askSensor}>تفعيل البوصلة</Btn>}
        </section>

        <aside className={t.panel} aria-label="الموقع والإرشادات">
          <h2 className={t.panelTitle}>موقعك</h2>
          <Field label="المدينة">
            <Select aria-label="المدينة" value={city} onChange={(e) => { const i = Number(e.target.value); setCity(i); if (i >= 0) setCoords(CITIES[i]); }}>
              {city === -1 && <option value={-1}>موقعي الحالي</option>}
              {CITIES.map((x, i) => <option key={x.name} value={i}>{x.name}</option>)}
            </Select>
          </Field>
          <Btn variant="outline" icon={LocateFixed} onClick={locate} disabled={locating === 'busy'}>{locating === 'busy' ? 'جاري تحديد الموقع…' : 'استخدام موقعي'}</Btn>
          {locating === 'denied' && <p className={t.warn}>تعذر الوصول إلى الموقع. اختر أقرب مدينة من القائمة.</p>}
          <p className={t.coords}><MapPin size={14} aria-hidden="true" />{coords.name} · {ar(coords.lat.toFixed(3))}، {ar(coords.lng.toFixed(3))}</p>
          <div className={t.steps}>
            <h3>للحصول على قراءة دقيقة</h3>
            <ol>
              <li>ضع الهاتف أفقيًا بعيدًا عن المعادن والأجهزة المغناطيسية.</li>
              <li>حرّك الهاتف في شكل رقم ٨ عدة مرات لمعايرة المستشعر.</li>
              <li>دوّر جسمك حتى يصبح سهم القبلة أعلى البوصلة.</li>
            </ol>
            <p className={t.hint}>بدون مستشعر: الزاوية الظاهرة مقيسة من الشمال الجغرافي، ويمكن مطابقتها مع أي بوصلة.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
