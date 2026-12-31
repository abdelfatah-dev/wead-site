import { JUZ_STARTS } from '../components/quran/quranIndex.js';
// أسماء السور وعدد آياتها (رواية حفص) — نفس بيانات الـbackend (utils/quran.js)
export const SURAHS = [
  ["الفاتحة", 7],
  ["البقرة", 286],
  ["آل عمران", 200],
  ["النساء", 176],
  ["المائدة", 120],
  ["الأنعام", 165],
  ["الأعراف", 206],
  ["الأنفال", 75],
  ["التوبة", 129],
  ["يونس", 109],
  ["هود", 123],
  ["يوسف", 111],
  ["الرعد", 43],
  ["إبراهيم", 52],
  ["الحجر", 99],
  ["النحل", 128],
  ["الإسراء", 111],
  ["الكهف", 110],
  ["مريم", 98],
  ["طه", 135],
  ["الأنبياء", 112],
  ["الحج", 78],
  ["المؤمنون", 118],
  ["النور", 64],
  ["الفرقان", 77],
  ["الشعراء", 227],
  ["النمل", 93],
  ["القصص", 88],
  ["العنكبوت", 69],
  ["الروم", 60],
  ["لقمان", 34],
  ["السجدة", 30],
  ["الأحزاب", 73],
  ["سبأ", 54],
  ["فاطر", 45],
  ["يس", 83],
  ["الصافات", 182],
  ["ص", 88],
  ["الزمر", 75],
  ["غافر", 85],
  ["فصلت", 54],
  ["الشورى", 53],
  ["الزخرف", 89],
  ["الدخان", 59],
  ["الجاثية", 37],
  ["الأحقاف", 35],
  ["محمد", 38],
  ["الفتح", 29],
  ["الحجرات", 18],
  ["ق", 45],
  ["الذاريات", 60],
  ["الطور", 49],
  ["النجم", 62],
  ["القمر", 55],
  ["الرحمن", 78],
  ["الواقعة", 96],
  ["الحديد", 29],
  ["المجادلة", 22],
  ["الحشر", 24],
  ["الممتحنة", 13],
  ["الصف", 14],
  ["الجمعة", 11],
  ["المنافقون", 11],
  ["التغابن", 18],
  ["الطلاق", 12],
  ["التحريم", 12],
  ["الملك", 30],
  ["القلم", 52],
  ["الحاقة", 52],
  ["المعارج", 44],
  ["نوح", 28],
  ["الجن", 28],
  ["المزمل", 20],
  ["المدثر", 56],
  ["القيامة", 40],
  ["الإنسان", 31],
  ["المرسلات", 50],
  ["النبأ", 40],
  ["النازعات", 46],
  ["عبس", 42],
  ["التكوير", 29],
  ["الانفطار", 19],
  ["المطففين", 36],
  ["الانشقاق", 25],
  ["البروج", 22],
  ["الطارق", 17],
  ["الأعلى", 19],
  ["الغاشية", 26],
  ["الفجر", 30],
  ["البلد", 20],
  ["الشمس", 15],
  ["الليل", 21],
  ["الضحى", 11],
  ["الشرح", 8],
  ["التين", 8],
  ["العلق", 19],
  ["القدر", 5],
  ["البينة", 8],
  ["الزلزلة", 8],
  ["العاديات", 11],
  ["القارعة", 11],
  ["التكاثر", 8],
  ["العصر", 3],
  ["الهمزة", 9],
  ["الفيل", 5],
  ["قريش", 4],
  ["الماعون", 7],
  ["الكوثر", 3],
  ["الكافرون", 6],
  ["النصر", 3],
  ["المسد", 5],
  ["الإخلاص", 4],
  ["الفلق", 5],
  ["الناس", 6],
];

export const surahName = (number) => SURAHS[number - 1]?.[0] ?? null;
export const ayahCount = (number) => SURAHS[number - 1]?.[1] ?? 0;

// "الملك من 1 إلى 10" — صيغة لفظية لأن "1-10" تظهر معكوسة بصريًا في اتجاه RTL (تم التحقق في المتصفح)
// المقطع + المقاطع المتفرقة المضافة معه
export function formatPortion(portion) {
  const first = formatRange(portion);
  if (!first || !portion.extra?.length) return first;
  return [first, ...portion.extra.map(formatRange).filter(Boolean)].join('، ');
}

function formatRange(portion) {
  if (!portion?.surah) return null;
  const name = surahName(portion.surah);
  if (!portion.fromAyah) return name;
  if (spansSurahs(portion)) return `من سورة ${name} إلى سورة ${surahName(portion.toSurah)}`;
  return portion.fromAyah === portion.toAyah ? `${name} آية ${portion.fromAyah}` : `${name} من ${portion.fromAyah} إلى ${portion.toAyah}`;
}

export const spansSurahs = (portion) => Boolean(portion?.toSurah && Number(portion.toSurah) > Number(portion.surah));

export const wholeSurah = (surah) => ({ surah, fromAyah: 1, toAyah: ayahCount(surah) });
export const isWholeSurah = (portion) => Boolean(portion?.surah) && !spansSurahs(portion)
  && Number(portion.fromAyah) === 1 && Number(portion.toAyah) === ayahCount(Number(portion.surah));

// الشكل المرسل للخادم (أرقام فقط)
export function cleanPortion(portion) {
  const range = cleanRange(portion);
  if (!range) return null;
  const extra = (portion.extra || []).map(cleanRange).filter(Boolean);
  return extra.length ? { ...range, extra } : range;
}

function cleanRange(portion) {
  if (!portion?.surah) return null;
  return {
    surah: Number(portion.surah), fromAyah: Number(portion.fromAyah), toAyah: Number(portion.toAyah || portion.fromAyah),
    ...(spansSurahs(portion) ? { toSurah: Number(portion.toSurah) } : {}),
  };
}

export const portionAyahs = (portion) => rangeAyahs(portion) + (portion?.extra || []).reduce((sum, item) => sum + rangeAyahs(item), 0);

const rangeAyahs = (portion) => {
  if (!portion?.surah || !portion.fromAyah || !portion.toAyah) return 0;
  if (!spansSurahs(portion)) return portion.toAyah - portion.fromAyah + 1;
  let total = ayahCount(portion.surah) - portion.fromAyah + 1 + portion.toAyah;
  for (let s = portion.surah + 1; s < portion.toSurah; s += 1) total += ayahCount(s);
  return total;
};

// «المطلوب الجديد» بعد تسميع النهارده: يكمل السورة، ولو خلصت يروح للسورة اللي بعدها في ترتيب حفظ الطالب.
// الأغلب بيحفظوا من الناس لفوق، إلا لو آخر حفظ قبله كان سورة رقمها أصغر.
export function nextPortion(portion, previous) {
  const same = continuationOf(portion);
  if (same || !portion?.surah) return same;
  const surah = Number(portion.surah);
  const forward = previous?.surah && Number(previous.surah) < surah;
  const next = forward ? surah + 1 : surah - 1;
  if (!ayahCount(next)) return null;
  if (isWholeSurah(portion)) return wholeSurah(next);
  return { surah: next, fromAyah: 1, toAyah: Math.min(ayahCount(next), portion.toAyah - portion.fromAyah + 1) };
}

const juzRange = (index) => {
  const [surah, fromAyah] = JUZ_STARTS[index];
  const next = JUZ_STARTS[index + 1];
  const [toSurah, toAyah] = !next ? [114, ayahCount(114)] : next[1] > 1 ? [next[0], next[1] - 1] : [next[0] - 1, ayahCount(next[0] - 1)];
  return { surah, fromAyah, toAyah, ...(toSurah > surah ? { toSurah } : {}) };
};
const sameRange = (a, b) => Number(a.surah) === b.surah && Number(a.fromAyah) === b.fromAyah
  && Number(a.toSurah || a.surah) === (b.toSurah || b.surah) && Number(a.toAyah) === b.toAyah;

// المقاطع المتفرقة ما يتخمنش لها تالي. الاتجاه من المراجعة اللي قبلها (نازل لو كانت بدايتها بعد دي)
export function nextFarPortion(portion, previous) {
  if (!portion?.surah || portion.extra?.length) return null;
  const place = (item) => Number(item.surah) * 1000 + Number(item.fromAyah);
  const down = Boolean(previous?.surah && place(previous) > place(portion));
  const juz = JUZ_STARTS.findIndex((_, index) => sameRange(portion, juzRange(index)));
  if (juz >= 0) {
    const next = down ? juz - 1 : juz + 1;
    // آخر المصحف أو أوله: الاتجاه بيتعكس
    if (next < 0) return juzRange(1);
    return juzRange(next < JUZ_STARTS.length ? next : juz - 1);
  }
  const first = Number(portion.surah);
  const last = Number(portion.toSurah || portion.surah);
  if (last === first && !isWholeSurah(portion)) return nextPortion(portion, previous);
  const count = last - first + 1;
  const from = down ? Math.max(1, first - count) : last + 1;
  const to = down ? first - 1 : Math.min(114, last + count);
  if (from > to || from > 114) return null;
  return { surah: from, fromAyah: 1, toAyah: ayahCount(to), ...(to > from ? { toSurah: to } : {}) };
}

// المقطع التالي بعد مقطع (داخل نفس السورة) بنفس الطول
export function continuationOf(portion) {
  if (!portion?.surah || !portion.toAyah) return null;
  const max = ayahCount(portion.surah);
  if (portion.toAyah >= max) return null;
  const length = portion.toAyah - portion.fromAyah + 1;
  return { surah: portion.surah, fromAyah: portion.toAyah + 1, toAyah: Math.min(max, portion.toAyah + length) };
}

// التحقق في الواجهة (نفس قواعد الـbackend) — يرجع رسالة أو null
export function portionError(portion, label = 'المقطع') {
  return rangeError(portion, label) || (portion?.extra || []).reduce((found, item) => found || rangeError(item, label), null);
}

function rangeError(portion, label) {
  if (!portion?.surah) return null;
  const max = ayahCount(Number(portion.surah));
  const from = Number(portion.fromAyah);
  if (spansSurahs(portion)) return null;
  const to = portion.toAyah === '' || portion.toAyah === undefined ? from : Number(portion.toAyah);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > max || from > to) {
    return `آيات ${label} غير صحيحة (السورة ${max} آية)`;
  }
  return null;
}
