import { read, write } from './storage.js';

// سعر جرام الذهب (٢٤) والفضة عالميًا بالعملة المختارة: بيانات يومية مجانية بلا مفتاح (fawazahmed0/currency-api، رخصة CC0)
// ولها عنوانان، فلو وقع أحدهما نجرب الآخر. لا يُرسل أي مبلغ يكتبه الزائر.
const HOSTS = ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies', 'https://latest.currency-api.pages.dev/v1/currencies'];
const OUNCE = 31.1034768;
const FRESH = 6 * 3600 * 1000;
export const CURRENCIES = [
  ['EGP', 'جنيه مصري'], ['SAR', 'ريال سعودي'], ['AED', 'درهم إماراتي'], ['KWD', 'دينار كويتي'], ['QAR', 'ريال قطري'], ['BHD', 'دينار بحريني'],
  ['OMR', 'ريال عماني'], ['JOD', 'دينار أردني'], ['USD', 'دولار أمريكي'], ['EUR', 'يورو'], ['GBP', 'جنيه إسترليني'],
];
const CODES = CURRENCIES.map(([code]) => code);

async function fromHost(host) {
  const get = async (metal) => {
    const r = await fetch(`${host}/${metal}.min.json`, { signal: AbortSignal.timeout(9000) });
    if (!r.ok) throw new Error('price');
    return r.json();
  };
  const [xau, xag] = await Promise.all([get('xau'), get('xag')]);
  return toGrams(xau, xag);
}

export function toGrams(xau, xag) {
  const grams = (rates) => Object.fromEntries(CODES.map((c) => {
    const value = Number(rates?.[c.toLowerCase()]) / OUNCE;
    if (!(value > 0) || !Number.isFinite(value)) throw new Error('price');
    return [c, value];
  }));
  const out = { date: String(xau.date), gold: grams(xau.xau), silver: grams(xag.xag) };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.date) || out.gold.USD <= out.silver.USD) throw new Error('price');
  return out;
}

// { date, gold: {EGP…}, silver: {…} } — من الجهاز لو أحدث من ٦ ساعات، وإلا من المصدر، وإلا آخر سعر محفوظ
export async function loadPrices(force) {
  const saved = read('metal-prices', null);
  if (!force && saved && Date.now() - saved.at < FRESH) return saved;
  for (const host of HOSTS) {
    try {
      const next = { ...(await fromHost(host)), at: Date.now() };
      try { write('metal-prices', next); } catch { /* التخزين مغلق */ }
      return next;
    } catch { /* العنوان التالي */ }
  }
  if (saved) return saved;
  throw new Error('price');
}
