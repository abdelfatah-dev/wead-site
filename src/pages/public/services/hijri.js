// أدوات التاريخ الهجري (أم القرى في المتصفح + التصحيح المحلي بالأيام)
const PARTS = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' });
export const MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
const DAY = 864e5;
const noon = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export function hijriParts(date = new Date(), offset = 0) {
  const p = Object.fromEntries(PARTS.formatToParts(add(noon(date), offset)).map((x) => [x.type, x.value]));
  return { d: Number(p.day), m: Number(p.month), y: parseInt(p.year, 10) };
}

// هجري → ميلادي: تقدير ثم مطابقة باليوم. null إن لم يوجد اليوم (٣٠ في شهر ٢٩ يومًا)
export function toGregorian({ y, m, d }, offset = 0) {
  const epoch = new Date(622, 6, 19, 12);
  const guess = add(epoch, Math.round((y - 1) * 354.36707 + (m - 1) * 29.530589 + d - 1));
  for (let i = -5; i <= 5; i += 1) {
    const x = add(guess, i);
    const h = hijriParts(x, offset);
    if (h.y === y && h.m === m && h.d === d) return x;
  }
  return null;
}

export const EVENTS = [
  [1, 1, 'بداية العام الهجري'], [1, 9, 'تاسوعاء', 'يُستحب صيامه مع عاشوراء'], [1, 10, 'عاشوراء', 'يُستحب صيامه'],
  [9, 1, 'أول رمضان'], [9, 21, 'العشر الأواخر من رمضان', 'تبدأ ليلتها مغرب اليوم السابق'], [10, 1, 'عيد الفطر'], [10, 2, 'صيام ست من شوال', 'في أي أيام الشهر بعد العيد'],
  [12, 1, 'عشر ذي الحجة'], [12, 9, 'يوم عرفة', 'يُستحب صيامه لغير الحاج'], [12, 10, 'عيد الأضحى'], [12, 11, 'أيام التشريق', 'ثلاثة أيام، لا صيام فيها'],
];

// المناسبات القادمة مرتبة، ومعها أقرب أيام بيض
export function upcoming(now = new Date(), offset = 0, count = 6) {
  const base = noon(now);
  const h = hijriParts(base, offset);
  const days = (date) => Math.round((noon(date) - base) / DAY);
  const list = [];
  for (const y of [h.y, h.y + 1]) for (const [m, d, name, note] of EVENTS) {
    const date = toGregorian({ y, m, d }, offset);
    if (date && days(date) >= 0) list.push({ name, note, date, days: days(date), hijri: `${d} ${MONTHS[m - 1]} ${y}` });
  }
  const white = Array.from({ length: 3 }, (_, i) => ({ y: h.m + i > 12 ? h.y + 1 : h.y, m: ((h.m + i - 1) % 12) + 1, d: 13 }))
    .filter((x) => x.m !== 9 && x.m !== 12).map((x) => ({ x, date: toGregorian(x, offset) })).find((w) => w.date && days(w.date) >= 0);
  if (white) list.push({ name: 'الأيام البيض', note: 'الثالث عشر والرابع عشر والخامس عشر، يُستحب صيامها', date: white.date, days: days(white.date), hijri: `13 ${MONTHS[white.x.m - 1]} ${white.x.y}` });
  return list.sort((a, b) => a.days - b.days).slice(0, count);
}
