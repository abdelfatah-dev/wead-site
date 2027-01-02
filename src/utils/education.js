// تسميات وأدوات العرض للمتابعة التعليمية (مطابقة لقيم الـbackend)
import { formatPortion } from './quran.js';

export const GRADES = ['excellent', 'very_good', 'good', 'weak', 'repeat'];
export const GRADE_LABELS = { excellent: 'ممتاز', very_good: 'جيد جدًا', good: 'جيد', weak: 'ضعيف', repeat: 'يحتاج إعادة' };
export const GRADE_TONES = { excellent: 'success', very_good: 'success', good: 'info', weak: 'warning', repeat: 'danger' };

export const ATTENDANCE_OPTIONS = [
  ['present', 'حاضر'],
  ['late', 'متأخر'],
  ['absent', 'غائب'],
  ['excused', 'بعذر'],
];
// المعلم ما بيختارش «متأخر»: الخادم بيحدده من وقت الوصول (نصف ساعة فأكثر)
export const TEACHER_ATTENDANCE_OPTIONS = ATTENDANCE_OPTIONS.filter(([key]) => key !== 'late');
export const teacherAttendance = (value) => (value === 'late' ? 'present' : value ?? null);
export const ATTENDANCE_TONES = { present: 'success', late: 'warning', absent: 'danger', excused: 'neutral' };
export const ATTENDED = ['present', 'late'];

// review = المراجعة الصغرى، far_review = الكبرى (زي شيت «المطلوب حفظه»)
export const HOMEWORK_TYPES = { memorization: 'حفظ جديد', review: 'مراجعة صغرى', far_review: 'مراجعة كبرى', other: 'واجب عملي' };
export const HOMEWORK_STATUS = {
  pending: { label: 'لم يُتابع بعد', tone: 'neutral' },
  done: { label: 'أنجزه', tone: 'success' },
  partial: { label: 'أنجز جزءًا', tone: 'warning' },
  not_done: { label: 'لم ينجزه', tone: 'danger' },
};

export const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const LOCALE = 'ar-EG-u-nu-latn';
const TZ = 'Africa/Cairo';

// اليوم بتوقيت المركز YYYY-MM-DD
export function todayDay(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function addDays(day, count) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

// "الأحد 8 ديسمبر"
export function formatDay(day, { weekday = true, year = false } = {}) {
  if (!day) return '—';
  const options = { day: 'numeric', month: 'long', timeZone: 'UTC' };
  if (weekday) options.weekday = 'long';
  if (year) options.year = 'numeric';
  return new Intl.DateTimeFormat(LOCALE, options).format(new Date(`${day}T12:00:00Z`));
}

// "اليوم" / "أمس" / التاريخ
export function relativeDay(day) {
  const today = todayDay();
  if (day === today) return 'اليوم';
  if (day === addDays(today, -1)) return 'أمس';
  if (day === addDays(today, 1)) return 'غدًا';
  return formatDay(day);
}

// طريقة الحلقة: حضوري / أونلاين / مختلط
export const DELIVERY_OPTIONS = [['in_person', 'حضوري'], ['online', 'أونلاين'], ['hybrid', 'مختلط (حضوري وأونلاين)']];
export const isOnline = (halaqa) => ['online', 'hybrid'].includes(halaqa?.deliveryMode);
export const deliveryLabel = (halaqa) => ({ online: 'أونلاين', hybrid: 'مختلط' }[halaqa?.deliveryMode] || 'حضوري');
// الميعاد التلقائي للبث يحتاج الأيام ووقت البداية
export function assertOnlineSchedule(values) {
  if (isOnline(values) && !(values.days?.length && values.startTime)) throw new Error('الحلقة الأونلاين لازم تتحدد أيامها ووقت بدايتها علشان ميعادها يتجهز تلقائيًا.');
}

export function scheduleText(halaqa) {
  const days = halaqa?.effectiveDays ?? halaqa?.days ?? [];
  const parts = [];
  if (days.length) parts.push(days.map((d) => DAY_NAMES[d]).join('، '));
  else if (halaqa?.schedule?.length) parts.push(halaqa.schedule.join('، '));
  if (halaqa?.startTime) parts.push(halaqa.startTime);
  return parts.join(' · ') || 'المواعيد غير محددة';
}

// وصف مقطع مع تقييمه: "الملك 1-10 · ممتاز · خطأ واحد"
export function portionSummary(portion) {
  if (!portion?.surah) return null;
  const parts = [formatPortion(portion)];
  if (portion.grade) parts.push(GRADE_LABELS[portion.grade]);
  if (Number.isInteger(portion.mistakes)) parts.push(mistakesText(portion.mistakes));
  return parts.join(' · ');
}

export function mistakesText(count) {
  if (count === 0) return 'بدون أخطاء';
  if (count === 1) return 'خطأ واحد';
  if (count === 2) return 'خطآن';
  if (count <= 10) return `${count} أخطاء`;
  return `${count} خطأ`;
}

export const ayahsText = (count) => {
  if (!count) return 'لا يوجد';
  if (count === 1) return 'آية واحدة';
  if (count === 2) return 'آيتان';
  if (count <= 10) return `${count} آيات`;
  return `${count} آية`;
};

export const percentText = (value) => (value === null || value === undefined ? '—' : `${value}%`);

// الواجب العملي بيتسلّم، والحفظ والمراجعة بيتسمّعوا
export const dueLabel = (type) => (type === 'other' ? 'موعد التسليم' : 'موعد التسميع');

export const bonusText = (n) => (n === 1 ? 'نقطة بونص' : n === 2 ? 'نقطتين بونص' : `${n} نقاط بونص`);
export const pointsText = (n) => (n === 1 ? 'نقطة واحدة' : n === 2 ? 'نقطتين' : `${n} نقاط`);

// "حفظ: الملك 11-20 — مع التركيز على المدود"
export function homeworkText(item) {
  const what = [item.portion?.surah ? formatPortion(item.portion) : null, item.description].filter(Boolean).join(' — ');
  return `${HOMEWORK_TYPES[item.type] ?? 'واجب'}: ${what}${item.points ? ` (+${bonusText(item.points)})` : ''}`;
}

// ===== تقييم اليوم من 50 (تقييم فرسان الحلقات) — الحساب المعتمد على الخادم، وهذا للعرض الفوري فقط =====
export const DAILY_MAX = 50;
export const DAILY_GRADE_POINTS = { excellent: 5, very_good: 4, good: 3, weak: 2, repeat: 1 };
export const RATING_OPTIONS = ['5', '4', '3', '2', '1', '0'].map((value) => [value, value]);
export const RATING_TONES = { 5: 'success', 4: 'success', 3: 'info', 2: 'warning', 1: 'warning', 0: 'danger' };
export const BAG_OPTIONS = [['5', 'أحضر المصحف ونفّذ المطلوب (5)'], ['0', 'لا (0)']];
export const BAG_TONES = { 5: 'success', 0: 'danger' };
export const FAJR_PLACE_OPTIONS = [
  ['mosque_jamaah', 'في المسجد جماعة'],
  ['home_jamaah', 'في البيت جماعة'],
  ['home_ontime', 'في وقتها في البيت فردًا'],
  ['after_time', 'بعد دخول وقت الصبح'],
];
export const FAJR_PLACE_LABELS = Object.fromEntries(FAJR_PLACE_OPTIONS);

const minutesOf = (time) => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time || '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

// "HH:MM" لتاريخ بتوقيت المركز
export function centerTime(date) {
  if (!date) return '';
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(date));
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('hour')}:${get('minute')}`;
}

// دقائق التأخير عن موعد الحلقة (سالب = قبل الموعد)
export function minutesLate(arrivalTime, startTime) {
  const arrival = minutesOf(arrivalTime);
  const start = minutesOf(startTime);
  return arrival === null || start === null ? null : arrival - start;
}

// سماح الوصول: حتى 5 دقائق بعد الموعد يُعد في الموعد (نفس قاعدة «أول الحاضرين»)
export const ON_TIME_GRACE = 5;
// التبكير: حتى 5 دقائق بعد الموعد 5، حتى ربع ساعة 3، أقل من نصف ساعة 1، نصف ساعة فأكثر 0
export function punctualityPoints(late) {
  if (late === null || late === undefined) return null;
  if (late <= ON_TIME_GRACE) return 5;
  if (late <= 15) return 4;
  if (late < 30) return 2;
  return 0;
}

export function lateText(late) {
  if (late === null || late === undefined) return '';
  if (late <= 0) return 'في الموعد';
  if (late <= ON_TIME_GRACE) return `في الموعد (بعد ${late} دقيقة)`;
  return `متأخر ${late} دقيقة`;
}
