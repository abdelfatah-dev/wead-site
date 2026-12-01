import { CreditCard } from 'lucide-react';
import Card from '../Card.jsx';
import EmptyState from '../EmptyState.jsx';
import SubscriptionBadge from '../SubscriptionBadge.jsx';
import { formatCurrency, formatDate } from '../../../utils/format.js';
import s from './children.module.css';

export default function SubscriptionSummaryCard({ payments, className }) {
  if (!payments) {
    return (
      <Card title="الاشتراك" className={className}>
        <EmptyState icon={CreditCard}>لا توجد بيانات اشتراك.</EmptyState>
      </Card>
    );
  }

  return (
    <Card title="الاشتراك" className={className}>
      <dl className={s.dl}>
        <div className={s.dlRow}>
          <dt>الحالة</dt>
          <dd><SubscriptionBadge status={payments.status} /></dd>
        </div>
        <div className={s.dlRow}>
          <dt>قيمة الاشتراك</dt>
          <dd>{payments.amount != null ? formatCurrency(payments.amount) : 'غير متاح'}</dd>
        </div>
        <div className={s.dlRow}>
          <dt>موعد التجديد</dt>
          <dd>{payments.renewalDate ? formatDate(payments.renewalDate) : 'غير متاح'}</dd>
        </div>
      </dl>
      <p className={s.hint}>تفاصيل المدفوعات الكاملة ستتوفر في صفحة الاشتراكات والمدفوعات.</p>
    </Card>
  );
}