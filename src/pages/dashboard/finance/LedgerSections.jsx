import { useState } from 'react';
import { Plus, Receipt, RotateCcw, XCircle } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import {
  correctExpense, createExpense, createTreasuryEntry, getTreasury, listExpenses, listPayments, newIdempotencyKey,
  voidExpense, voidPayment, voidTreasuryEntry,
} from '../../../services/financeApi.js';
import { formatDate } from '../../../utils/format.js';
import admin from '../AdminDirectoryPage.module.css';
import ReceiptModal from './ReceiptModal.jsx';
import { Badge, PeriodFilter, ReasonModal, Stat, Status } from './shared.jsx';
import { isoDay, money, monthStart } from './financeUtils.js';
import s from './finance.module.css';

const STATUS_OPTIONS = [['', 'الفعالة'], ['voided', 'الملغاة'], ['all', 'الكل']];

export function JournalSection({ settings }) {
  const [period, setPeriod] = useState({ from: monthStart(), to: isoDay() });
  const [filters, setFilters] = useState({ method: '', status: '' });
  const [receipt, setReceipt] = useState(null);
  const [voiding, setVoiding] = useState(null);
  const { data, error, loading, reload } = useLoader(() => listPayments({ ...period, ...filters }), [period.from, period.to, filters.method, filters.status]);
  const rows = data?.data || [];
  return (
    <Card title="سجل الدفعات">
      <div className={s.section}>
        <PeriodFilter value={period} onChange={setPeriod}>
          <label>الطريقة
            <Select value={filters.method} onChange={(e) => setFilters((f) => ({ ...f, method: e.target.value }))}>
              <option value="">كل الطرق</option>
              {settings.paymentMethods.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          </label>
          <label>الحالة
            <Select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
              {STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </label>
        </PeriodFilter>
        <Status loading={loading && !data} error={error} onRetry={reload} />
        {data && <div className={s.stats}><Stat label="إجمالي الدفعات الفعالة" value={money(data.total)} /><Stat label="عدد العمليات" value={String(data.results)} /></div>}
        {data && !rows.length && <EmptyState>لا توجد دفعات في هذه الفترة.</EmptyState>}
        <div className={s.cards}>
          {rows.map((p) => (
            <div key={p.id} className={`${s.card} ${p.status === 'voided' ? s.voided : ''}`}>
              <div className={s.cardTop}><strong>{p.student?.name || '—'} · {money(p.amount)}</strong>{p.status === 'voided' ? <Badge tone="danger">ملغاة</Badge> : <Badge tone="success">إيصال {p.receiptNo ?? 'قديم'}</Badge>}</div>
              <span className={s.cardMeta}>{formatDate(p.day)} · {p.method}{p.recordedBy ? ` · ${p.recordedBy}` : ''}{p.voidReason ? ` · سبب الإلغاء: ${p.voidReason}` : ''}</span>
              {p.status !== 'voided' && (
                <div className={s.actions}>
                  <button type="button" className={admin.linkButton} onClick={() => setReceipt(p.id)}><Receipt size={14} aria-hidden="true" />الإيصال</button>
                  <button type="button" className={`${admin.linkButton} ${admin.dangerLink}`} onClick={() => setVoiding(p)}><XCircle size={14} aria-hidden="true" />إلغاء</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      {receipt && <ReceiptModal paymentId={receipt} onClose={() => setReceipt(null)} />}
      {voiding && <ReasonModal title="إلغاء الدفعة" description={`إلغاء دفعة ${money(voiding.amount)} لـ${voiding.student?.name || 'الطالب'}. السجل يبقى ظاهرًا كملغى.`} onConfirm={async (reason) => { await voidPayment(voiding.id, reason); reload(); }} onClose={() => setVoiding(null)} />}
    </Card>
  );
}

function ExpenseForm({ settings, expense, onDone, onCancel }) {
  const { toast } = useDialogs();
  const [key] = useState(newIdempotencyKey);
  const [values, setValues] = useState({
    day: expense?.day || isoDay(), category: expense?.category || settings.expenseCategories[0] || '', amount: expense ? String(expense.amount) : '',
    method: expense?.method || settings.paymentMethods[0] || '', paidTo: expense?.paidTo || '', description: expense?.description || '', reason: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setValues((v) => ({ ...v, [k]: e.target.value })); setError(''); };
  const submit = async (event) => {
    event.preventDefault();
    if (!values.amount.trim()) { setError('اكتب المبلغ.'); return; }
    if (expense && !values.reason.trim()) { setError('اكتب سبب التصحيح.'); return; }
    setBusy(true);
    try {
      const { reason, ...body } = values;
      if (expense) await correctExpense(expense.id, { ...body, reason, idempotencyKey: key });
      else await createExpense({ ...body, idempotencyKey: key });
      toast(expense ? 'تم تصحيح المصروف' : 'تم تسجيل المصروف');
      onDone();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form className={s.mini} onSubmit={submit} noValidate>
      <div className={s.grid2}>
        <label>التاريخ<input type="date" value={values.day} max={isoDay()} onChange={set('day')} /></label>
        <label>التصنيف<Select value={values.category} onChange={set('category')}>{settings.expenseCategories.map((c) => <option key={c} value={c}>{c}</option>)}</Select></label>
        <label>المبلغ (ج.م)<input inputMode="decimal" value={values.amount} onChange={set('amount')} /></label>
        <label>طريقة الدفع<Select value={values.method} onChange={set('method')}>{settings.paymentMethods.map((m) => <option key={m} value={m}>{m}</option>)}</Select></label>
        <label>المستفيد (اختياري)<input value={values.paidTo} maxLength={120} onChange={set('paidTo')} /></label>
        <label>الوصف (اختياري)<input value={values.description} maxLength={300} onChange={set('description')} /></label>
      </div>
      {expense && <label>سبب التصحيح<input value={values.reason} maxLength={300} onChange={set('reason')} /></label>}
      {error && <p className={admin.formError} role="alert">{error}</p>}
      <div className={s.actions}>
        <button type="button" className={admin.secondaryButton} onClick={onCancel} disabled={busy}>إلغاء</button>
        <button type="submit" className={admin.primaryButton} disabled={busy}>{busy ? 'جاري الحفظ...' : 'حفظ'}</button>
      </div>
    </form>
  );
}

export function ExpensesSection({ settings }) {
  const [period, setPeriod] = useState({ from: monthStart(), to: isoDay() });
  const [filters, setFilters] = useState({ category: '', status: '' });
  const [mode, setMode] = useState(null);
  const [voiding, setVoiding] = useState(null);
  const { data, error, loading, reload } = useLoader(() => listExpenses({ ...period, ...filters }), [period.from, period.to, filters.category, filters.status]);
  const rows = data?.data || [];
  const done = () => { setMode(null); reload(); };
  return (
    <Card title="المصروفات" action={!mode && <button type="button" className={admin.primaryButton} onClick={() => setMode('new')}><Plus size={16} aria-hidden="true" />مصروف جديد</button>}>
      <div className={s.section}>
        {mode && <ExpenseForm settings={settings} expense={mode === 'new' ? null : mode} onDone={done} onCancel={() => setMode(null)} />}
        <PeriodFilter value={period} onChange={setPeriod}>
          <label>التصنيف
            <Select value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}>
              <option value="">كل التصنيفات</option>
              {settings.expenseCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </label>
          <label>الحالة
            <Select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
              {STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </label>
        </PeriodFilter>
        <Status loading={loading && !data} error={error} onRetry={reload} />
        {data && <Stat label="إجمالي المصروفات الفعالة" value={money(data.total)} />}
        {data && !rows.length && <EmptyState>لا توجد مصروفات في هذه الفترة.</EmptyState>}
        <div className={s.cards}>
          {rows.map((e) => (
            <div key={e.id} className={`${s.card} ${e.status === 'voided' ? s.voided : ''}`}>
              <div className={s.cardTop}><strong>{e.category} · {money(e.amount)}</strong>{e.status === 'voided' && <Badge tone="danger">ملغى</Badge>}</div>
              <span className={s.cardMeta}>{formatDate(e.day)}{e.method ? ` · ${e.method}` : ''}{e.paidTo ? ` · ${e.paidTo}` : ''}{e.description ? ` · ${e.description}` : ''}{e.voidReason ? ` · سبب الإلغاء: ${e.voidReason}` : ''}</span>
              {e.status === 'active' && (
                <div className={s.actions}>
                  <button type="button" className={admin.linkButton} onClick={() => setMode(e)}><RotateCcw size={14} aria-hidden="true" />تصحيح</button>
                  <button type="button" className={`${admin.linkButton} ${admin.dangerLink}`} onClick={() => setVoiding(e)}><XCircle size={14} aria-hidden="true" />إلغاء</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      {voiding && <ReasonModal title="إلغاء المصروف" description={`إلغاء مصروف ${money(voiding.amount)} (${voiding.category}). السجل لا يُحذف.`} onConfirm={async (reason) => { await voidExpense(voiding.id, reason); reload(); }} onClose={() => setVoiding(null)} />}
    </Card>
  );
}

const ENTRY_KINDS = [['opening', 'رصيد افتتاحي'], ['deposit', 'إيداع'], ['withdrawal', 'سحب'], ['adjustment', 'تسوية (+/−)']];
const ENTRY_LABELS = Object.fromEntries(ENTRY_KINDS);

function EntryForm({ onDone, onCancel }) {
  const { toast } = useDialogs();
  const [values, setValues] = useState({ kind: 'deposit', amount: '', day: isoDay(), note: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setValues((v) => ({ ...v, [k]: e.target.value })); setError(''); };
  const submit = async (event) => {
    event.preventDefault();
    if (!values.amount.trim() || !values.note.trim()) { setError('اكتب المبلغ والبيان.'); return; }
    setBusy(true);
    try { await createTreasuryEntry(values); toast('تم تسجيل حركة الخزينة'); onDone(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form className={s.mini} onSubmit={submit} noValidate>
      <div className={s.grid2}>
        <label>النوع<Select value={values.kind} onChange={set('kind')}>{ENTRY_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></label>
        <label>المبلغ{values.kind === 'adjustment' ? ' (سالب للنقص)' : ''}<input inputMode="decimal" value={values.amount} onChange={set('amount')} /></label>
        <label>التاريخ<input type="date" value={values.day} onChange={set('day')} /></label>
        <label>البيان<input value={values.note} maxLength={300} onChange={set('note')} /></label>
      </div>
      {error && <p className={admin.formError} role="alert">{error}</p>}
      <div className={s.actions}>
        <button type="button" className={admin.secondaryButton} onClick={onCancel} disabled={busy}>إلغاء</button>
        <button type="submit" className={admin.primaryButton} disabled={busy}>{busy ? 'جاري الحفظ...' : 'حفظ'}</button>
      </div>
    </form>
  );
}

export function TreasurySection() {
  const [period, setPeriod] = useState({ from: monthStart(), to: isoDay() });
  const [adding, setAdding] = useState(false);
  const [voiding, setVoiding] = useState(null);
  const { data, error, loading, reload } = useLoader(() => getTreasury(period), [period.from, period.to]);
  return (
    <Card title="خزينة المركز" action={!adding && <button type="button" className={admin.primaryButton} onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />حركة يدوية</button>}>
      <div className={s.section}>
        {adding && <EntryForm onDone={() => { setAdding(false); reload(); }} onCancel={() => setAdding(false)} />}
        <PeriodFilter value={period} onChange={setPeriod} />
        <Status loading={loading && !data} error={error} onRetry={reload} />
        {data && (
          <>
            <div className={s.stats}>
              <Stat label="رصيد أول المدة" value={money(data.opening)} />
              <Stat label="الداخل" value={money(data.inflow)} tone="success" hint={`تحصيل ${money(data.breakdown.collected)}`} />
              <Stat label="الخارج" value={money(data.outflow)} hint={`مصروفات ${money(data.breakdown.expenses)} · طاقم ${money(data.breakdown.staff)}`} />
              <Stat label="رصيد آخر المدة" value={money(data.closing)} tone={data.closing < 0 ? 'danger' : undefined} />
            </div>
            {data.byMethod.length > 0 && <p className={s.hint}>صافي الحركة حسب الطريقة: {data.byMethod.map((m) => `${m.method} ${money(m.net)}`).join(' · ')}</p>}
            <h3 className={admin.eyebrow}>الحركات اليدوية</h3>
            {data.entries.length ? (
              <div className={s.cards}>
                {data.entries.map((e) => (
                  <div key={e.id} className={`${s.card} ${e.status === 'voided' ? s.voided : ''}`}>
                    <div className={s.cardTop}><strong>{ENTRY_LABELS[e.kind]} · {money(e.amount)}</strong>{e.status === 'voided' && <Badge tone="danger">ملغاة</Badge>}</div>
                    <span className={s.cardMeta}>{formatDate(e.day)} · {e.note}{e.voidReason ? ` · سبب الإلغاء: ${e.voidReason}` : ''}</span>
                    {e.status === 'active' && <div className={s.actions}><button type="button" className={`${admin.linkButton} ${admin.dangerLink}`} onClick={() => setVoiding(e)}><XCircle size={14} aria-hidden="true" />إلغاء</button></div>}
                  </div>
                ))}
              </div>
            ) : <p className={s.hint}>لا توجد حركات يدوية في الفترة. الدفعات والمصروفات ومستحقات الطاقم تُحسب تلقائيًا.</p>}
          </>
        )}
      </div>
      {voiding && <ReasonModal title="إلغاء حركة الخزينة" onConfirm={async (reason) => { await voidTreasuryEntry(voiding.id, reason); reload(); }} onClose={() => setVoiding(null)} />}
    </Card>
  );
}
