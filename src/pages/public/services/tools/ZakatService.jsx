import { useEffect, useState } from 'react';
import { Coins, RefreshCw } from 'lucide-react';
import Select from '../../../../components/ui/Select.jsx';
import { Btn, Field, Input, Segmented } from '../../../../components/ui/Controls.jsx';
import ServiceHead from '../ServiceHead.jsx';
import { GOLD_NISAB, KARATS, SILVER_NISAB, zakat } from '../zakat.js';
import { CURRENCIES, loadPrices } from '../metalPrices.js';
import { dayText } from '../../publicFormat.js';
import { read, write } from '../storage.js';
import h from '../../PublicHome.module.css';
import t from './tools.module.css';

const EMPTY = { cash: '', trade: '', owedToMe: '', debts: '', silver: '', gold: {}, nisab: 'gold' };
const money = (n) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 }).format(n);

export default function ZakatService() {
  const [v, setV] = useState(EMPTY);
  // العملة والسعر المكتوب يدويًا فقط يُحفظان على الجهاز؛ المبالغ لا تُحفظ
  const [setup, setSetup] = useState(() => ({ currency: 'EGP', own: {}, ...read('zakat-setup', {}) }));
  const [market, setMarket] = useState({ data: null, state: 'loading' });
  const set = (patch) => setV({ ...v, ...patch });
  const save = (patch) => { const next = { ...setup, ...patch }; setSetup(next); write('zakat-setup', next); };
  const load = (force) => loadPrices(force).then((data) => setMarket({ data, state: 'ready' })).catch(() => setMarket({ data: null, state: 'failed' }));
  useEffect(() => { load(); }, []);

  const auto = (metal) => (market.data ? String(Math.round(market.data[metal][setup.currency] * 100) / 100) : '');
  const prices = { price: setup.own.price ?? auto('gold'), silverPrice: setup.own.silverPrice ?? auto('silver') };
  const typed = setup.own.price !== undefined || setup.own.silverPrice !== undefined;
  const unit = CURRENCIES.find(([code]) => code === setup.currency)?.[1] || '';
  const priceField = (key, label) => (
    <Field label={label} htmlFor={`z-${key}`}><Input id={`z-${key}`} type="number" inputMode="decimal" min="0" placeholder={market.state === 'loading' ? 'جاري جلب السعر' : '0'} value={prices[key]} onChange={(e) => save({ own: { ...setup.own, [key]: e.target.value } })} /></Field>
  );
  const num = (key, label, help) => (
    <Field label={label} help={help} htmlFor={`z-${key}`}><Input id={`z-${key}`} type="number" inputMode="decimal" min="0" placeholder="0" value={v[key]} onChange={(e) => set({ [key]: e.target.value })} /></Field>
  );
  const r = zakat({ ...v, ...prices });
  return (
    <>
      <ServiceHead kind="zakat" />
      <div className={`${h.container} ${t.split}`}>
        <div className={t.stack}>
          <section className={t.panel}>
            <h2 className={t.panelTitle}>سعر اليوم والنصاب</h2>
            <Segmented full label="حساب النصاب" value={v.nisab} onChange={(nisab) => set({ nisab })} options={[{ value: 'gold', label: `بالذهب (${money(GOLD_NISAB)} جم)` }, { value: 'silver', label: `بالفضة (${money(SILVER_NISAB)} جم)` }]} />
            <Field label="العملة"><Select aria-label="العملة" value={setup.currency} onChange={(e) => save({ currency: e.target.value, own: {} })}>{CURRENCIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</Select></Field>
            <div className={t.duo}>{priceField('price', 'سعر جرام الذهب عيار ٢٤')}{priceField('silverPrice', 'سعر جرام الفضة')}</div>
            <div className={t.priceNote} role="status">
              <p>{typed ? 'تستخدم سعرًا كتبته بنفسك.' : market.state === 'loading' ? 'جاري جلب سعر اليوم.' : market.state === 'failed' ? 'تعذر جلب السعر. اكتبه بنفسك أو حاول مرة أخرى.'
                : <>السعر العالمي يوم {dayText(market.data.date)}، وعيار ٢١ يساوي {money((prices.price * 21) / 24)}. سعر الصاغة عندك قد يختلف قليلًا، ويمكنك تعديله.</>}</p>
              <Btn variant="soft" icon={RefreshCw} onClick={() => { save({ own: {} }); load(true); }}>{typed ? 'استخدم سعر اليوم' : 'تحديث السعر'}</Btn>
            </div>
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
          {r.ready && <p className={t.dateG}>{unit}</p>}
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
