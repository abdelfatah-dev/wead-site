import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer } from 'lucide-react';
import Modal from '../../../components/dashboard/Modal.jsx';
import PrintReport from '../../../components/report/PrintReport.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { getReceipt } from '../../../services/financeApi.js';
import { downloadBlob, toPdf } from '../../../utils/export/studentReport.js';
import { formatDate } from '../../../utils/format.js';
import admin from '../AdminDirectoryPage.module.css';
import { Status } from './shared.jsx';
import { money, receiptModel } from './financeUtils.js';
import s from './finance.module.css';

// إيصال دفعة: عرض + طباعة + PDF (نفس نظام التصدير الموجود)
export default function ReceiptModal({ paymentId, onClose }) {
  const { toast } = useDialogs();
  const { data, error, loading } = useLoader(() => getReceipt(paymentId), [paymentId]);
  const [printing, setPrinting] = useState(null);
  const [busy, setBusy] = useState(false);
  const pdf = async () => {
    setBusy(true);
    try {
      const model = receiptModel(data);
      downloadBlob(await toPdf(model), `${model.fileName}.pdf`);
      toast('تم تنزيل الإيصال');
    } catch (err) { toast(err.message || 'تعذر تجهيز الإيصال', 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal title="إيصال الدفع" size="sm" onClose={onClose}>
      <Status loading={loading && !data} error={error} />
        {data && (
          <div className={s.receipt}>
            {data.status === 'voided' && <p className={admin.formError}>هذا الإيصال ملغى.</p>}
            <dl>
              <div><dt>رقم الإيصال</dt><dd>{data.receiptNo ?? 'دفعة قديمة بدون رقم'}</dd></div>
              <div><dt>الطالب</dt><dd>{data.student}</dd></div>
              <div><dt>التاريخ</dt><dd>{formatDate(data.day)}</dd></div>
              <div><dt>المبلغ</dt><dd>{money(data.amount)}</dd></div>
              <div><dt>طريقة الدفع</dt><dd>{data.method || '—'}</dd></div>
              <div><dt>المستحق بعد الدفعة</dt><dd>{money(data.balanceAfter.due)}</dd></div>
              {data.balanceAfter.credit > 0 && <div><dt>رصيد مقدم</dt><dd>{money(data.balanceAfter.credit)}</dd></div>}
            </dl>
            <div className={s.actions}>
              <button type="button" className={admin.secondaryButton} onClick={() => setPrinting(receiptModel(data))}><Printer size={16} aria-hidden="true" />طباعة</button>
              <button type="button" className={admin.primaryButton} onClick={pdf} disabled={busy}><Download size={16} aria-hidden="true" />{busy ? 'جاري التجهيز...' : 'تنزيل PDF'}</button>
            </div>
          </div>
        )}
      {printing && createPortal(<PrintReport model={printing} onDone={() => setPrinting(null)} />, document.body)}
    </Modal>
  );
}
