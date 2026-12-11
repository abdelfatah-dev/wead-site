import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import PdfReportButton from '../../../components/report/PdfReportButton.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { getPayoutReceipt, listMyPayouts } from '../../../services/financeApi.js';
import { payoutReceiptModel } from '../../../utils/export/payoutReceipt.js';
import { formatDate } from '../../../utils/format.js';
import { money, monthLabel } from './financeUtils.js';
import { Badge, Status } from './shared.jsx';
import s from './finance.module.css';

const STATE = { draft: ['مسودة', 'info'], approved: ['معتمد', 'warning'], partial: ['مصروف جزئيًا', 'warning'], paid: ['مصروف', 'success'] };

export default function MySalaryPage() {
  const rows = useLoader(() => listMyPayouts(), []);
  return <div className={s.page}><Card title="مستحقاتي وسجل الصرف"><div className={s.section}>
    <Status loading={rows.loading} error={rows.error} onRetry={rows.reload} />
    {rows.data && !rows.data.length && <EmptyState>لا توجد مستحقات مسجلة حتى الآن.</EmptyState>}
    <div className={s.cards}>{(rows.data || []).map((row) => <div className={s.card} key={row.id}>
      <div className={s.cardTop}><strong>{monthLabel(row.periodKey)} · {money(row.net)}</strong><Badge tone={STATE[row.state]?.[1]}>{STATE[row.state]?.[0]}</Badge></div>
      <span className={s.cardMeta}>المدفوع {money(row.paid)} · المتبقي {money(row.remaining)} · {row.basisLabel}</span>
      {(row.payments || []).map((payment) => <div className={s.paymentRow} key={payment.id}>
        <span>{formatDate(payment.day)} · {money(payment.amount)} · {payment.method}{payment.treasury ? ` · ${payment.treasury}` : ''}</span>
        <PdfReportButton className={s.smallButton} label="سند PDF" model={async () => payoutReceiptModel(await getPayoutReceipt(payment.id))} />
      </div>)}
    </div>)}</div>
  </div></Card></div>;
}
