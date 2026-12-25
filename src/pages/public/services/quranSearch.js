import { PAGE_COUNT, pageOf, pageUrl } from '../../../components/quran/quranIndex.js';

// تطبيع للمطابقة فقط؛ الآيات المعروضة تأتي دائمًا من نص صفحات المصحف
export const normalize = (value) => String(value || '')
  .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '')
  .replace(/[^\u0621-\u064a\s]/g, ' ').replace(/\s+/g, ' ').trim();

let index = null;
export function loadIndex() {
  index ||= fetch('/quran/v1/search.json').then((r) => { if (!r.ok) throw new Error('search index'); return r.json(); })
    .then((surahs) => surahs.flatMap((ayahs, s) => ayahs.map((text, a) => ({ surah: s + 1, ayah: a + 1, text: normalize(text) }))))
    .catch((error) => { index = null; throw error; });
  return index;
}

export function searchQuran(rows, query, surah = 0) {
  const q = normalize(query);
  if (q.length < 2) return [];
  const found = rows.filter((r) => (!surah || r.surah === surah) && r.text.includes(q));
  // الكلمة الكاملة أولًا ثم الأجزاء، مع بقاء ترتيب المصحف داخل كل مجموعة
  const whole = (r) => ` ${r.text} `.includes(` ${q} `);
  return [...found.filter(whole), ...found.filter((r) => !whole(r))];
}

const pages = new Map();
export function loadPage(page) {
  if (page < 1 || page > PAGE_COUNT) return Promise.resolve([]);
  if (!pages.has(page)) {
    pages.set(page, fetch(pageUrl(page)).then((r) => { if (!r.ok) throw new Error('page'); return r.json(); }).then((d) => d.ayahs)
      .catch((error) => { pages.delete(page); throw error; }));
  }
  return pages.get(page);
}
// صفحات النص مقسمة ببدايات Tanzil، وقد تختلف صفحة واحدة عن المصحف المعروض
export const loadAyahs = (list) => Promise.all(list.map(async ([surah, ayah]) => {
  const page = pageOf(surah, ayah);
  for (const p of [page, page - 1, page + 1]) {
    const hit = (await loadPage(p)).find((x) => x.s === surah && x.a === ayah);
    if (hit) return hit.t;
  }
  throw new Error('ayah');
}));

const isWord = (w) => /[\u0621-\u064a\u0671]/.test(w);
// تظليل موضع البحث: بمطابقة ترتيب الكلمات عندما يتساوى عددها بين النصين، وإلا يُعرض النص بلا تظليل.
// «يا» منفصلة في نص البحث ومتصلة بما بعدها في الرسم العثماني، فتُحسب معها كلمة واحدة.
export function marked(display, hit, query) {
  const tokens = display.split(' ');
  const words = hit.text.split(' ');
  let slot = -1;
  const slots = words.map((w, i) => { if (words[i - 1] !== 'يا') slot += 1; return slot; });
  const q = normalize(query);
  const at = hit.text.indexOf(q);
  if (at < 0 || tokens.filter(isWord).length !== slot + 1) return [[display, false]];
  const start = hit.text.slice(0, at).split(' ').length - 1;
  const first = slots[start];
  const last = slots[start + q.split(' ').length - 1];
  let n = -1;
  const flags = tokens.map((w) => { if (isWord(w)) n += 1; return n >= first && n <= last && isWord(w); });
  return tokens.map((w, i) => [`${w}${i < tokens.length - 1 ? ' ' : ''}`, flags[i]]);
}

// علامات الوقف منفصلة بمسافة في النص؛ مسافة غير فاصلة تمنع نزولها وحدها أول السطر
export const glue = (text) => text.replace(/ (?=[\u06d6-\u06ed](?: |$))/g, '\u00a0');
