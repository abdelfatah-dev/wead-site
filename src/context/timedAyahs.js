// حسابات تشغيل سورة كاملة في ملف واحد (دوال نقية): حدود كل آية داخل الملف بالثواني.
// ayahs: [[start, end], …]. الآية تمتد حتى بداية التالية، وآخر آية في المقطع تقف عند نهايتها الفعلية.
export const startOf = (ayahs, ayah) => ayahs[ayah - 1][0];
export const endOf = (ayahs, ayah, toAyah) => (ayah < toAyah && ayah < ayahs.length ? ayahs[ayah][0] : ayahs[ayah - 1][1]);

// الآيات التي انتهت عند الموضع pos بدءًا من ayah (قد تكون أكثر من واحدة لو تأخر المتصفح)
export function endedAyahs(ayahs, ayah, toAyah, pos) {
  const done = [];
  for (let n = ayah; n <= toAyah && pos >= endOf(ayahs, n, toAyah) - 0.02; n += 1) done.push(n);
  return done;
}
