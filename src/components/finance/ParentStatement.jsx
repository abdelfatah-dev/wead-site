import { useState } from 'react';
import { Receipt } from 'lucide-react';
import Card from '../dashboard/Card.jsx';
import EmptyState from '../dashboard/EmptyState.jsx';
import { useLoader } from '../../hooks/useLoader.js';
import { getStatement } from '../../services/financeApi.js';
import { formatDate } from '../../utils/format.js';
import ReceiptModal from '../../pages/dashboard/finance/ReceiptModal.jsx';
import { Badge, Stat, Status } from '../../pages/dashboard/finance/shared.jsx';
import { CHARGE_STATUS, money } from '../../pages/dashboard/finance/financeUtils.js';
import admin from '../../pages/dashboard/AdminDirectoryPage.module.css';
import s from '../../pages/dashboard/finance/finance.module.css';

// كشف حساب الابن لولي الأمر: المستحقات والدفعات والإيصالات فقط (بدون ملاحظات الإدارة)
export default function ParentStatement({ studentId }) {
  const { data, error, loading, reload } = useLoader(() => getStatement(studentId), [studentId]);
  const [receipt, setReceipt] = useState(null);
  return (
    <Card title="المدفوعات والمستحقات">
      <Status loading={loading && !data} error={error} onRetry={reload} />
      {data && (
        <div className={s.section}>
          <div className={s.stats}>
            <Stat label="المستحق" value={money(data.due)} tone={data.due > 0 ? 'danger' : undefined} />
            {data.credit > 0 && <Stat label="رصيد مقدم" value={money(data.credit)} tone="success" />}
            <Stat label="إجمالي المدفوع" value={money(data.totalPaid)} />
          </div>
          {data.subscription && <p className={s.hint}>الاشتراك: {money(data.subscription.amount)} ({data.subscription.cycleLabel}){data.subscription.discount ? ` · ${data.subscription.discount.label} ${data.subscription.discount.percent}%` : ''}{data.subscription.exemption ? ` · إعفاء ${data.subscription.exemption.percent}%` : ''}</p>}
          <h3 className={admin.eyebrow}>المستحقات</h3>
          {data.charges.length ? (
            <div className={s.cards}>
              {data.charges.map((c) => {
                const [label, tone] = CHARGE_STATUS[c.status] || ['—', 'info'];
                return (
                  <div key={c.id} className={s.card}>
                    <div className={s.cardTop}><strong>{c.description}</strong><Badge tone={tone}>{label}</Badge></div>
                    <span className={s.cardMeta}>يستحق {formatDate(c.dueDay)} · {money(c.net)}{c.discounts.length ? ` (بعد ${c.discounts.map((d) => d.label).join('، ')})` : ''}{c.remaining > 0 && c.paid > 0 ? ` · المتبقي ${money(c.remaining)}` : ''}</span>
                  </div>
                );
              })}
            </div>
          ) : <EmptyState>لا توجد مستحقات مسجلة.</EmptyState>}
          <h3 className={admin.eyebrow}>الدفعات</h3>
          {data.payments.length ? (
            <div className={s.cards}>
              {data.payments.map((p) => (
                <div key={p.id} className={s.card}>
                  <div className={s.cardTop}><strong>{money(p.amount)}</strong><span className={s.cardMeta}>{formatDate(p.day)}</span></div>
                  <span className={s.cardMeta}>{p.method}{p.receiptNo ? ` · إيصال ${p.receiptNo}` : ''}</span>
                  <div className={s.actions}><button type="button" className={admin.linkButton} onClick={() => setReceipt(p.id)}><Receipt size={14} aria-hidden="true" />عرض الإيصال</button></div>
                </div>
              ))}
            </div>
          ) : <EmptyState>لا توجد دفعات مسجلة.</EmptyState>}
        </div>
      )}
      {receipt && <ReceiptModal paymentId={receipt} onClose={() => setReceipt(null)} />}
    </Card>
  );
}
