import { useState } from 'react';
import { Coins } from 'lucide-react';
import { Field, Input, Segmented } from '../../../../components/ui/Controls.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { GOLD_NISAB, KARATS, SILVER_NISAB, zakat } from '../zakat.js';
import { read, write } from '../storage.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const EMPTY = { price: '', silverPrice: '', cash: '', trade: '', owedToMe: '', debts: '', silver: '', gold: {}, nisab: 'gold' };
const money = (n) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 }).format(n);

export default function ZakatService() {
  // سعر الجرام فقط يُحفظ على الجهاز؛ المبالغ لا تُحفظ
  const [v, setV] = useState(() => ({ ...EMPTY, ...read('zakat-prices', {}) }));
  const set = (patch) => { const next = { ...v, ...patch }; setV(next); write('zakat-prices', { price: next.price, silverPrice: next.silverPrice }); };
  const num = (key, label, help) => (
    <Field label={label} help={help} htmlFor={`z-${key}`}><Input id={`z-${key}`} type="number" inputMode="decimal" min="0" placeholder="0" value={v[key]} onChange={(e) => set({ [key]: e.target.value })} /></Field>
  );
  const r = zakat(v);
  return (
    <>
      <ServiceHead kind="zakat" />
      <div className={`${h.container} ${t.split}`}>
        <div className={t.stack}>
          <section className={t.panel}>
            <h2 className={t.panelTitle}>سعر اليوم والنصاب</h2>
            <Segmented full label="حساب النصاب" value={v.nisab} onChange={(nisab) => set({ nisab })} options={[{ value: 'gold', label: `بالذهب (${money(GOLD_NISAB)} جم)` }, { value: 'silver', label: `بالفضة (${money(SILVER_NISAB)} جم)` }]} />
            <div className={t.duo}>{num('price', 'سعر جرام الذهب عيار ٢٤', 'اكتب سعر اليوم بعملتك.')}{num('silverPrice', 'سعر جرام الفضة', 'مطلوب لو عندك فضة أو تحسب النصاب بها.')}</div>
          </section>
          <section className={t.panel}>
            <h2 className={t.panelTitle}>أموالك</h2>
            <div className={t.duo}>
              {num('cash', 'النقد والمدخرات', 'في البيت والبنك.')}
              {num('trade', 'بضاعة التجارة', 'بسعر بيعها اليوم.')}
              {num('owedToMe', 'ديون لك مرجو سدادها')}
              {num('debts', 'ديون عليك حالّة', 'تُخصم من المجموع.')}
            </div>
          </section>
          <section className={t.panel}>
            <h2 className={t.panelTitle}>الذهب والفضة بالجرام</h2>
            <div className={t.duo}>
              {KARATS.map((k) => <Field key={k} label={`ذهب عيار ${money(k)}`} htmlFor={`z-g${k}`}><Input id={`z-g${k}`} type="number" inputMode="decimal" min="0" placeholder="0" value={v.gold[k] || ''} onChange={(e) => set({ gold: { ...v.gold, [k]: e.target.value } })} /></Field>)}
              {num('silver', 'فضة')}
            </div>
          </section>
        </div>
        <aside className={`${t.dateCard} ${t.sticky}`} aria-live="polite">
          <p className={t.kickerLight}><Coins size={16} aria-hidden="true" /> الزكاة المستحقة</p>
          <h2 className={t.zakatDue}>{r.ready ? money(r.due) : 'اكتب السعر أولًا'}</h2>
          {r.ready && (
            <dl className={t.zakatRows}>
              <div><dt>صافي المال</dt><dd>{money(r.net)}</dd></div>
              <div><dt>النصاب</dt><dd>{money(r.nisab)}</dd></div>
              <div><dt>الحالة</dt><dd>{r.net >= r.nisab ? 'بلغ النصاب' : 'لم يبلغ النصاب'}</dd></div>
            </dl>
          )}
          <p className={t.dateNote}>الزكاة ربع العشر (٢٫٥٪) على ما بلغ النصاب ومر عليه عام هجري. زكاة حُلي الزينة وخصم الديون فيهما خلاف بين العلماء، فاسأل دار الإفتاء عن حالتك. المبالغ لا تُحفظ ولا تُرسل.</p>
        </aside>
      </div>
    </>
  );
}
