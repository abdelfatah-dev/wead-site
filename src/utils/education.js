// تسميات وأدوات العرض للمتابعة التعليمية (مطابقة لقيم الـbackend)
import { formatPortion } from './quran.js';

export const GRADES = ['excellent', 'very_good', 'good', 'repeat'];
export const GRADE_LABELS = { excellent: 'ممتاز', very_good: 'جيد جدًا', good: 'جيد', repeat: 'يحتاج إعادة' };
export const GRADE_TONES = { excellent: 'success', very_good: 'success', good: 'info', repeat: 'warning' };

export const ATTENDANCE_OPTIONS = [
  ['present', 'حاضر'],
  ['late', 'متأخر'],
  ['absent', 'غائب'],
  ['excused', 'بعذر'],
];
export const ATTENDANCE_TONES = { present: 'success', late: 'warning', absent: 'danger', excused: 'neutral' };
export const ATTENDED = ['present', 'late'];

export const HOMEWORK_TYPES = { memorization: 'حفظ', review: 'مراجعة', other: 'واجب' };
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

// "حفظ: الملك 11-20 — مع التركيز على المدود"
export function homeworkText(item) {
  const what = [item.portion?.surah ? formatPortion(item.portion) : null, item.description].filter(Boolean).join(' — ');
  return `${HOMEWORK_TYPES[item.type] ?? 'واجب'}: ${what}`;
}
