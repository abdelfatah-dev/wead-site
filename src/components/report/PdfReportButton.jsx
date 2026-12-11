import { useState } from 'react';
import { FileDown } from 'lucide-react';
import { useDialogs } from '../dashboard/DialogProvider.jsx';
import { downloadBlob, toPdf } from '../../utils/export/studentReport.js';

// زر موحد لتقارير الحلقة والجلسة المبنية على البيانات الظاهرة والمصرح بها أصلًا.
export default function PdfReportButton({ model, className = '', label = 'تنزيل PDF' }) {
  const { toast } = useDialogs();
  const [busy, setBusy] = useState(false);
  const download = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const value = await (typeof model === 'function' ? model() : model);
      downloadBlob(await toPdf(value), `${value.fileName || 'تقرير-واعد'}.pdf`);
      toast('تم تنزيل التقرير PDF');
    } catch (error) {
      toast(error.message || 'تعذر تجهيز التقرير', 'error');
    } finally { setBusy(false); }
  };
  return <button type="button" className={className} onClick={download} disabled={busy}><FileDown size={16} aria-hidden="true" />{busy ? 'جاري التجهيز…' : label}</button>;
}
