import { JUZ_PAGES, PAGE_COUNT, SURAHS, ayahCount, pageOf, surahName } from '../../../components/quran/quranIndex.js';
import { loadIndex, loadPage, normalize } from './quranSearch.js';

const shuffle = (list, rnd = Math.random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const isWord = (w) => /[\u0621-\u064a\u0671]/.test(w);

const PAGES_AT_ONCE = 24;
const SAMPLE_PAGES = 5;
const MAX_QUIZ_PAGES = 60;
export const pagesOf = (scope) => (scope.juz ? [JUZ_PAGES[scope.juz - 1], (JUZ_PAGES[scope.juz] || PAGE_COUNT + 1) - 1]
  : scope.pages || (scope.surahs ? [pageOf(scope.surahs[0], 1), pageOf(scope.surahs[1], ayahCount(scope.surahs[1]))]
    : [pageOf(scope.surah, scope.from), pageOf(scope.surah, scope.to)]));

// آيات النطاق: { juz } أو { pages: [من، إلى] } أو { surahs: [من، إلى] } أو { surah, from, to }
// sample: نطاق كبير للأسئلة ← مقاطع عشوائية من النطاق كله بدل تحميل مئات الصفحات (times: تكرار نص الآية في النطاق كاملًا)
export async function loadScope(scope, sample = false, rnd = Math.random) {
  const [first, last] = pagesOf(scope);
  const inScope = (s, a) => (scope.surahs ? s >= scope.surahs[0] && s <= scope.surahs[1] : !scope.surah || (s === scope.surah && a >= scope.from && a <= scope.to));
  const byPage = Boolean(scope.juz || scope.pages);
  const big = sample && last - first + 1 > MAX_QUIZ_PAGES;
  let wanted = Array.from({ length: last - first + 3 }, (_, i) => first - 1 + i);
  if (big) {
    const starts = shuffle(Array.from({ length: Math.ceil((last - first + 1) / SAMPLE_PAGES) }, (_, i) => first + i * SAMPLE_PAGES), rnd).slice(0, MAX_QUIZ_PAGES / SAMPLE_PAGES);
    wanted = starts.flatMap((p) => Array.from({ length: SAMPLE_PAGES }, (_, i) => p + i)).filter((p) => p <= last);
  }
  const pages = [];
  for (let i = 0; i < wanted.length; i += PAGES_AT_ONCE) pages.push(...await Promise.all(wanted.slice(i, i + PAGES_AT_ONCE).map(loadPage)));
  // نطاق الصفحات: صفحاته نفسها فقط (المجاورتان للتأكد من اكتمال حدود السور في باقي الأنواع)
  const rows = (byPage && !big ? pages.slice(1, -1) : pages).flat().filter((x) => inScope(x.s, x.a)).sort((x, y) => x.s - y.s || x.a - y.a);
  if (!big) return rows;
  const times = new Map();
  const key = new Map();
  (await loadIndex()).forEach((r) => {
    key.set(`${r.surah}:${r.ayah}`, r.text);
    const page = pageOf(r.surah, r.ayah);
    if (byPage ? page >= first - 1 && page <= last + 1 : inScope(r.surah, r.ayah)) times.set(r.text, (times.get(r.text) || 0) + 1);
  });
  return rows.map((r) => ({ ...r, times: times.get(key.get(`${r.s}:${r.a}`)) }));
}

// يولّد أسئلة بلا التباس: لا يُسأل عن نص تكرر داخل النطاق، ولا تتشابه الاختيارات
export function buildQuiz(rows, kinds, count = 10, rnd = Math.random) {
  const items = rows.map((r) => ({ ...r, plain: normalize(r.t), words: r.t.split(' ') }));
  const times = new Map();
  items.forEach((x) => times.set(x.plain, (times.get(x.plain) || 0) + 1));
  const unique = (x) => times.get(x.plain) === 1 && (x.times ?? 1) === 1;
  const pick = (right, pool, key, n = 3) => {
    const seen = new Set([key(right)]);
    const wrong = [];
    for (const x of shuffle(pool, rnd)) { const k = key(x); if (!k || seen.has(k)) continue; seen.add(k); wrong.push(x); if (wrong.length === n) break; }
    return wrong.length >= 2 ? shuffle([right, ...wrong], rnd) : null;
  };
  const makers = {
    next: () => shuffle(items.slice(0, -1).map((x, i) => [x, items[i + 1], i + 1]).filter(([x, y]) => x.s === y.s && y.a === x.a + 1 && unique(x) && y.words.length < 32), rnd).map(([x, y, at]) => () => {
      const near = items.slice(Math.max(0, at - 39), at + 40).filter((z) => z !== x && z.words.length < 32);
      const options = pick(y, near, (z) => z.plain);
      return options && { kind: 'next', prompt: 'ما الآية التالية؟', text: x.t, options: options.map((z) => z.t), answer: options.indexOf(y), ref: y };
    }),
    end: () => shuffle(items.filter((x) => unique(x) && x.words.filter(isWord).length >= 6 && x.words.length < 45), rnd).map((x) => () => {
      const tail = (z) => { const w = z.words.filter(isWord); return w.length >= 6 ? w.slice(-2).join(' ') : ''; };
      const options = pick(x, items, (z) => normalize(tail(z)));
      if (!options) return null;
      const cut = x.words.map((w, i) => (isWord(w) ? i : -1)).filter((i) => i >= 0).at(-2);
      return { kind: 'end', prompt: 'بماذا تُختم الآية؟', text: `${x.words.slice(0, cut).join(' ')} …`, options: options.map(tail), answer: options.indexOf(x), ref: x };
    }),
    surah: () => shuffle(items.filter((x) => unique(x) && x.words.filter(isWord).length >= 4), rnd).map((x) => () => {
      const others = [...new Set(items.map((z) => z.s))].filter((s) => s !== x.s);
      const pool = others.length >= 3 ? others : SURAHS.map((_, i) => i + 1).filter((s) => s !== x.s && Math.abs(s - x.s) < 12);
      const options = pick(x.s, pool, (s) => s);
      return options && { kind: 'surah', prompt: 'من أي سورة هذه الآية؟', text: x.t, options: options.map((s) => `سورة ${surahName(s)}`), answer: options.indexOf(x.s), ref: x };
    }),
  };
  // السؤال يُبنى عند الحاجة فقط، فالنطاق الكبير لا يبطئ البداية
  const queues = kinds.map((k) => makers[k]());
  const out = [];
  for (let i = 0; out.length < count && queues.some((x) => x.length); i += 1) { const q = queues[i % queues.length].shift()?.(); if (q) out.push(q); }
  return shuffle(out, rnd);
}

// التسميع الذاتي: مقاطع متتالية، تظهر بداية الآية فقط حتى يطلب القارئ كشفها
export const hint = (text, n = 2) => { const w = text.split(' ').filter(isWord); return w.length > n + 1 ? `${w.slice(0, n).join(' ')} …` : `${w[0]} …`; };
const range = (word, [a, b]) => (a === b ? `${word} ${a}` : `من ${word} ${a} إلى ${b}`);
export const scopeLabel = (scope) => (scope.juz ? `الجزء ${scope.juz}` : scope.pages ? range('صفحة', scope.pages)
  : scope.surahs ? (scope.surahs[0] === scope.surahs[1] ? `سورة ${surahName(scope.surahs[0])}` : `من سورة ${surahName(scope.surahs[0])} إلى سورة ${surahName(scope.surahs[1])}`) : `سورة ${surahName(scope.surah)}${scope.from > 1 || scope.to < ayahCount(scope.surah) ? ` (${scope.from}–${scope.to})` : ''}`);
