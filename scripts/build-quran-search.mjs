// يولّد public/quran/v1/search.json من نص Tanzil «Simple Clean» (CC BY 3.0) كما هو، مجمّعًا بالسور.
// الاستخدام: node scripts/build-quran-search.mjs   (يحتاج اتصالًا بالإنترنت؛ لا يعمل ضمن البناء)
import { writeFileSync } from 'node:fs';

const { data } = await fetch('https://api.alquran.cloud/v1/quran/quran-simple-clean').then((r) => r.json());
const surahs = data.surahs.map((s) => s.ayahs.map((a) => {
  const text = a.text.replace(/\uFEFF/g, '').trim();
  // البسملة ليست من الآية الأولى إلا في الفاتحة
  return a.numberInSurah === 1 && s.number !== 1 ? text.replace(/^بسم الله الرحمن الرحيم /, '') : text;
}));
if (surahs.length !== 114 || surahs.flat().length !== 6236) throw new Error('unexpected Quran text');
writeFileSync(new URL('../public/quran/v1/search.json', import.meta.url), JSON.stringify(surahs));
