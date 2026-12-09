import { useState } from 'react';
import { CreditCard, Pencil, Plus, Trash2 } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import SubscriptionBadge from '../../../components/dashboard/SubscriptionBadge.jsx';
import {
  deletePayment, getStudentSubscription, recordPayment, saveStudentSubscription,
} from '../../../services/api.js';
import { formatCurrency, formatDate } from '../../../utils/format.js';
import { FormFields } from './shared.jsx';
import { toInputDate, useLoader } from './helpers.js';
import styles from '../AdminDirectoryPage.module.css';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';

const STATE_OPTIONS = [
  ['active', 'فعال (الحالة تُحسب من موعد التجديد)'],
  ['suspended', 'معلّق'],
  ['expired', 'منتهي'],
];
const METHOD_OPTIONS = [['نقدًا في المركز', 'نقدًا في المركز'], ['تحويل بنكي', 'تحويل بنكي'], ['محفظة إلكترونية', 'محفظة إلكترونية']];

function SubscriptionForm({ subscription, onSaved, onCancel, studentId }) {
  const today = toInputDate(new Date());
  const fields = [
    { name: 'amount', label: 'قيمة الاشتراك الشهري (ج.م)', type: 'number', required: true, min: 0, inputMode: 'numeric' },
    { name: 'plan', label: 'نوع الاشتراك' },
    { name: 'discountLabel', label: 'سبب الخصم', placeholder: 'مثال: خصم الأخوة' },
    { name: 'discountPercent', label: 'نسبة الخصم %', type: 'number', min: 0, max: 100, inputMode: 'numeric' },
    { name: 'startDate', label: 'تاريخ البداية', type: 'date', required: true },
    { name: 'renewalDate', label: 'موعد التجديد القادم', type: 'date', required: true, hint: 'أول يوم مستحق فيه الدفع.' },
    ...(subscription ? [{ name: 'state', label: 'حالة الاشتراك', type: 'select', required: true, options: STATE_OPTIONS }] : []),
    { name: 'notes', label: 'ملاحظات', type: 'textarea', full: true },
  ];
  const initialValues = subscription ? {
    amount: subscription.baseAmount,
    plan: subscription.plan,
    discountLabel: subscription.discount?.label ?? '',
    discountPercent: subscription.discount?.percent ?? '',
    startDate: toInputDate(subscription.startDate),
    renewalDate: toInputDate(subscription.renewalDate),
    state: subscription.state,
    notes: subscription.notes ?? '',
  } : { plan: 'اشتراك شهري', startDate: today, renewalDate: today };

  return (
    <FormFields
      fields={fields}
      initialValues={initialValues}
      submitLabel={subscription ? 'حفظ التعديلات' : 'إنشاء الاشتراك'}
      onCancel={onCancel}
      onSubmit={async (values) => {
        const saved = await saveStudentSubscription(studentId, {
          amount: Number(values.amount),
          plan: values.plan || undefined,
          discount: { label: values.discountLabel, percent: Number(values.discountPercent) || 0 },
          startDate: values.startDate,
          renewalDate: values.renewalDate,
          state: values.state || undefined,
          notes: values.notes,
        });
        onSaved(saved);
      }}
    />
  );
}

function PaymentForm({ subscription, studentId, onSaved, onCancel }) {
  const fields = [
    { name: 'amount', label: 'المبلغ المدفوع (ج.م)', type: 'number', required: true, min: 0, inputMode: 'numeric' },
    { name: 'monthsCovered', label: 'عدد الشهور', type: 'number', required: true, min: 0, max: 12, inputMode: 'numeric', hint: 'موعد التجديد يتقدم بهذا العدد من الشهور.' },
    { name: 'method', label: 'طريقة الدفع', type: 'select', required: true, options: METHOD_OPTIONS },
    { name: 'date', label: 'تاريخ الدفع', type: 'date', required: true },
    { name: 'notes', label: 'ملاحظات', type: 'textarea', full: true },
  ];
  return (
    <FormFields
      fields={fields}
      initialValues={{
        amount: subscription.dueAmount || subscription.amount,
        monthsCovered: 1,
        method: METHOD_OPTIONS[0][0],
        date: toInputDate(new Date()),
      }}
      submitLabel="تسجيل الدفعة"
      onCancel={onCancel}
      onSubmit={async (values) => {
        onSaved(await recordPayment(studentId, {
          ...values,
          amount: Number(values.amount),
          monthsCovered: Number(values.monthsCovered),
        }));
      }}
    />
  );
}

export default function SubscriptionPanel({ studentId, className }) {
  const { confirm } = useDialogs();
  const { data: subscription, loading, error, setData } = useLoader(() => getStudentSubscription(studentId), [studentId]);
  const [mode, setMode] = useState(null); // 'edit' | 'pay' | null
  const [actionError, setActionError] = useState('');

  const saved = (next) => {
    setData(next);
    setMode(null);
    setActionError('');
  };

  const removePayment = async (payment) => {
    if (!(await confirm({ title: 'حذف الدفعة؟', description: `حذف دفعة ${formatCurrency(payment.amount)} بتاريخ ${formatDate(payment.date)}؟ سيرجع موعد التجديد للخلف.`, confirmLabel: 'حذف الدفعة' }))) return;
    try {
      saved(await deletePayment(studentId, payment.id));
    } catch (err) {
      setActionError(err.message);
    }
  };

  if (loading) return <Card title="الاشتراك" className={className}><EmptyState>جاري التحميل...</EmptyState></Card>;
  if (error) return <Card title="الاشتراك" className={className}><EmptyState>{error}</EmptyState></Card>;

  if (!subscription || mode === 'edit') {
    return (
      <Card title={subscription ? 'تعديل الاشتراك' : 'الاشتراك'} className={className}>
        {!subscription && mode !== 'edit' ? (
          <>
            <EmptyState icon={CreditCard}>لا يوجد اشتراك مسجل لهذا الطالب.</EmptyState>
            <div className={styles.rowActions}>
              <button type="button" className={styles.primaryButton} onClick={() => setMode('edit')}><Plus size={16} />إنشاء اشتراك</button>
            </div>
          </>
        ) : (
          <SubscriptionForm studentId={studentId} subscription={subscription} onSaved={saved} onCancel={() => setMode(null)} />
        )}
      </Card>
    );
  }

  return (
    <Card title="الاشتراك" className={className} action={<SubscriptionBadge status={subscription.status} />}>
      {mode === 'pay' ? (
        <PaymentForm studentId={studentId} subscription={subscription} onSaved={saved} onCancel={() => setMode(null)} />
      ) : (
        <>
          <dl className={styles.details}>
            <div><dt>نوع الاشتراك</dt><dd>{subscription.plan}</dd></div>
            <div>
              <dt>القيمة الشهرية</dt>
              <dd>
                {formatCurrency(subscription.amount)}
                {subscription.discount && <small> ({subscription.discount.label} {subscription.discount.percent}%)</small>}
              </dd>
            </div>
            <div><dt>موعد التجديد</dt><dd>{formatDate(subscription.renewalDate)}</dd></div>
            <div>
              <dt>المبلغ المستحق</dt>
              <dd className={subscription.dueAmount ? styles.due : ''}>
                {subscription.dueAmount ? formatCurrency(subscription.dueAmount) : 'لا يوجد'}
              </dd>
            </div>
          </dl>
          <div className={styles.rowActions}>
            <button type="button" className={styles.primaryButton} onClick={() => setMode('pay')}><Plus size={16} />تسجيل دفعة</button>
            <button type="button" className={styles.secondaryButton} onClick={() => setMode('edit')}><Pencil size={16} />تعديل الاشتراك</button>
          </div>
        </>
      )}

      {actionError && <p className={styles.formError} role="alert">{actionError}</p>}

      <h3 className={styles.eyebrow} style={{ marginTop: 18 }}>سجل المدفوعات</h3>
      {subscription.history.length ? (
        <div className={styles.tableWrap}>
          <table>
            <thead><tr><th>التاريخ</th><th>المبلغ</th><th>الشهور</th><th>الطريقة</th><th><span className="srOnly">حذف</span></th></tr></thead>
            <tbody>
              {subscription.history.map((payment) => (
                <tr key={payment.id}>
                  <td>{formatDate(payment.date)}{payment.notes && <small>{payment.notes}</small>}</td>
                  <td>{formatCurrency(payment.amount)}</td>
                  <td>{payment.monthsCovered}</td>
                  <td>{payment.method}</td>
                  <td>
                    <button type="button" className={`${styles.linkButton} ${styles.dangerLink}`} onClick={() => removePayment(payment)}>
                      <Trash2 size={14} />حذف
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.count}>لا توجد مدفوعات مسجلة.</p>
      )}
    </Card>
  );
}
