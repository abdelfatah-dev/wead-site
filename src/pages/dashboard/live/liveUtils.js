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

// قيمة datetime-local بتوقيت الجهاز
export function localInput(date = new Date(Date.now() + 15 * 60 * 1000)) {
  const d = new Date(date);
  d.setSeconds(0, 0);
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// أنواع الاجتماعات المتاحة لكل دور (الخادم يتحقق مرة أخرى)
export const typesFor = (role) => {
  if (role === 'admin') return ['halaqa', 'recitation_individual', 'recitation_group', 'staff', 'temporary'];
  if (role === 'supervisor') return ['halaqa', 'recitation_individual', 'recitation_group', 'staff', 'temporary'];
  if (role === 'teacher') return ['halaqa', 'recitation_individual', 'recitation_group', 'temporary'];
  return [];
};

export const startsSoon = (m) => m.status === 'scheduled' && new Date(m.scheduledStart) - Date.now() < 15 * 60 * 1000;
