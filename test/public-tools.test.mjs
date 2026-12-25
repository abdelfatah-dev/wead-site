// منطق الخدمات العامة: التحويل الهجري، المواقيت، البحث، الاختبار، الزكاة، وبيانات الأذكار
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const root = new URL('../public', import.meta.url);
globalThis.fetch = async (path) => { const text = readFileSync(new URL(`${root}${path}`), 'utf8'); return { ok: true, json: async () => JSON.parse(text) }; };

const { hijriParts, toGregorian, upcoming } = await import('../src/pages/public/services/hijri.js');
const { CITIES, methodFor } = await import('../src/pages/public/services/places.js');
const { dayTimes, extraTimes, nextPrayer } = await import('../src/pages/public/services/prayerUtils.js');
const { loadAyahs, loadIndex, marked, normalize, searchQuran } = await import('../src/pages/public/services/quranSearch.js');
const { buildQuiz, loadScope } = await import('../src/pages/public/services/quizEngine.js');
const { zakat } = await import('../src/pages/public/services/zakat.js');

test('hijri conversion round-trips and events are ordered', () => {
  for (let i = 0; i < 1500; i += 1) { const d = new Date(2025, 0, 1 + i, 12); assert.equal(toGregorian(hijriParts(d))?.toDateString(), d.toDateString()); }
  assert.equal(toGregorian({ y: 1448, m: 9, d: 1 }).toDateString(), 'Mon Feb 08 2027');
  const list = upcoming(new Date(2026, 11, 25), 0, 7);
  assert.equal(list.length, 7);
  assert.deepEqual(list.map((x) => x.days), list.map((x) => x.days).sort((a, b) => a - b));
});

test('all 27 governorates have ordered prayer times and stable first cities', () => {
  assert.equal(CITIES.filter((c) => c.tz === 'Africa/Cairo').length, 27);
  assert.deepEqual(CITIES.slice(0, 5).map((c) => c.name), ['القاهرة', 'الإسكندرية', 'مكة المكرمة', 'المدينة المنورة', 'القدس']);
  const day = new Date('2026-06-21T12:00:00');
  CITIES.forEach((c, i) => {
    const { stamps } = dayTimes(i, methodFor(c), day);
    const order = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map((k) => stamps[k]);
    assert.ok(order.every((x, n) => Number.isFinite(x) && (n === 0 || x > order[n - 1])), c.name);
    assert.equal(extraTimes(i, methodFor(c), day).length, 4);
  });
  const cairo = dayTimes(0, 'Egypt', day);
  assert.equal(nextPrayer(0, 'Egypt', new Date(cairo.stamps.isha + 60000)).tomorrow, true);
});

test('search ignores spelling marks, ranks whole words, and highlights the right word', async () => {
  const rows = await loadIndex();
  assert.equal(rows.length, 6236);
  const hits = searchQuran(rows, 'إن مع العسر يسرا');
  assert.deepEqual(hits.map((x) => [x.surah, x.ayah]), [[94, 6], [94, 5]].sort((a, b) => hits.findIndex((h) => h.ayah === a[1]) - hits.findIndex((h) => h.ayah === b[1])));
  const hit = searchQuran(rows, 'الصابرين').find((x) => x.surah === 2 && x.ayah === 153);
  const [text] = await loadAyahs([[2, 153]]);
  const on = marked(text, hit, 'الصابرين').filter(([, m]) => m).map(([w]) => w);
  assert.equal(on.length, 1);
  assert.match(on[0], /بِرِينَ/);
  assert.equal(marked(text, hit, 'الصابرين').map(([w]) => w).join(''), text);
});

test('quiz questions have one right answer and distinct options', async () => {
  for (const scope of [{ juz: 30 }, { juz: 1 }, { surah: 55, from: 1, to: 78 }, { surah: 67, from: 1, to: 30 }]) {
    const rows = await loadScope(scope);
    for (const kind of ['next', 'end', 'surah']) {
      const quiz = buildQuiz(rows, [kind], 10);
      assert.ok(quiz.length >= 3, `${JSON.stringify(scope)} ${kind}: ${quiz.length}`);
      quiz.forEach((q) => { assert.ok(q.answer >= 0 && q.answer < q.options.length && q.options.length >= 3); assert.equal(new Set(q.options.map(normalize)).size, q.options.length); });
    }
  }
  const rows = await loadScope({ juz: 30 });
  assert.equal(rows.length, 564);
});

test('zakat uses nisab, karats and debts', () => {
  assert.equal(zakat({ price: 1000, cash: 84999 }).due, 0);
  assert.equal(zakat({ price: 1000, cash: 85000 }).due, 2125);
  assert.equal(zakat({ price: 1000, gold: { 21: 100 } }).net, 87500);
  assert.equal(zakat({ price: 1000, cash: 100000, debts: 20000 }).due, 0);
  assert.equal(zakat({ cash: 100000 }).ready, false);
  assert.equal(zakat({ price: 1000, cash: 90000, silver: 10 }).ready, false);
});

test('every dhikr has text, count and a source', () => {
  const groups = JSON.parse(readFileSync(new URL('../src/pages/public/services/data/adhkar.json', import.meta.url)));
  const items = groups.flatMap((g) => g.chapters.flatMap((c) => c.items));
  assert.ok(items.length > 300);
  items.forEach((x) => assert.ok(x.x.trim() && Number.isInteger(x.n) && x.n > 0 && x.r.trim(), x.x));
});

test('الاختبار: عدة سور وصفحات ونطاق كبير من غير أسئلة ملتبسة', async () => {
  const surahs = await loadScope({ surahs: [112, 114] });
  assert.equal(surahs.length, 4 + 5 + 6);
  const pages = await loadScope({ pages: [582, 583] });
  assert.ok(pages.length > 40 && pages.every((x) => x.s === 78 || x.s === 79));
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const all = await loadScope({ pages: [1, 604] }, true, rnd);
  assert.ok(all.length > 200 && all.length < 1500);
  const quiz = buildQuiz(all, ['next', 'end', 'surah'], 20, rnd);
  assert.equal(quiz.length, 20);
  for (const q of quiz) {
    assert.ok(q.options.length >= 3 && new Set(q.options).size === q.options.length && q.answer >= 0);
    if (q.kind !== 'next') assert.equal(all.find((x) => x.s === q.ref.s && x.a === q.ref.a).times, 1);
    if (q.kind === 'next') assert.equal(all.find((x) => x.t === q.text && x.s === q.ref.s && x.a === q.ref.a - 1)?.times, 1);
  }
});

test('الزكاة: تحويل سعر الأوقية لجرام ورفض البيانات الناقصة', async () => {
  const { CURRENCIES, toGrams } = await import('../src/pages/public/services/metalPrices.js');
  const rates = (n) => Object.fromEntries(CURRENCIES.map(([c]) => [c.toLowerCase(), n]));
  const out = toGrams({ date: '2026-01-01', xau: rates(3110.34768) }, { xag: rates(31.1034768) });
  assert.equal(Math.round(out.gold.EGP), 100);
  assert.equal(Math.round(out.silver.EGP), 1);
  assert.throws(() => toGrams({ date: '2026-01-01', xau: {} }, { xag: rates(1) }));
  assert.throws(() => toGrams({ date: '2026-01-01', xau: rates(1) }, { xag: rates(50) }));
});
