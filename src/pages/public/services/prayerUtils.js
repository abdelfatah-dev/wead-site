import { PrayTime } from 'praytime';
import { CITIES } from './serviceData.js';

// نفس حساب PrayTime المعتمد في الخدمة؛ format('x') يعيد الطوابع الزمنية لحساب الصلاة القادمة والعد التنازلي.
export const PRAYERS = [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
export const METHODS = [['Egypt', 'الهيئة المصرية العامة للمساحة'], ['Makkah', 'أم القرى'], ['MWL', 'رابطة العالم الإسلامي']];

export function dayTimes(cityIndex, method, date = new Date()) {
  const c = CITIES[cityIndex] || CITIES[0];
  const pt = new PrayTime(method).location([c.lat, c.lng]).timezone(c.tz);
  const text = pt.getTimes(date);
  const stamps = new PrayTime(method).location([c.lat, c.lng]).timezone(c.tz).format('x').getTimes(date);
  return { text, stamps };
}

// الصلاة القادمة (بدون الشروق) مع الانتقال لفجر اليوم التالي بعد العشاء
export function nextPrayer(cityIndex, method, now = new Date()) {
  const today = dayTimes(cityIndex, method, now);
  for (const [key, name] of PRAYERS) {
    if (key === 'sunrise') continue;
    if (today.stamps[key] > now.getTime()) return { key, name, at: today.stamps[key], text: today.text[key], tomorrow: false };
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const t = dayTimes(cityIndex, method, tomorrow);
  return { key: 'fajr', name: 'الفجر', at: t.stamps.fajr, text: t.text.fajr, tomorrow: true };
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
