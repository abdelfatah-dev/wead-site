import { useState } from 'react';
import { Calculator, Check, Plus, Wallet, X, XCircle } from 'lucide-react';
import PdfReportButton from '../../../components/report/PdfReportButton.jsx';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import {
  adjustPayout, approvePayout, computePayouts, createFeePlan, createStaffRule, listFeePlans, listPayouts, listStaff,
  bulkPayPayouts, getPayoutReceipt, newIdempotencyKey, payPayout, saveFinanceSettings, setStaffRuleActive, updateFeePlan, voidPayout, voidPayoutPayment,
} from '../../../services/financeApi.js';
import { payoutReceiptModel } from '../../../utils/export/payoutReceipt.js';
import { formatDate } from '../../../utils/format.js';
import admin from '../AdminDirectoryPage.module.css';
import { Badge, ReasonModal, Status } from './shared.jsx';
import { isoDay, money, monthKey, monthLabel } from './financeUtils.js';
import s from './finance.module.css';

const BASIS = [['fixed_monthly', 'مبلغ شهري ثابت'], ['per_session', 'لكل جلسة مكتملة'], ['per_hour', 'لكل ساعة معتمدة'], ['per_student', 'لكل طالب نشط'], ['manual', 'يدوي']];
const STATE = { draft: ['مسودة', 'info'], approved: ['معتمد', 'warning'], partial: ['مصروف جزئيًا', 'warning'], paid: ['مصروف', 'success'] };
const CYCLES = [['monthly', 'شهري'], ['quarterly', 'ربع سنوي'], ['yearly', 'سنوي'], ['once', 'مرة واحدة']];

function RuleForm({ staff, onDone, onCancel }) {
  const [values, setValues] = useState({ user: staff[0]?.id || '', basis: 'fixed_monthly', rate: '', effectiveFrom: isoDay(), notes: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setValues((v) => ({ ...v, [k]: e.target.value })); setError(''); };
  const submit = async (event) => {
    event.preventDefault();
    if (!values.user || !values.rate.trim()) { setError('اختر الشخص واكتب القيمة.'); return; }
    setBusy(true);
    try { await createStaffRule(values); onDone(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form className={s.mini} onSubmit={submit} noValidate>
      <div className={s.grid2}>
        <label>المعلم/المشرف<Select value={values.user} onChange={set('user')}>{staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></label>
        <label>أساس الحساب<Select value={values.basis} onChange={set('basis')}>{BASIS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></label>
        <label>القيمة (ج.م)<input inputMode="decimal" value={values.rate} onChange={set('rate')} /></label>
        <label>يسري من<input type="date" value={values.effectiveFrom} onChange={set('effectiveFrom')} /></label>
      </div>
      <p className={s.hint}>القاعدة الجديدة تسري من تاريخها ولا تغير المستحقات المحسوبة سابقًا. لا توجد قواعد افتراضية.</p>
      {error && <p className={admin.formError} role="alert">{error}</p>}
      <div className={s.actions}>
        <button type="button" className={admin.secondaryButton} onClick={onCancel} disabled={busy}>إلغاء</button>
        <button type="submit" className={admin.primaryButton} disabled={busy}>{busy ? 'جاري الحفظ...' : 'حفظ القاعدة'}</button>
      </div>
    </form>
  );
}

function AdjustModal({ payout, onClose, onDone }) {
  const [rows, setRows] = useState(payout.adjustments.length ? payout.adjustments.map((a) => ({ label: a.label, amount: String(a.amount) })) : [{ label: '', amount: '' }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await adjustPayout(payout.id, rows.filter((r) => r.label.trim() || r.amount.trim())); onDone(); onClose(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={`تسويات ${payout.user.name}`} size="sm" onClose={onClose}>
      <div className={s.mini}>
        <p className={s.hint}>الأساس المحسوب: {money(payout.base)}. اكتب مبلغًا سالبًا للخصم (مثال: -50).</p>
        {rows.map((row, i) => (
          <div key={i} className={s.grid2}>
            <label>السبب<input value={row.label} maxLength={120} onChange={(e) => setRows((r) => r.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} /></label>
            <label>المبلغ<input inputMode="decimal" value={row.amount} onChange={(e) => setRows((r) => r.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} /></label>
          </div>
        ))}
        <button type="button" className={admin.linkButton} onClick={() => setRows((r) => [...r, { label: '', amount: '' }])}><Plus size={14} aria-hidden="true" />بند آخر</button>
        {error && <p className={admin.formError} role="alert">{error}</p>}
        <div className={s.actions}>
          <button type="button" className={admin.secondaryButton} onClick={onClose} disabled={busy}>إلغاء</button>
          <button type="button" className={admin.primaryButton} onClick={save} disabled={busy}>حفظ</button>
        </div>
      </div>
    </Modal>
  );
}

function PayModal({ payouts, settings, onClose, onDone }) {
  const bulk = payouts.length > 1;
  const [values, setValues] = useState({ day: isoDay(), method: settings.paymentMethods[0] || '', treasury: '', amount: bulk ? '' : String(payouts[0].remaining) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (bulk) await bulkPayPayouts({ day: values.day, method: values.method, treasury: values.treasury, items: payouts.map((p) => ({ id: p.id, idempotencyKey: newIdempotencyKey() })) });
      else await payPayout(payouts[0].id, { ...values, amount: values.amount, idempotencyKey: newIdempotencyKey() });
      onDone(); onClose();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return <Modal title={bulk ? `صرف ${payouts.length} مستحقات` : `صرف مستحق ${payouts[0].user.name}`} size="sm" onClose={onClose}>
    <form className={s.mini} onSubmit={submit}>
      {!bulk && <label>المبلغ (المتبقي {money(payouts[0].remaining)})<input required inputMode="decimal" value={values.amount} onChange={(e) => setValues((v) => ({ ...v, amount: e.target.value }))} /></label>}
      {bulk && <p className={s.hint}>سيُصرف المتبقي كاملًا لكل مستحق محدد، بمفاتيح مستقلة تمنع التكرار.</p>}
      <div className={s.grid2}>
        <label>تاريخ الصرف<input required type="date" value={values.day} onChange={(e) => setValues((v) => ({ ...v, day: e.target.value }))} /></label>
        <label>طريقة الدفع<Select required value={values.method} onChange={(e) => setValues((v) => ({ ...v, method: e.target.value }))}>{settings.paymentMethods.map((m) => <option key={m}>{m}</option>)}</Select></label>
        <label>الخزينة<input maxLength={80} value={values.treasury} onChange={(e) => setValues((v) => ({ ...v, treasury: e.target.value }))} placeholder="اختياري" /></label>
      </div>
      {error && <p className={admin.formError} role="alert">{error}</p>}
      <div className={s.actions}><button type="button" className={admin.secondaryButton} onClick={onClose}>إلغاء</button><button type="submit" className={admin.primaryButton} disabled={busy}>{busy ? 'جاري الصرف…' : 'تأكيد الصرف'}</button></div>
    </form>
  </Modal>;
}

export function StaffSection({ settings }) {
  const { confirm, toast } = useDialogs();
  const [periodKey, setPeriodKey] = useState(monthKey());
  const [adding, setAdding] = useState(false);
  const [adjusting, setAdjusting] = useState(null);
  const [voiding, setVoiding] = useState(null);
  const [paying, setPaying] = useState(null);
  const [selected, setSelected] = useState([]);
  const [manualUnits, setManualUnits] = useState({});
  const staff = useLoader(() => listStaff(), []);
  const payouts = useLoader(() => listPayouts({ periodKey }), [periodKey]);
  const act = async (fn, message) => { try { await fn(); toast(message); payouts.reload(); } catch (err) { toast(err.message, 'error'); } };

  return (
    <div className={s.page}>
      <Card title={`مستحقات ${monthLabel(periodKey)}`}>
        <div className={s.section}>
          <div className={s.toolbar}>
            <label>الشهر<input type="month" value={periodKey} onChange={(e) => setPeriodKey(e.target.value)} /></label>
            <button type="button" className={admin.primaryButton} onClick={() => act(() => computePayouts(periodKey, Object.fromEntries(Object.entries(manualUnits).map(([id, value]) => [id, Number(value)]))), 'تم حساب المسودات')}><Calculator size={16} aria-hidden="true" />حساب المستحقات</button>
          </div>
          {(staff.data || []).filter((u) => ['per_hour', 'manual'].includes(u.rules.find((r) => r.active)?.basis)).map((u) => <label className={s.inlineField} key={u.id}>{u.name} — {u.rules.find((r) => r.active)?.basisLabel}<input type="number" min="0" step="0.25" value={manualUnits[u.id] || ''} onChange={(e) => setManualUnits((v) => ({ ...v, [u.id]: e.target.value }))} placeholder="الوحدات المعتمدة" /></label>)}
          {selected.length > 0 && <div className={s.bulkBar}><span>تم تحديد {selected.length}</span><button type="button" className={admin.primaryButton} onClick={() => setPaying((payouts.data || []).filter((p) => selected.includes(p.id)))}><Wallet size={14} />صرف المتبقي جماعيًا</button></div>}
          <p className={s.hint}>الحساب من القواعد التي حددتها الإدارة فقط: الجلسات المكتملة في الشهر، أو الطلاب النشطين في الحلقات وقت الحساب. المسودة تُراجع وتُعتمد ثم تُصرف.</p>
          <Status loading={payouts.loading && !payouts.data} error={payouts.error} onRetry={payouts.reload} />
          {payouts.data && !payouts.data.length && <EmptyState>لا توجد مستحقات لهذا الشهر بعد.</EmptyState>}
          <div className={s.cards}>
            {(payouts.data || []).map((p) => {
              const [label, tone] = STATE[p.state];
              return (
                <div key={p.id} className={s.card}>
                  <div className={s.cardTop}><strong>{p.user.name} · {money(p.net)}</strong><Badge tone={tone}>{label}</Badge></div>
                  <span className={s.cardMeta}>{p.basisLabel}: {p.units} × {money(p.rate)} = {money(p.base)}{p.adjustments.map((a) => ` · ${a.label} ${money(a.amount)}`).join('')}</span>
                  <span className={s.cardMeta}>الإجمالي {money(p.net)} · المدفوع {money(p.paid)} · المتبقي {money(p.remaining)}</span>
                  {['approved', 'partial'].includes(p.state) && <label className={s.selectRow}><input type="checkbox" checked={selected.includes(p.id)} onChange={(e) => setSelected((items) => e.target.checked ? [...items, p.id] : items.filter((id) => id !== p.id))} />تحديد للصرف الجماعي</label>}
                  {(p.payments || []).map((payment) => <div key={payment.id} className={s.paymentRow}><span>{formatDate(payment.day)} · {money(payment.amount)} · {payment.method}{payment.treasury ? ` · ${payment.treasury}` : ''}</span><div className={s.actions}><PdfReportButton className={s.smallButton} label="سند PDF" model={async () => payoutReceiptModel(await getPayoutReceipt(payment.id))} /><button type="button" className={admin.dangerLink} onClick={async () => { const reason = window.prompt('سبب عكس الدفعة'); if (reason) { await voidPayoutPayment(payment.id, reason); payouts.reload(); } }}>عكس</button></div></div>)}
                  <div className={s.actions}>
                    {p.state === 'draft' && <button type="button" className={admin.linkButton} onClick={() => setAdjusting(p)}>تسويات</button>}
                    {p.state === 'draft' && <button type="button" className={admin.linkButton} onClick={async () => { if (await confirm({ title: 'اعتماد المستحق؟', description: `${p.user.name}: ${money(p.net)}. لا يمكن تعديله بعد الاعتماد.`, confirmLabel: 'اعتماد', tone: 'primary' })) act(() => approvePayout(p.id), 'تم الاعتماد'); }}><Check size={14} aria-hidden="true" />اعتماد</button>}
                    {['approved', 'partial'].includes(p.state) && <button type="button" className={admin.linkButton} onClick={() => setPaying([p])}><Wallet size={14} aria-hidden="true" />صرف</button>}
                    <button type="button" className={`${admin.linkButton} ${admin.dangerLink}`} onClick={() => setVoiding(p)}><XCircle size={14} aria-hidden="true" />إلغاء</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>
      <Card title="قواعد مستحقات الطاقم" action={!adding && staff.data?.length > 0 && <button type="button" className={admin.secondaryButton} onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />قاعدة</button>}>
        <div className={s.section}>
          {adding && <RuleForm staff={staff.data} onDone={() => { setAdding(false); staff.reload(); toast('تم حفظ القاعدة'); }} onCancel={() => setAdding(false)} />}
          <Status loading={staff.loading && !staff.data} error={staff.error} onRetry={staff.reload} />
          <div className={s.cards}>
            {(staff.data || []).map((u) => (
              <div key={u.id} className={s.card}>
                <div className={s.cardTop}><strong>{u.name}</strong><span className={s.cardMeta}>{u.role === 'teacher' ? 'معلم' : 'مشرف'}</span></div>
                {u.rules.length ? u.rules.map((r) => (
                  <span key={r.id} className={`${s.cardMeta} ${r.active ? '' : s.voided}`}>
                    {r.basisLabel}: {money(r.rate)} من {formatDate(r.effectiveFrom)}{' '}
                    <button type="button" className={admin.linkButton} onClick={async () => { await setStaffRuleActive(r.id, !r.active); staff.reload(); }}>{r.active ? 'إيقاف' : 'تفعيل'}</button>
                  </span>
                )) : <span className={s.cardMeta}>لا توجد قاعدة — لن تُحسب له مستحقات.</span>}
              </div>
            ))}
          </div>
        </div>
      </Card>
      {adjusting && <AdjustModal payout={adjusting} onClose={() => setAdjusting(null)} onDone={payouts.reload} />}
      {voiding && <ReasonModal title="إلغاء المستحق" onConfirm={async (reason) => { await voidPayout(voiding.id, reason); payouts.reload(); }} onClose={() => setVoiding(null)} />}
      {paying && <PayModal payouts={paying} settings={settings} onClose={() => setPaying(null)} onDone={() => { setSelected([]); payouts.reload(); }} />}
    </div>
  );
}

function ChipList({ label, items, onChange }) {
  const [value, setValue] = useState('');
  const add = () => { const v = value.trim(); if (v && !items.includes(v)) onChange([...items, v]); setValue(''); };
  return (
    <div className={s.mini}>
      <span className={s.hint}>{label}</span>
      <div className={s.chipEditor}>
        {items.map((item) => (
          <span key={item}>{item}<button type="button" aria-label={`حذف ${item}`} onClick={() => onChange(items.filter((x) => x !== item))}><X size={13} /></button></span>
        ))}
      </div>
      <div className={s.toolbar}>
        <label>إضافة<input value={value} maxLength={60} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /></label>
        <button type="button" className={admin.secondaryButton} onClick={add}><Plus size={16} aria-hidden="true" />إضافة</button>
      </div>
    </div>
  );
}

function FeePlans() {
  const { toast } = useDialogs();
  const { data, error, loading, reload } = useLoader(() => listFeePlans(), []);
  const [values, setValues] = useState({ name: '', amount: '', cycle: 'monthly' });
  const [formError, setFormError] = useState('');
  const add = async (event) => {
    event.preventDefault();
    try { await createFeePlan(values); setValues({ name: '', amount: '', cycle: 'monthly' }); toast('تمت إضافة الخطة'); reload(); } catch (err) { setFormError(err.message); }
  };
  return (
    <Card title="خطط الرسوم">
      <div className={s.section}>
        <Status loading={loading && !data} error={error} onRetry={reload} />
        <div className={s.cards}>
          {(data || []).map((p) => (
            <div key={p.id} className={`${s.card} ${p.active ? '' : s.voided}`}>
              <div className={s.cardTop}><strong>{p.name}</strong><span>{money(p.amount)}</span></div>
              <span className={s.cardMeta}>{CYCLES.find(([v]) => v === p.cycle)?.[1]}{p.program ? ` · ${p.program.name}` : ''} <button type="button" className={admin.linkButton} onClick={async () => { await updateFeePlan(p.id, { active: !p.active }); reload(); }}>{p.active ? 'إيقاف' : 'تفعيل'}</button></span>
            </div>
          ))}
        </div>
        <form className={s.mini} onSubmit={add} noValidate>
          <div className={s.grid2}>
            <label>اسم الخطة<input value={values.name} maxLength={120} onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))} /></label>
            <label>القيمة (ج.م)<input inputMode="decimal" value={values.amount} onChange={(e) => setValues((v) => ({ ...v, amount: e.target.value }))} /></label>
            <label>الدورية<Select value={values.cycle} onChange={(e) => setValues((v) => ({ ...v, cycle: e.target.value }))}>{CYCLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></label>
          </div>
          {formError && <p className={admin.formError} role="alert">{formError}</p>}
          <div className={s.actions}><button type="submit" className={admin.secondaryButton}><Plus size={16} aria-hidden="true" />إضافة خطة</button></div>
        </form>
      </div>
    </Card>
  );
}

export function SettingsSection({ settings, onSaved }) {
  const { toast } = useDialogs();
  const [draft, setDraft] = useState(settings);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const rules = draft.sibling.rules;
  const save = async () => {
    setBusy(true); setError('');
    try {
      const saved = await saveFinanceSettings({
        dueDayOfMonth: Number(draft.dueDayOfMonth), graceDays: Number(draft.graceDays),
        paymentMethods: draft.paymentMethods, expenseCategories: draft.expenseCategories,
        sibling: { enabled: draft.sibling.enabled, rules: rules.map((r) => ({ fromChild: Number(r.fromChild), percent: Number(r.percent) })) },
      });
      onSaved(saved);
      toast('تم حفظ الإعدادات المالية');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <div className={s.page}>
      <Card title="قواعد الاستحقاق والخصومات">
        <div className={s.section}>
          <div className={s.grid2}>
            <label className={s.mini}>يوم الاستحقاق في الشهر<input type="number" min={1} max={28} value={draft.dueDayOfMonth} onChange={(e) => setDraft((d) => ({ ...d, dueDayOfMonth: e.target.value }))} /></label>
            <label className={s.mini}>مهلة السماح قبل اعتباره متأخرًا (أيام)<input type="number" min={0} max={60} value={draft.graceDays} onChange={(e) => setDraft((d) => ({ ...d, graceDays: e.target.value }))} /></label>
          </div>
          <label className={s.toolbar}><input type="checkbox" checked={draft.sibling.enabled} onChange={(e) => setDraft((d) => ({ ...d, sibling: { ...d.sibling, enabled: e.target.checked } }))} /> تفعيل خصم الإخوة</label>
          {draft.sibling.enabled && (
            <div className={s.mini}>
              <p className={s.hint}>الابن الأعلى رسومًا يدفع كاملًا؛ ثم الترتيب حسب الرسوم ثم الأقدم تسجيلًا. حدد النسبة لكل ترتيب.</p>
              {rules.map((r, i) => (
                <div key={i} className={s.grid2}>
                  <label>من الابن رقم<input type="number" min={2} max={10} value={r.fromChild} onChange={(e) => setDraft((d) => ({ ...d, sibling: { ...d.sibling, rules: rules.map((x, j) => (j === i ? { ...x, fromChild: e.target.value } : x)) } }))} /></label>
                  <label>نسبة الخصم %<input inputMode="decimal" value={r.percent} onChange={(e) => setDraft((d) => ({ ...d, sibling: { ...d.sibling, rules: rules.map((x, j) => (j === i ? { ...x, percent: e.target.value } : x)) } }))} /></label>
                </div>
              ))}
              <button type="button" className={admin.linkButton} onClick={() => setDraft((d) => ({ ...d, sibling: { ...d.sibling, rules: [...rules, { fromChild: rules.length + 2, percent: '' }] } }))}><Plus size={14} aria-hidden="true" />قاعدة</button>
            </div>
          )}
          <ChipList label="طرق الدفع" items={draft.paymentMethods} onChange={(paymentMethods) => setDraft((d) => ({ ...d, paymentMethods }))} />
          <ChipList label="تصنيفات المصروفات" items={draft.expenseCategories} onChange={(expenseCategories) => setDraft((d) => ({ ...d, expenseCategories }))} />
          {error && <p className={admin.formError} role="alert">{error}</p>}
          <div className={s.actions}><button type="button" className={admin.primaryButton} onClick={save} disabled={busy}>{busy ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</button></div>
        </div>
      </Card>
      <FeePlans />
    </div>
  );
}
