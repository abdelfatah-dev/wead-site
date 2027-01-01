import { PrayTime } from 'praytime';
import { placeOf } from './places.js';
import { read } from './storage.js';

// حساب PrayTime المعتمد في الخدمة؛ format('x') يعيد الطوابع الزمنية للعد التنازلي والأوقات المشتقة.
export const PRAYERS = [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
export const METHODS = [['Egypt', 'الهيئة المصرية العامة للمساحة'], ['Makkah', 'أم القرى'], ['MWL', 'رابطة العالم الإسلامي'], ['Karachi', 'جامعة العلوم الإسلامية بكراتشي'], ['ISNA', 'الجمعية الإسلامية لأمريكا الشمالية']];

export function dayTimes(cityIndex, method, date = new Date()) {
  const c = placeOf(cityIndex);
  const make = () => {
    const pt = new PrayTime(method).location([c.lat, c.lng]).timezone(c.tz).tune(read('prayer-tune', {}));
    if (read('prayer-asr', 'Standard') === 'Hanafi') pt.adjust({ asr: 'Hanafi' });
    return pt;
  };
  return { text: make().getTimes(date), stamps: make().format('x').getTimes(date), tz: c.tz };
}

// صلاة الضحى: من ارتفاع الشمس (ربع ساعة بعد الشروق) إلى قبيل الظهر بعشر دقائق
export const duhaTimes = (stamps) => ({ from: stamps.sunrise + 15 * 60000, to: stamps.dhuhr - 10 * 60000 });
export const clockOf = (at, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date(at));

const nextDay = (date) => { const d = new Date(date); d.setDate(d.getDate() + 1); return d; };

// الصلاة القادمة (بدون الشروق) مع الانتقال لفجر اليوم التالي بعد العشاء
export function nextPrayer(cityIndex, method, now = new Date()) {
  const today = dayTimes(cityIndex, method, now);
  for (const [key, name] of PRAYERS) {
    if (key === 'sunrise') continue;
    if (today.stamps[key] > now.getTime()) return { key, name, at: today.stamps[key], text: today.text[key], tomorrow: false };
  }
  const t = dayTimes(cityIndex, method, nextDay(now));
  return { key: 'fajr', name: 'الفجر', at: t.stamps.fajr, text: t.text.fajr, tomorrow: true };
}

// أوقات مشتقة: الإمساك وآخر الضحى ومنتصف الليل والثلث الأخير (الليل من المغرب إلى فجر الغد)
export function extraTimes(cityIndex, method, now = new Date()) {
  const { stamps, tz } = dayTimes(cityIndex, method, now);
  const fajr = dayTimes(cityIndex, method, nextDay(now)).stamps.fajr;
  const night = fajr - stamps.maghrib;
  return [
    ['الإمساك', stamps.fajr - 10 * 60000, 'قبل الفجر بعشر دقائق، احتياطًا للصائم'],
    ['آخر وقت الضحى', duhaTimes(stamps).to, 'قبل الظهر بعشر دقائق تقريبًا'],
    ['منتصف الليل', stamps.maghrib + night / 2, 'منتصف ما بين المغرب والفجر'],
    ['الثلث الأخير', stamps.maghrib + (night * 2) / 3, 'أفضل وقت لقيام الليل والدعاء'],
  ].map(([name, at, note]) => ({ name, note, text: clockOf(at, tz) }));
}

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
export function countdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), sec = total % 60;
  return ar(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`);
}
// "16:59" → "٤:٥٩ م"
export function time12(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return hhmm;
  const [h, m] = hhmm.split(':').map(Number);
  return `${ar(((h + 11) % 12) + 1)}:${ar(String(m).padStart(2, '0'))} ${h < 12 ? 'ص' : 'م'}`;
}
