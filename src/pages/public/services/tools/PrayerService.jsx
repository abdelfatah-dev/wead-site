import { useEffect, useMemo, useState } from 'react';
import { CalendarRange, Clock, MapPin, Printer, Settings2 } from 'lucide-react';
import Select from '../../../../components/ui/Select.jsx';
import { Btn, Field, Segmented, Sheet } from '../../../../components/ui/Controls.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { CITIES, hijriText, read, write } from '../serviceData.js';
import { METHODS, PRAYERS, countdown, dayTimes, nextPrayer, time12 } from '../prayerUtils.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const MONTH_FMT = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' });
const DAY_FMT = new Intl.DateTimeFormat('ar-EG', { weekday: 'short', day: 'numeric' });

export default function PrayerService() {
  const [city, setCity] = useState(() => read('prayer-city', 0));
  const [method, setMethod] = useState(() => read('prayer-method', 'Egypt'));
  const [view, setView] = useState('today');
  const [settings, setSettings] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const x = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(x); }, []);
  const dayKey = now.toDateString();
  const minute = Math.floor(now.getTime() / 60000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const today = useMemo(() => dayTimes(city, method, new Date()), [city, method, dayKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const next = useMemo(() => nextPrayer(city, method, new Date()), [city, method, minute]);
  const month = useMemo(() => {
    const d = new Date(now.getFullYear(), now.getMonth(), 1);
    const rows = [];
    while (d.getMonth() === now.getMonth()) { rows.push({ date: new Date(d), times: dayTimes(city, method, new Date(d)).text }); d.setDate(d.getDate() + 1); }
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, method, dayKey]);
  const methodName = METHODS.find((m) => m[0] === method)?.[1];
  const passed = (k) => today.stamps[k] <= now.getTime();

  return (
    <>
      <ServiceHead kind="prayer">
        <Btn variant="outline" icon={Settings2} onClick={() => setSettings(true)}>{CITIES[city]?.name}</Btn>
      </ServiceHead>
      <div className={`${h.container} ${t.stack}`}>
        <section className={t.nextCard} aria-live="polite">
          <div className={t.nextMain}>
            <p className={t.kickerLight}>الصلاة القادمة{next.tomorrow ? ' · غدًا' : ''}</p>
            <h2>{next.name}</h2>
            <p className={t.nextAt}>{time12(next.text)}</p>
          </div>
          <div className={t.nextCount}>
            <span>الوقت المتبقي</span>
            <strong>{countdown(next.at - now.getTime())}</strong>
          </div>
          <p className={t.nextMeta}><MapPin size={14} aria-hidden="true" />{CITIES[city]?.name} · {hijriText(now, read('hijri-offset', 0))}</p>
        </section>

        <div className={t.rowBetween}>
          <Segmented label="عرض المواقيت" value={view} onChange={setView} options={[{ value: 'today', label: 'اليوم', icon: Clock }, { value: 'month', label: 'الجدول الشهري', icon: CalendarRange }]} />
          {view === 'month' && <Btn variant="outline" icon={Printer} onClick={() => window.print()}>طباعة</Btn>}
        </div>

        {view === 'today' ? (
          <ol className={t.prayerList}>
            {PRAYERS.map(([k, name]) => {
              const isNext = !next.tomorrow && next.key === k;
              return (
                <li key={k} className={`${isNext ? t.prayerNext : ''} ${passed(k) ? t.prayerPast : ''} ${k === 'sunrise' ? t.prayerSun : ''}`}>
                  <span className={t.prayerName}>{name}{isNext && <em>القادمة</em>}</span>
                  <strong>{time12(today.text[k])}</strong>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className={t.tableWrap}>
            <table className={t.table}>
              <caption>مواقيت {MONTH_FMT.format(now)} — {CITIES[city]?.name}</caption>
              <thead><tr><th scope="col">اليوم</th>{PRAYERS.map(([k, n]) => <th key={k} scope="col">{n}</th>)}</tr></thead>
              <tbody>
                {month.map((r) => {
                  const isToday = r.date.toDateString() === dayKey;
                  return (
                    <tr key={r.date.getDate()} className={isToday ? t.rowToday : ''} aria-current={isToday ? 'date' : undefined}>
                      <th scope="row">{DAY_FMT.format(r.date)}</th>
                      {PRAYERS.map(([k]) => <td key={k}>{time12(r.times[k])}</td>)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className={t.hint}>مواقيت حسابية بطريقة {methodName} عبر PrayTime، وليست بديلًا عن الجدول الرسمي المحلي، وقد تختلف دقائق حسب الجهة المعتمدة.</p>
      </div>

      {settings && (
        <Sheet title="إعدادات المواقيت" subtitle="تُحفظ على هذا الجهاز" onClose={() => setSettings(false)} footer={<Btn block large onClick={() => setSettings(false)}>تم</Btn>}>
          <Field label="المدينة">
            <Select aria-label="المدينة" value={city} onChange={(e) => { const v = Number(e.target.value); setCity(v); write('prayer-city', v); }}>
              {CITIES.map((x, i) => <option value={i} key={x.name}>{x.name}</option>)}
            </Select>
          </Field>
          <Field label="طريقة الحساب">
            <Select aria-label="طريقة الحساب" value={method} onChange={(e) => { setMethod(e.target.value); write('prayer-method', e.target.value); }}>
              {METHODS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </Select>
          </Field>
        </Sheet>
      )}
    </>
  );
}
