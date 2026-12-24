// يولّد بيانات المصحف من مصدر Tanzil الموثوق (نص عثماني برواية حفص + بيانات صفحات مصحف المدينة 604).
// الاستخدام: node scripts/build-quran-data.mjs <مجلد المصدر>
//   المجلد يحتوي ملفين نزّلتهما يدويًا من tanzil.net:
//   - quran-uthmani.txt : https://tanzil.net/pub/download/index.php?marks=true&sajdah=true&rub=false&tatweel=true&quranType=uthmani&outType=txt-2&agree=true
//   - quran-data.js     : https://tanzil.net/res/text/metadata/quran-data.js
// النص يُنسخ حرفيًا كما هو (شروط Tanzil تمنع التعديل). ملف quran-data.js يُقرأ كنص فقط ولا يُنفَّذ.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SURAHS } from '../src/utils/quran.js';

const SOURCES = {
  text: 'https://tanzil.net/pub/download/index.php?marks=true&sajdah=true&rub=false&tatweel=true&quranType=uthmani&outType=txt-2&agree=true',
  metadata: 'https://tanzil.net/res/text/metadata/quran-data.js',
};
const src = process.argv[2];
if (!src) throw new Error('usage: node scripts/build-quran-data.mjs <source-dir>');
const root = fileURLToPath(new URL('..', import.meta.url));
const textRaw = readFileSync(join(src, 'quran-uthmani.txt'), 'utf8');
const metaRaw = readFileSync(join(src, 'quran-data.js'), 'utf8');
const sha = (value) => createHash('sha256').update(value).digest('hex');

const fail = (message) => { throw new Error(`quran data verification failed: ${message}`); };

// ===== النص =====
const verses = new Map();
const lines = textRaw.split(/\r?\n/);
for (const line of lines) {
  if (!/^\d+\|\d+\|/.test(line)) continue;
  const [s, a, ...rest] = line.split('|');
  verses.set(`${Number(s)}:${Number(a)}`, rest.join('|'));
}
const notice = lines.filter((line) => line.startsWith('#')).map((line) => line.replace(/^# ?/, '')).join('\n').trim();
if (!notice.includes('Tanzil')) fail('copyright notice missing');
if (verses.size !== 6236) fail(`expected 6236 ayahs, got ${verses.size}`);
if (SURAHS.length !== 114) fail('SURAHS length');
SURAHS.forEach(([, count], index) => {
  for (let a = 1; a <= count; a += 1) if (!verses.has(`${index + 1}:${a}`)) fail(`missing ${index + 1}:${a}`);
  if (verses.has(`${index + 1}:${count + 1}`)) fail(`extra ayah in surah ${index + 1}`);
});

// ===== البيانات الوصفية (قراءة نصية فقط) =====
function readArray(name) {
  const match = metaRaw.match(new RegExp(`QuranData\\.${name} = \\[([\\s\\S]*?)\\n\\];`));
  if (!match) fail(`metadata ${name} missing`);
  return [...match[1].replace(/\/\/[^\n]*/g, '').matchAll(/\[(\d+),\s*(\d+)\]/g)].map((m) => [Number(m[1]), Number(m[2])]);
}
const pages = readArray('Page').filter(([s]) => s <= 114);
const juz = readArray('Juz').filter(([s]) => s <= 114);
if (pages.length !== 604) fail(`expected 604 pages, got ${pages.length}`);
if (juz.length !== 30) fail(`expected 30 juz, got ${juz.length}`);
const order = ([s, a]) => s * 1000 + a;
const monotonic = (list, label) => list.forEach((ref, i) => {
  if (!verses.has(`${ref[0]}:${ref[1]}`)) fail(`${label} ${i + 1} points to unknown ayah`);
  if (i && order(ref) <= order(list[i - 1])) fail(`${label} ${i + 1} not increasing`);
});
monotonic(pages, 'page');
monotonic(juz, 'juz');
if (order(pages[0]) !== 1001 || order(juz[0]) !== 1001) fail('first page/juz must start at 1:1');
// كل جزء يبدأ في صفحة معروفة (بداية الجزء داخل الصفحة)
const pageOfRef = (ref) => pages.reduce((found, start, i) => (order(start) <= order(ref) ? i + 1 : found), 1);
const juzStartPages = juz.map(pageOfRef);
juzStartPages.forEach((p, i) => { if (i && p < juzStartPages[i - 1]) fail('juz pages not monotonic'); });

// ===== الإخراج =====
const outDir = join(root, 'public/quran/v1');
mkdirSync(join(outDir, 'pages'), { recursive: true });
const all = [...verses.entries()].map(([key, t]) => { const [s, a] = key.split(':').map(Number); return { s, a, t }; })
  .sort((x, y) => order([x.s, x.a]) - order([y.s, y.a]));
let cursor = 0;
let total = 0;
for (let p = 1; p <= 604; p += 1) {
  const end = p < 604 ? order(pages[p]) : Infinity;
  const ayahs = [];
  while (cursor < all.length && order([all[cursor].s, all[cursor].a]) < end) ayahs.push(all[cursor++]);
  if (!ayahs.length) fail(`page ${p} empty`);
  total += ayahs.length;
  const juzNo = juzStartPages.reduce((found, start, i) => (start <= p ? i + 1 : found), 1);
  writeFileSync(join(outDir, 'pages', `${String(p).padStart(3, '0')}.json`), JSON.stringify({ page: p, juz: juzNo, ayahs }));
}
if (total !== 6236) fail('page split lost ayahs');

writeFileSync(join(outDir, 'LICENSE.txt'), `${notice}

----------------------------------------------------------------------
Page and juz boundaries (Madani mushaf, 604 pages):
  Quran Metadata (ver 1.0), Copyright (C) 2008-2009 Tanzil.info
  License: Creative Commons Attribution 3.0

Source: Tanzil Project — https://tanzil.net
  Text:     ${SOURCES.text}
  Metadata: ${SOURCES.metadata}
  sha256(quran-uthmani.txt) = ${sha(textRaw)}
  sha256(quran-data.js)     = ${sha(metaRaw)}

The text in pages/*.json is a verbatim copy of the Tanzil Uthmani text,
only split into per-page files. It has not been changed.
`);

const refs = (list) => list.map(([s, a]) => `[${s},${a}]`).join(',');
writeFileSync(join(root, 'src/components/quran/quranIndex.js'), `// مولَّد بواسطة scripts/build-quran-data.mjs من بيانات Tanzil (CC BY 3.0) — لا تعدّله يدويًا.
// فهرس صغير فقط (بدايات الصفحات والأجزاء)؛ نص المصحف نفسه يُحمَّل صفحةً صفحة من /quran/v1/pages/.
import { PRINTED_STARTS } from './printedPages.js';
import { SURAHS, ayahCount, surahName } from '../../utils/quran.js';

export { SURAHS, ayahCount, surahName };
export const PAGE_COUNT = 604;
export const JUZ_COUNT = 30;
// [سورة، آية] أول آية في كل صفحة (الفهرس 0 = الصفحة 1)
export const PAGE_STARTS = [${refs(pages)}];
// أول آية في كل جزء
export const JUZ_STARTS = [${refs(juz)}];
// صفحة بداية كل جزء
export const JUZ_PAGES = [${juzStartPages.join(',')}];

// بدايات الصفحات كما تُعرض فعلًا في المصحف
const SHOWN_STARTS = PAGE_STARTS.map((start, i) => PRINTED_STARTS[i + 1] || start);

const key = (surah, ayah) => surah * 1000 + ayah;

// رقم الصفحة التي فيها الآية (بحث ثنائي)
export function pageOf(surah, ayah = 1) {
  const target = key(Number(surah), Number(ayah) || 1);
  let lo = 0;
  let hi = SHOWN_STARTS.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (key(...SHOWN_STARTS[mid]) <= target) lo = mid; else hi = mid - 1;
  }
  return lo + 1;
}

// الجزء الذي تبدأ فيه الصفحة
export function juzOf(page) {
  const p = Number(page);
  let found = 1;
  JUZ_PAGES.forEach((start, i) => { if (start <= p) found = i + 1; });
  return found;
}

export const pageOfJuz = (n) => JUZ_PAGES[Math.min(Math.max(Number(n) || 1, 1), JUZ_COUNT) - 1];

export const clampPage = (page) => Math.min(Math.max(Math.round(Number(page)) || 1, 1), PAGE_COUNT);

export const pageUrl = (page) => \`/quran/v1/pages/\${String(clampPage(page)).padStart(3, '0')}.json\`;
`);
console.log(`ok: 6236 ayahs, 604 pages, 30 juz; text sha256 ${sha(textRaw)}`);
