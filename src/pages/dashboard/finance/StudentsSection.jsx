import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, MessageSquareText, Plus, Receipt, RotateCcw, Search, XCircle } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { listHalaqas } from '../../../services/api.js';
import {
  correctPayment, createCharge, createPayment, getStatement, listBalances, newIdempotencyKey, voidCharge, voidPayment,
} from '../../../services/financeApi.js';
import { formatDate } from '../../../utils/format.js';
import admin from '../AdminDirectoryPage.module.css';
import ReceiptModal from './ReceiptModal.jsx';
import { Badge, ReasonModal, Stat, Status } from './shared.jsx';
import { BALANCE_STATUS, CHARGE_STATUS, isoDay, money } from './financeUtils.js';
import s from './finance.module.css';
import { firstName } from '../../../utils/names.js';

const STATUS_FILTERS = [['', 'الكل'], ['due', 'عليهم مستحقات'], ['overdue', 'متأخرون'], ['credit', 'رصيد مقدم'], ['clear', 'لا مستحقات']];

// نموذج دفعة: مفتاح منع تكرار واحد طوال فتح النموذج، والمدخلات تبقى عند الخطأ
export function PaymentForm({ studentId, methods, suggested, payment, onDone, onCancel }) {
  const { toast } = useDialogs();
  const [key] = useState(newIdempotencyKey);
  const [values, setValues] = useState({
    amount: payment ? String(payment.amount) : suggested > 0 ? String(suggested) : '',
    day: payment?.day || isoDay(), method: payment?.method || methods[0] || '', notes: '', reason: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDup, setConfirmDup] = useState(false);
  const set = (key2) => (e) => { setValues((v) => ({ ...v, [key2]: e.target.value })); setError(''); };

  const submit = async (event) => {
    event.preventDefault();
    if (!values.amount.trim()) { setError('اكتب المبلغ.'); return; }
    if (payment && !values.reason.trim()) { setError('اكتب سبب التصحيح.'); return; }
    setBusy(true);
    try {
      const body = { amount: values.amount.trim(), day: values.day, method: values.method, notes: values.notes || undefined, idempotencyKey: key, ...(confirmDup ? { confirmDuplicate: true } : {}) };
      if (payment) {
        await correctPayment(payment.id, { ...body, reason: values.reason.trim() });
        toast('تم تصحيح الدفعة وحُفظت القديمة كملغاة');
      } else {
        const result = await createPayment({ student: studentId, ...body });
        toast(result.duplicate ? 'هذه الدفعة مسجلة بالفعل — لم تُكرر' : `تم تسجيل الدفعة — إيصال رقم ${result.data.payment.receiptNo}`);
      }
      onDone();
    } catch (err) {
      if (err.code === 'POSSIBLE_DUPLICATE') setConfirmDup(true);
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <form className={s.mini} onSubmit={submit} noValidate>
      <div className={s.grid2}>
        <label>المبلغ (ج.م)<input inputMode="decimal" value={values.amount} onChange={set('amount')} placeholder="مثال: 250 أو 150.50" /></label>
        <label>تاريخ الدفع<input type="date" value={values.day} max={isoDay()} onChange={set('day')} /></label>
        <label>طريقة الدفع
          <Select value={values.method} onChange={set('method')}>{methods.map((m) => <option key={m} value={m}>{m}</option>)}</Select>
        </label>
        <label>ملاحظة داخلية (اختياري)<input value={values.notes} maxLength={300} onChange={set('notes')} /></label>
      </div>
      {payment && <label>سبب التصحيح<input value={values.reason} maxLength={300} onChange={set('reason')} /></label>}
      {!payment && <p className={s.hint}>المبلغ الأكبر من المستحق يُحفظ كرصيد مقدم ويُخصم تلقائيًا من الاستحقاقات القادمة.</p>}
      {error && <p className={admin.formError} role="alert">{error}{confirmDup && ' — اضغط «تسجيل» مرة أخرى للتأكيد.'}</p>}
      <div className={s.actions}>
        <button type="button" className={admin.secondaryButton} onClick={onCancel} disabled={busy}>إلغاء</button>
        <button type="submit" className={admin.primaryButton} disabled={busy}>{busy ? 'جاري الحفظ...' : payment ? 'حفظ التصحيح' : 'تسجيل الدفعة'}</button>
      </div>
    </form>
  );
}

function ChargeForm({ studentId, onDone, onCancel }) {
  const { toast } = useDialogs();
  const [values, setValues] = useState({ description: '', amount: '', dueDay: isoDay(), discountPercent: '', discountLabel: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => { setValues((v) => ({ ...v, [key]: e.target.value })); setError(''); };
  const submit = async (event) => {
    event.preventDefault();
    if (!values.description.trim() || !values.amount.trim()) { setError('اكتب وصف الرسوم وقيمتها.'); return; }
    setBusy(true);
    try {
      await createCharge({ student: studentId, ...values, discountPercent: values.discountPercent || undefined });
      toast('تمت إضافة الرسوم');
      onDone();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form className={s.mini} onSubmit={submit} noValidate>
      <div className={s.grid2}>
        <label>الوصف<input value={values.description} maxLength={200} onChange={set('description')} placeholder="مثال: رسوم برنامج صيفي" /></label>
        <label>القيمة (ج.م)<input inputMode="decimal" value={values.amount} onChange={set('amount')} /></label>
        <label>تاريخ الاستحقاق<input type="date" value={values.dueDay} onChange={set('dueDay')} /></label>
        <label>خصم % (اختياري)<input inputMode="decimal" value={values.discountPercent} onChange={set('discountPercent')} /></label>
        <label>سبب الخصم<input value={values.discountLabel} maxLength={80} onChange={set('discountLabel')} /></label>
      </div>
      {error && <p className={admin.formError} role="alert">{error}</p>}
      <div className={s.actions}>
        <button type="button" className={admin.secondaryButton} onClick={onCancel} disabled={busy}>إلغاء</button>
        <button type="submit" className={admin.primaryButton} disabled={busy}>{busy ? 'جاري الحفظ...' : 'إضافة الرسوم'}</button>
      </div>
    </form>
  );
}

// كشف حساب طالب: المستحقات والدفعات + تسجيل/إلغاء/تصحيح
export function StatementModal({ studentId, methods, onClose, onChanged }) {
  const { data, error, loading, reload } = useLoader(() => getStatement(studentId), [studentId]);
  const [mode, setMode] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [voiding, setVoiding] = useState(null);
  const done = () => { setMode(null); reload(); onChanged?.(); };

  return (
    <Modal title={data ? `كشف حساب ${data.student.name}` : 'كشف الحساب'} onClose={onClose}>
      <Status loading={loading && !data} error={error} onRetry={reload} />
      {data && (
        <div className={s.section}>
          <div className={s.stats}>
            <Stat label="المستحق" value={money(data.due)} tone={data.due > 0 ? 'danger' : undefined} />
            {data.overdue > 0 && <Stat label="منها متأخر" value={money(data.overdue)} tone="danger" />}
            <Stat label="رصيد مقدم" value={money(data.credit)} tone={data.credit > 0 ? 'success' : undefined} />
            <Stat label="إجمالي المدفوع" value={money(data.totalPaid)} />
          </div>
          {data.subscription
            ? <p className={s.hint}>الاشتراك: {money(data.subscription.amount)} ({data.subscription.cycleLabel}){data.subscription.discount ? ` · خصم ${data.subscription.discount.label} ${data.subscription.discount.percent}%` : ''}{data.subscription.exemption ? ` · إعفاء ${data.subscription.exemption.percent}%` : ''}</p>
            : <p className={s.hint}>لا يوجد اشتراك مسجل. أنشئه من <Link to={`/dashboard/admin/students/${studentId}`}>ملف الطالب</Link>.</p>}

          {mode === 'pay' && <PaymentForm studentId={studentId} methods={methods} suggested={data.due} onDone={done} onCancel={() => setMode(null)} />}
          {mode === 'charge' && <ChargeForm studentId={studentId} onDone={done} onCancel={() => setMode(null)} />}
          {mode?.correct && <PaymentForm studentId={studentId} methods={methods} payment={mode.correct} onDone={done} onCancel={() => setMode(null)} />}
          {!mode && (
            <div className={s.actions}>
              <button type="button" className={admin.primaryButton} onClick={() => setMode('pay')}><Plus size={16} aria-hidden="true" />تسجيل دفعة</button>
              <button type="button" className={admin.secondaryButton} onClick={() => setMode('charge')}><Plus size={16} aria-hidden="true" />رسوم إضافية</button>
            </div>
          )}

          <h3 className={admin.eyebrow}>المستحقات</h3>
          {data.charges.length ? (
            <div className={s.cards}>
              {data.charges.map((c) => {
                const [label, tone] = CHARGE_STATUS[c.status] || ['—', 'info'];
                return (
                  <div key={c.id} className={s.card}>
                    <div className={s.cardTop}><strong>{c.description}</strong><Badge tone={tone}>{label}</Badge></div>
                    <span className={s.cardMeta}>
                      يستحق {formatDate(c.dueDay)} · الصافي {money(c.net)}
                      {c.discounts.length > 0 && ` (من ${money(c.gross)}: ${c.discounts.map((d) => `${d.label} ${money(d.amount)}`).join('، ')})`}
                      {c.remaining > 0 && c.paid > 0 && ` · المتبقي ${money(c.remaining)}`}
                    </span>
                    <div className={s.actions}>
                      <button type="button" className={`${admin.linkButton} ${admin.dangerLink}`} onClick={() => setVoiding({ kind: 'charge', item: c })}><XCircle size={14} aria-hidden="true" />إلغاء المستحق</button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <p className={s.hint}>لا توجد مستحقات. تُولَّد الاستحقاقات الشهرية من «نظرة عامة».</p>}

          <h3 className={admin.eyebrow}>الدفعات</h3>
          {data.payments.length ? (
            <div className={s.cards}>
              {data.payments.map((p) => (
                <div key={p.id} className={`${s.card} ${p.status === 'voided' ? s.voided : ''}`}>
                  <div className={s.cardTop}>
                    <strong>{money(p.amount)}</strong>
                    {p.status === 'voided' ? <Badge tone="danger">ملغاة</Badge> : <Badge tone="success">إيصال {p.receiptNo ?? 'قديم'}</Badge>}
                  </div>
                  <span className={s.cardMeta}>{formatDate(p.day)} · {p.method}{p.recordedBy ? ` · سجّلها ${p.recordedBy}` : ''}{p.notes ? ` · ${p.notes}` : ''}{p.voidReason ? ` · سبب الإلغاء: ${p.voidReason}` : ''}</span>
                  {p.status !== 'voided' && (
                    <div className={s.actions}>
                      <button type="button" className={admin.linkButton} onClick={() => setReceipt(p.id)}><Receipt size={14} aria-hidden="true" />الإيصال</button>
                      <button type="button" className={admin.linkButton} onClick={() => setMode({ correct: p })}><RotateCcw size={14} aria-hidden="true" />تصحيح</button>
                      <button type="button" className={`${admin.linkButton} ${admin.dangerLink}`} onClick={() => setVoiding({ kind: 'payment', item: p })}><XCircle size={14} aria-hidden="true" />إلغاء</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : <p className={s.hint}>لا توجد دفعات مسجلة.</p>}
        </div>
      )}
      {receipt && <ReceiptModal paymentId={receipt} onClose={() => setReceipt(null)} />}
      {voiding && (
        <ReasonModal
          title={voiding.kind === 'payment' ? 'إلغاء الدفعة' : 'إلغاء المستحق'}
          description={voiding.kind === 'payment'
            ? `إلغاء دفعة ${money(voiding.item.amount)}. السجل لا يُحذف ويبقى ظاهرًا كملغى، ويُبلَّغ ولي الأمر بالتصحيح.`
            : `إلغاء مستحق «${voiding.item.description}». السجل لا يُحذف.`}
          onConfirm={async (reason) => {
            await (voiding.kind === 'payment' ? voidPayment(voiding.item.id, reason) : voidCharge(voiding.item.id, reason));
            done();
          }}
          onClose={() => setVoiding(null)}
        />
      )}
    </Modal>
  );
}

// أدوات المتأخرين: نسخ القايمة (للمتابعة) ونص تذكير جاهز يبعته المسؤول بنفسه
const reminderText = (row) => `السلام عليكم ورحمة الله، تذكير بسيط من مركز واعد: اشتراك ${firstName(row.student.name)} متأخر عليه ${money(row.overdue || row.due)}. لو تم الدفع برجاء تجاهل الرسالة، وجزاكم الله خيرًا.`;
function OverdueTools({ rows }) {
  const { toast } = useDialogs();
  const copy = async (text, done) => {
    try { await navigator.clipboard.writeText(text); toast(done); } catch { toast('المتصفح منع النسخ، جرّب تاني', 'error'); }
  };
  const list = () => rows.map((r, i) => `${i + 1}. ${r.student.name} — ${r.student.halaqa || 'بدون حلقة'} — ${money(r.overdue || r.due)}`).join('\n');
  return (
    <div className={s.actions}>
      <button type="button" className={admin.secondaryButton} onClick={() => copy(list(), `اتنسخت قايمة ${rows.length} متأخر`)}><Copy size={16} aria-hidden="true" />نسخ قايمة المتأخرين</button>
      <button type="button" className={admin.secondaryButton} onClick={() => copy(rows.map(reminderText).join('\n\n'), 'اتنسخت رسايل التذكير، كل رسالة في فقرة')}><MessageSquareText size={16} aria-hidden="true" />نسخ رسايل التذكير</button>
    </div>
  );
}

export default function StudentsSection({ settings }) {
  const [filters, setFilters] = useState({ q: '', halaqa: '', status: '' });
  const [query, setQuery] = useState(filters);
  const [open, setOpen] = useState(null);
  const halaqas = useLoader(() => listHalaqas(), []);
  const { data, error, loading, reload } = useLoader(() => listBalances(query), [query.q, query.halaqa, query.status]);
  const rows = data?.data || [];
  const halaqaOptions = useMemo(() => (Array.isArray(halaqas.data) ? halaqas.data : []), [halaqas.data]);

  return (
    <Card title="أرصدة الطلاب">
      <div className={s.section}>
        <form className={s.toolbar} onSubmit={(e) => { e.preventDefault(); setQuery(filters); }}>
          <label>بحث بالاسم
            <span className={admin.search}><Search size={16} aria-hidden="true" /><input value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} placeholder="اسم الطالب" /></span>
          </label>
          <label>الحلقة
            <Select value={filters.halaqa} onChange={(e) => { const next = { ...filters, halaqa: e.target.value }; setFilters(next); setQuery(next); }}>
              <option value="">كل الحلقات</option>
              {halaqaOptions.map((h) => <option key={h._id || h.id} value={h._id || h.id}>{h.name}</option>)}
            </Select>
          </label>
          <label>الحالة
            <Select value={filters.status} onChange={(e) => { const next = { ...filters, status: e.target.value }; setFilters(next); setQuery(next); }}>
              {STATUS_FILTERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </label>
        </form>
        {data?.totals && (
          <div className={s.stats}>
            <Stat label="إجمالي المستحق" value={money(data.totals.due)} tone={data.totals.due > 0 ? 'danger' : undefined} />
            <Stat label="منه متأخر" value={money(data.totals.overdue)} tone={data.totals.overdue > 0 ? 'danger' : undefined} />
            <Stat label="أرصدة مقدمة" value={money(data.totals.credit)} />
            <Stat label="طلاب بلا اشتراك" value={String(data.totals.withoutSubscription)} />
          </div>
        )}
        <Status loading={loading && !data} error={error} onRetry={reload} />
        {data && !rows.length && <EmptyState>لا يوجد طلاب بهذه الفلاتر.</EmptyState>}
        {query.status === 'overdue' && rows.length > 0 && <OverdueTools rows={rows} />}
        <div className={s.list}>
          {rows.map((row) => {
            const [label, tone] = BALANCE_STATUS[row.status];
            return (
              <button key={row.student.id} type="button" className={s.row} onClick={() => setOpen(row.student.id)}>
                <div>
                  <strong>{row.student.name}</strong>
                  <small>{row.student.halaqa || 'بدون حلقة'} · {row.subscription ? `اشتراك ${money(row.subscription.amount)}` : 'بلا اشتراك'}</small>
                </div>
                <div className={s.amount}>
                  <Badge tone={tone}>{label}</Badge>
                  <small>{row.due > 0 ? money(row.due) : row.credit > 0 ? `+${money(row.credit)}` : ''}</small>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      {open && <StatementModal studentId={open} methods={settings.paymentMethods} onClose={() => setOpen(null)} onChanged={reload} />}
    </Card>
  );
}
