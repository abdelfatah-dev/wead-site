// زكاة المال: ربع العشر على ما بلغ النصاب (٨٥ جم ذهب خالص أو ٥٩٥ جم فضة)
export const GOLD_NISAB = 85;
export const SILVER_NISAB = 595;
export const KARATS = [24, 21, 18];
const n = (v) => Math.max(0, Number(v) || 0);

export function zakat(v) {
  const price = n(v.price), silverPrice = n(v.silverPrice);
  const pureGold = KARATS.reduce((sum, k) => sum + (n(v.gold?.[k]) * k) / 24, 0);
  const nisab = v.nisab === 'silver' ? SILVER_NISAB * silverPrice : GOLD_NISAB * price;
  const total = n(v.cash) + n(v.trade) + n(v.owedToMe) + pureGold * price + n(v.silver) * silverPrice;
  const net = Math.max(0, total - n(v.debts));
  const ready = nisab > 0 && !(pureGold && !price) && !(n(v.silver) && !silverPrice);
  return { ready, total, net, nisab, due: ready && net >= nisab ? net * 0.025 : 0 };
}
