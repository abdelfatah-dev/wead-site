// الروايات المتاحة: لكل رواية صفحاتها المطبوعة من مجمع الملك فهد وترقيم آياتها. نفس الأعداد في الخادم: utils/riwayat.js
// الرواية تُعرف من معرّف القارئ وحده: ar.mp3quran.warsh.120 ← ورش، وأي معرّف آخر ← حفص.
import { ayahCount } from './quran.js';

export const RIWAYAT = [
  { value: 'hafs', label: 'حفص عن عاصم', short: 'حفص' },
  { value: 'shubah', label: 'شعبة عن عاصم', short: 'شعبة' },
  { value: 'warsh', label: 'ورش عن نافع', short: 'ورش' },
  { value: 'qalon', label: 'قالون عن نافع', short: 'قالون' },
  { value: 'douri', label: 'الدوري عن أبي عمرو', short: 'الدوري' },
];
const MADANI = [7,285,200,175,122,167,206,76,130,109,121,111,44,54,99,128,110,105,99,134,111,76,119,62,77,226,95,88,69,59,33,30,73,54,46,82,182,86,72,84,53,50,89,56,36,34,39,29,18,45,60,47,61,55,77,99,28,21,24,13,14,11,11,18,12,12,31,52,52,44,30,28,18,55,39,31,50,40,45,42,29,19,36,25,22,17,19,26,32,20,15,21,11,8,8,20,5,8,9,11,10,8,3,9,5,5,6,3,6,3,5,4,5,6];
const DOURI = [7,285,200,175,122,167,206,76,130,109,122,111,44,54,99,128,110,105,98,134,111,76,119,62,77,227,95,88,69,60,33,30,73,54,45,82,182,86,72,84,53,50,89,56,36,34,39,29,18,45,60,47,61,55,77,99,28,22,24,13,14,11,11,18,12,12,31,52,52,44,30,28,20,56,39,31,50,40,45,42,29,19,36,25,22,16,19,26,32,20,16,21,11,8,8,20,5,8,8,11,10,8,3,9,5,5,6,3,6,3,5,4,5,6];
const COUNTS = { warsh: MADANI, qalon: MADANI, douri: DOURI }; // شعبة بنفس عدّ حفص

export const riwayahInfo = (riwayah) => RIWAYAT.find((r) => r.value === riwayah) || RIWAYAT[0];
export const riwayahOf = (edition) => {
  const part = /^ar\.mp3quran\.([a-z]+)\./.exec(String(edition || ''))?.[1];
  return riwayahInfo(part).value;
};
export const ayahCountIn = (riwayah, surah) => (COUNTS[riwayah] ? COUNTS[riwayah][surah - 1] ?? 0 : ayahCount(surah));

// تغيير القارئ في نموذج مقطع: لو الرواية تغيرت يُضبط المقطع على عدد آياتها (السورة الكاملة تبقى كاملة)
export function fitRange({ surah, fromAyah, toAyah }, before, after) {
  const was = ayahCountIn(riwayahOf(before), Number(surah));
  const max = ayahCountIn(riwayahOf(after), Number(surah));
  const from = Math.min(Number(fromAyah) || 1, max);
  return { fromAyah: from, toAyah: Number(toAyah) === was ? max : Math.max(from, Math.min(Number(toAyah) || from, max)) };
}
