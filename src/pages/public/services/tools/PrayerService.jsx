import { Fragment, useEffect, useMemo, useState } from 'react';
import { Bell, BellOff, CalendarRange, Clock, MapPin, Moon, Printer, Settings2 } from 'lucide-react';
import Select from '../../../../components/ui/Select.jsx';
import { Btn, Field, Segmented, Sheet, Stepper } from '../../../../components/ui/Controls.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { hijriText, read, write } from '../serviceData.js';
import { methodFor, placeOf } from '../places.js';
import { usePrayerAlert } from '../prayerAlert.js';
import PlaceField from './PlaceField.jsx';
import { METHODS, PRAYERS, clockOf, countdown, dayTimes, duhaTimes, extraTimes, nextPrayer, time12 } from '../prayerUtils.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const MONTH_FMT = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' });
const DAY_FMT = new Intl.DateTimeFormat('ar-EG', { weekday: 'short', day: 'numeric' });

export default function PrayerService() {
  const [city, setCity] = useState(() => read('prayer-city', 0));
  const [method, setMethod] = useState(() => read('prayer-method', 'Egypt'));
  const [asr, setAsr] = useState(() => read('prayer-asr', 'Standard'));
  const [tune, setTune] = useState(() => read('prayer-tune', {}));
  const [view, setView] = useState('today');
  const [settings, setSettings] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const x = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(x); }, []);
  const place = placeOf(city);
  const tuneKey = `${asr}:${JSON.stringify(tune)}`;
  const chooseCity = (v) => { write('prayer-city', v); const m = methodFor(placeOf(v)); write('prayer-method', m); setCity(v); setMethod(m); };
  const dayKey = now.toDateString();
  const minute = Math.floor(now.getTime() / 60000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const today = useMemo(() => dayTimes(city, method, new Date()), [city, method, dayKey, tuneKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const extra = useMemo(() => extraTimes(city, method, new Date()), [city, method, dayKey, tuneKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const next = useMemo(() => nextPrayer(city, method, new Date()), [city, method, minute, tuneKey]);
  const alert = usePrayerAlert(next);
  const month = useMemo(() => {
    const d = new Date(now.getFullYear(), now.getMonth(), 1);
    const rows = [];
    while (d.getMonth() === now.getMonth()) { rows.push({ date: new Date(d), times: dayTimes(city, method, new Date(d)).text }); d.setDate(d.getDate() + 1); }
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, method, dayKey, tuneKey]);
  const methodName = METHODS.find((m) => m[0] === method)?.[1];
  const duha = duhaTimes(today.stamps);
  const passed = (k) => today.stamps[k] <= now.getTime();

  return (
    <>
      <ServiceHead kind="prayer">
        <Btn variant="outline" icon={Settings2} onClick={() => setSettings(true)}>{place.name}</Btn>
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
          <p className={t.nextMeta}><MapPin size={14} aria-hidden="true" />{place.name} · {hijriText(now, read('hijri-offset', 0))}</p>
        </section>

        <div className={t.rowBetween}>
          <Segmented label="عرض المواقيت" value={view} onChange={setView} options={[{ value: 'today', label: 'اليوم', icon: Clock }, { value: 'month', label: 'الجدول الشهري', icon: CalendarRange }]} />
          {view === 'month' && <Btn variant="outline" icon={Printer} onClick={() => window.print()}>طباعة</Btn>}
        </div>

        {view === 'today' ? (
          <div className={t.split}>
          <ol className={t.prayerList}>
            {PRAYERS.map(([k, name]) => {
              const isNext = !next.tomorrow && next.key === k;
              return (
                <Fragment key={k}>
                  <li className={`${isNext ? t.prayerNext : ''} ${passed(k) ? t.prayerPast : ''} ${k === 'sunrise' ? t.prayerSun : ''}`}>
                    <span className={t.prayerName}>{name}{isNext && <em>القادمة</em>}</span>
                    <strong>{time12(today.text[k])}</strong>
                  </li>
                  {k === 'sunrise' && (
                    <li className={`${t.prayerSun} ${now.getTime() > duha.to ? t.prayerPast : ''}`}>
                      <span className={t.prayerName}>الضحى{now.getTime() >= duha.from && now.getTime() <= duha.to && <em>وقتها الآن</em>}</span>
                      <strong>{time12(clockOf(duha.from, today.tz))}</strong>
                    </li>
                  )}
                </Fragment>
              );
            })}
          </ol>
          <aside className={t.panel} aria-label="أوقات تهمك">
            <h2 className={t.panelTitle}><Moon size={18} aria-hidden="true" /> أوقات تهمك</h2>
            <ul className={t.extraTimes}>{extra.map((x) => <li key={x.name}><span><strong>{x.name}</strong><small>{x.note}</small></span><b>{time12(x.text)}</b></li>)}</ul>
            <Btn variant={alert.on ? 'soft' : 'outline'} icon={alert.on ? Bell : BellOff} aria-pressed={alert.on} onClick={alert.toggle}>{alert.on ? 'التنبيه يعمل' : 'نبهني عند دخول الوقت'}</Btn>
            <p className={t.hint}>{alert.blocked ? 'المتصفح يمنع الإشعارات لهذا الموقع. فعّلها من إعدادات المتصفح ثم أعد المحاولة.' : 'التنبيه يعمل طالما صفحة المواقيت مفتوحة.'}</p>
          </aside>
          </div>
        ) : (
          <div className={t.tableWrap}>
            <table className={t.table}>
              <caption>مواقيت {MONTH_FMT.format(now)} — {place.name}</caption>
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
        <Sheet title="إعدادات المواقيت" onClose={() => setSettings(false)} footer={<Btn block large onClick={() => setSettings(false)}>تم</Btn>}>
          <PlaceField value={city} onChange={chooseCity} />
          <Field label="طريقة الحساب">
            <Select aria-label="طريقة الحساب" value={method} onChange={(e) => { setMethod(e.target.value); write('prayer-method', e.target.value); }}>
              {METHODS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </Select>
          </Field>
          <Field label="وقت العصر">
            <Segmented full label="وقت العصر" value={asr} onChange={(v) => { write('prayer-asr', v); setAsr(v); }} options={[{ value: 'Standard', label: 'الجمهور' }, { value: 'Hanafi', label: 'الحنفي' }]} />
          </Field>
          <details className={t.tune}>
            <summary>تعديل بالدقائق ليطابق مسجدك</summary>
            {PRAYERS.map(([k, name]) => (
              <Field key={k} label={name}><Stepper label={`دقائق ${name}`} min={-15} max={15} value={tune[k] || 0} onChange={(v) => { const n = { ...tune, [k]: Number(v) || 0 }; write('prayer-tune', n); setTune(n); }} /></Field>
            ))}
          </details>
        </Sheet>
      )}
    </>
  );
}
