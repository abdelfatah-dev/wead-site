// تسميات ومساعدات WAED Live
export const TYPE = {
  halaqa: 'حلقة مباشرة',
  recitation_individual: 'تسميع فردي',
  recitation_group: 'تسميع جماعي',
  staff: 'اجتماع الطاقم',
  temporary: 'اجتماع مؤقت',
};
export const STATUS = {
  scheduled: ['مجدول', 'info'],
  live: ['جارٍ الآن', 'success'],
  ended: ['انتهى', 'neutral'],
  cancelled: ['ملغى', 'warning'],
};
export const END_REASON = { host: 'أنهاه المضيف', empty: 'انتهى بخروج الجميع', expired: 'انتهى تلقائيًا بعد موعده', stale: 'أُغلق لعدم النشاط', media: 'توقف خادم البث' };
export const ATT = { present: 'حاضر', late: 'متأخر', absent: 'غائب', excused: 'غياب بعذر' };

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const ar = (n) => String(n ?? 0).replace(/\d/g, (d) => DIGITS[d]);
export const when = (d) => (d ? new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(d)) : '—');
export const timeOnly = (d) => (d ? new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' }).format(new Date(d)) : '—');
export const minutes = (sec) => `${ar(Math.round((sec || 0) / 60))} دقيقة`;

const pad = (x) => String(x).padStart(2, '0');
// الأيام بتوقيت المركز (القاهرة) بصيغة YYYY-MM-DD
export const dayKey = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));
export const addDays = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayFormat = (options) => { const f = new Intl.DateTimeFormat('ar-EG', { timeZone: 'UTC', ...options }); return (day) => f.format(new Date(`${day}T12:00:00Z`)); };
export const weekdayShort = dayFormat({ weekday: 'long' });
export const dayNumber = dayFormat({ day: 'numeric' });
export const monthShort = dayFormat({ month: 'short' });
const longDay = dayFormat({ weekday: 'long', day: 'numeric', month: 'long' });
export function dayTitle(day) {
  const now = dayKey();
  if (day === now) return `النهارده — ${longDay(day)}`;
  if (day === addDays(now, 1)) return `بكرة — ${longDay(day)}`;
  if (day === addDays(now, -1)) return `امبارح — ${longDay(day)}`;
  return longDay(day);
}
// «بعد ٢٠ دقيقة» للمواعيد القريبة فقط
export function untilText(date) {
  const min = Math.round((new Date(date) - Date.now()) / 60000);
  if (min < -1) return min > -360 ? 'فات ميعاده' : '';
  if (min <= 1) return 'دلوقتي';
  if (min < 60) return `بعد ${ar(min)} دقيقة`;
  if (min < 6 * 60) return `بعد ${ar(Math.floor(min / 60))} س${min % 60 ? ` و${ar(min % 60)} د` : ''}`;
  return '';
}
// اليوم والساعة (بتوقيت الجهاز) لموعد جديد: أقرب خمس دقائق بعد ربع ساعة
export function nextSlot() {
  const d = new Date(Math.ceil((Date.now() + 15 * 60000) / 300000) * 300000);
  return { day: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

// أنواع الاجتماعات المتاحة لكل دور (الخادم يتحقق مرة أخرى)
export const typesFor = (role) => {
  if (role === 'admin') return ['halaqa', 'recitation_individual', 'recitation_group', 'staff', 'temporary'];
  if (role === 'supervisor') return ['halaqa', 'recitation_individual', 'recitation_group', 'staff', 'temporary'];
  if (role === 'teacher') return ['halaqa', 'recitation_individual', 'recitation_group', 'temporary'];
  return [];
};

export const startsSoon = (m) => m.status === 'scheduled' && new Date(m.scheduledStart) - Date.now() < 15 * 60 * 1000;
