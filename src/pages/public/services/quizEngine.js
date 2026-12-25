import { JUZ_PAGES, PAGE_COUNT, SURAHS, ayahCount, pageOf, surahName } from '../../../components/quran/quranIndex.js';
import { loadPage, normalize } from './quranSearch.js';

const shuffle = (list, rnd = Math.random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const isWord = (w) => /[\u0621-\u064a\u0671]/.test(w);

// آيات النطاق: { juz } أو { surah, from, to }
export async function loadScope(scope) {
  const [first, last] = scope.juz
    ? [JUZ_PAGES[scope.juz - 1], (JUZ_PAGES[scope.juz] || PAGE_COUNT + 1) - 1]
    : [pageOf(scope.surah, scope.from), pageOf(scope.surah, scope.to)];
  const pages = await Promise.all(Array.from({ length: last - first + 3 }, (_, i) => loadPage(first - 1 + i)));
  const rows = pages.flat().sort((x, y) => x.s - y.s || x.a - y.a);
  if (!scope.juz) return rows.filter((x) => x.s === scope.surah && x.a >= scope.from && x.a <= scope.to);
  // صفحات النطاق نفسها فقط (الصفحتان المجاورتان للتأكد من اكتمال الحدود)
  const inside = new Set(pages.slice(1, -1).flat());
  return rows.filter((x) => inside.has(x));
}

// يولّد أسئلة بلا التباس: لا يُسأل عن نص تكرر داخل النطاق، ولا تتشابه الاختيارات
export function buildQuiz(rows, kinds, count = 10, rnd = Math.random) {
  const items = rows.map((r) => ({ ...r, plain: normalize(r.t), words: r.t.split(' ') }));
  const times = new Map();
  items.forEach((x) => times.set(x.plain, (times.get(x.plain) || 0) + 1));
  const unique = (x) => times.get(x.plain) === 1;
  const pick = (right, pool, key, n = 3) => {
    const seen = new Set([key(right)]);
    const wrong = [];
    for (const x of shuffle(pool, rnd)) { const k = key(x); if (!k || seen.has(k)) continue; seen.add(k); wrong.push(x); if (wrong.length === n) break; }
    return wrong.length >= 2 ? shuffle([right, ...wrong], rnd) : null;
  };
  const makers = {
    next: () => shuffle(items.slice(0, -1).map((x, i) => [x, items[i + 1]]).filter(([x, y]) => x.s === y.s && unique(x) && y.words.length < 32), rnd).map(([x, y]) => {
      const near = items.filter((z) => z !== x && Math.abs(items.indexOf(z) - items.indexOf(y)) < 40 && z.words.length < 32);
      const options = pick(y, near, (z) => z.plain);
      return options && { kind: 'next', prompt: 'ما الآية التالية؟', text: x.t, options: options.map((z) => z.t), answer: options.indexOf(y), ref: y };
    }),
    end: () => shuffle(items.filter((x) => unique(x) && x.words.filter(isWord).length >= 6 && x.words.length < 45), rnd).map((x) => {
      const tail = (z) => { const w = z.words.filter(isWord); return w.length >= 6 ? w.slice(-2).join(' ') : ''; };
      const options = pick(x, items, (z) => normalize(tail(z)));
      if (!options) return null;
      const cut = x.words.map((w, i) => (isWord(w) ? i : -1)).filter((i) => i >= 0).at(-2);
      return { kind: 'end', prompt: 'بماذا تُختم الآية؟', text: `${x.words.slice(0, cut).join(' ')} …`, options: options.map(tail), answer: options.indexOf(x), ref: x };
    }),
    surah: () => shuffle(items.filter((x) => unique(x) && x.words.filter(isWord).length >= 4), rnd).map((x) => {
      const others = [...new Set(items.map((z) => z.s))].filter((s) => s !== x.s);
      const pool = others.length >= 3 ? others : SURAHS.map((_, i) => i + 1).filter((s) => s !== x.s && Math.abs(s - x.s) < 12);
      const options = pick(x.s, pool, (s) => s);
      return options && { kind: 'surah', prompt: 'من أي سورة هذه الآية؟', text: x.t, options: options.map((s) => `سورة ${surahName(s)}`), answer: options.indexOf(x.s), ref: x };
    }),
  };
  const queues = kinds.map((k) => makers[k]().filter(Boolean));
  const out = [];
  for (let i = 0; out.length < count && queues.some((x) => x.length); i += 1) { const q = queues[i % queues.length].shift(); if (q) out.push(q); }
  return shuffle(out, rnd);
}

// التسميع الذاتي: مقاطع متتالية، تظهر بداية الآية فقط حتى يطلب القارئ كشفها
export const hint = (text, n = 2) => { const w = text.split(' ').filter(isWord); return w.length > n + 1 ? `${w.slice(0, n).join(' ')} …` : `${w[0]} …`; };
export const scopeLabel = (scope) => (scope.juz ? `الجزء ${scope.juz}` : `سورة ${surahName(scope.surah)}${scope.from > 1 || scope.to < ayahCount(scope.surah) ? ` (${scope.from}–${scope.to})` : ''}`);
