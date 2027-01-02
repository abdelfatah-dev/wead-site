import { GRADE_LABELS, formatDay } from '../../../utils/education.js';
import { spansSurahs, surahName } from '../../../utils/quran.js';
import { firstName } from '../../../utils/names.js';

export const INSUFFICIENT = 'لا توجد بيانات كافية لهذه الفترة.';

// صياغات عربية بسيطة لولي الأمر بدل الجداول
const verb = (male, female, gender) => (gender === 'female' ? female : male);
export function portionWords(portion) {
  const first = rangeWords(portion);
  if (!first || !portion.extra?.length) return first;
  return [first, ...portion.extra.map(rangeWords).filter(Boolean)].join('، و');
}

function rangeWords(portion) {
  if (!portion?.surah) return null;
  const name = surahName(portion.surah);
  if (!portion.fromAyah) return `سورة ${name}`;
  if (spansSurahs(portion)) return `من سورة ${name} إلى سورة ${surahName(portion.toSurah)}`;
  if (portion.fromAyah === portion.toAyah) return `الآية ${portion.fromAyah} من سورة ${name}`;
  return `سورة ${name} من الآية ${portion.fromAyah} إلى الآية ${portion.toAyah}`;
}

export function followUpSentences(report, child) {
  if (!report) return [];
  const name = firstName(child?.name) || 'الطالب';
  const g = child?.gender;
  const lines = [];
  const att = {
    present: `${verb('حضر', 'حضرت', g)} ${name} الجلسة`,
    late: `${verb('حضر', 'حضرت', g)} ${name} متأخرًا`,
    absent: `${verb('غاب', 'غابت', g)} ${name} عن الجلسة`,
    excused: `${verb('غاب', 'غابت', g)} ${name} بعذر`,
  }[report.attendance];
  if (att) lines.push(`${att} يوم ${formatDay(report.day)}.`);
  const grade = (p) => (p?.grade ? ` (التقييم: ${GRADE_LABELS[p.grade]})` : '');
  if (report.memorization?.surah) lines.push(`${verb('سمّع', 'سمّعت', g)} حفظًا جديدًا: ${portionWords(report.memorization)}${grade(report.memorization)}.`);
  else if (report.newMemorization) lines.push(`الحفظ الجديد: ${report.newMemorization}.`);
  if (report.review?.surah) lines.push(`${verb('راجع', 'راجعت', g)} ${portionWords(report.review)}${grade(report.review)}.`);
  else if (report.revision) lines.push(`المراجعة: ${report.revision}.`);
  if (report.overallGrade) lines.push(`التقييم العام للجلسة: ${GRADE_LABELS[report.overallGrade]}.`);
  return lines;
}

