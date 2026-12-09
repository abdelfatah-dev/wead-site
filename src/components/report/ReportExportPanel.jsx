import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileSpreadsheet, Printer, Send, Share2 } from 'lucide-react';
import Card from '../dashboard/Card.jsx';
import Modal from '../dashboard/Modal.jsx';
import Select from '../ui/Select.jsx';
import { useDialogs } from '../dashboard/DialogProvider.jsx';
import { getStudentReportExport } from '../../services/api.js';
import { downloadBlob, reportModel, shareText, toPdf, toXlsx, whatsappNumber } from '../../utils/export/studentReport.js';
import PrintReport from './PrintReport.jsx';
import s from './report.module.css';

const PERIODS = [['month', 'الشهر الحالي'], ['week', 'آخر 7 أيام'], ['3months', 'آخر 3 أشهر']];

// تصدير وطباعة ومشاركة تقرير الطالب. البيانات من الخادم بصلاحيات المستخدم، وآمنة للمشاركة مع ولي الأمر.
// المشاركة يدوية بالكامل: نفتح التطبيق بالرسالة جاهزة، والمستخدم يراجع ويرسل بنفسه.
export default function ReportExportPanel({ studentId, allowShare = true }) {
  const { toast } = useDialogs();
  const [period, setPeriod] = useState('month');
  const [busy, setBusy] = useState('');
  const [printModel, setPrintModel] = useState(null);
  const [manualShare, setManualShare] = useState(false);
  const cache = useRef({});

  const load = async () => {
    if (!cache.current[period]) cache.current[period] = await getStudentReportExport(studentId, { period });
    return cache.current[period];
  };
  const exec = async (name, fn) => {
    if (busy) return;
    setBusy(name);
    try { await fn(); } catch (err) { toast(err.message || 'تعذر تجهيز التقرير', 'error'); } finally { setBusy(''); }
  };

  const pdf = () => exec('pdf', async () => {
    const data = await load();
    const model = reportModel(data);
    downloadBlob(await toPdf(model), `${model.fileName}.pdf`);
    toast('تم تنزيل التقرير PDF');
  });
  const excel = () => exec('excel', async () => {
    const data = await load();
    const model = reportModel(data);
    downloadBlob(toXlsx(model, data), `${model.fileName}.xlsx`);
    toast('تم تنزيل ملف Excel');
  });
  const print = () => exec('print', async () => setPrintModel(reportModel(await load())));
  const shareFile = () => exec('share', async () => {
    const data = await load();
    const model = reportModel(data);
    const blob = await toPdf(model);
    const file = new File([blob], `${model.fileName}.pdf`, { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: model.title, text: shareText(data) });
        toast('تم فتح نافذة المشاركة');
      } catch (err) {
        if (err?.name !== 'AbortError') throw err;
      }
      return;
    }
    // المتصفح لا يدعم مشاركة الملفات: تنزيل + شرح الإرفاق اليدوي
    downloadBlob(blob, file.name);
    setManualShare(true);
  });
  const openApp = (app) => exec(app, async () => {
    const data = await load();
    const text = shareText(data);
    const url = app === 'whatsapp'
      ? `https://wa.me/${whatsappNumber(data.parentPhone)}?text=${encodeURIComponent(text)}`
      : `https://t.me/share/url?url=${encodeURIComponent('https://waed.site')}&text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    toast(app === 'whatsapp' ? 'تم فتح واتساب — راجع الرسالة واضغط إرسال بنفسك' : 'تم فتح تيليجرام — اختر المحادثة واضغط إرسال بنفسك');
  });

  return (
    <Card title="التقرير ومشاركته">
      <div className={s.panel}>
        <label className={s.period}>
          <span>الفترة</span>
          <Select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="فترة التقرير">
            {PERIODS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
        </label>
        <div className={s.actions}>
          <button type="button" className={s.btn} onClick={pdf} disabled={Boolean(busy)}>{busy === 'pdf' ? <span className={s.spinner} /> : <Download size={16} aria-hidden="true" />}تنزيل PDF</button>
          <button type="button" className={s.btn} onClick={excel} disabled={Boolean(busy)}>{busy === 'excel' ? <span className={s.spinner} /> : <FileSpreadsheet size={16} aria-hidden="true" />}Excel</button>
          <button type="button" className={s.btn} onClick={print} disabled={Boolean(busy)}>{busy === 'print' ? <span className={s.spinner} /> : <Printer size={16} aria-hidden="true" />}طباعة</button>
          {allowShare && (
            <>
              <button type="button" className={s.btn} onClick={shareFile} disabled={Boolean(busy)}>{busy === 'share' ? <span className={s.spinner} /> : <Share2 size={16} aria-hidden="true" />}مشاركة ملف التقرير</button>
              <button type="button" className={`${s.btn} ${s.whatsapp}`} onClick={() => openApp('whatsapp')} disabled={Boolean(busy)}><Send size={16} aria-hidden="true" />واتساب</button>
              <button type="button" className={`${s.btn} ${s.telegram}`} onClick={() => openApp('telegram')} disabled={Boolean(busy)}><Send size={16} aria-hidden="true" />تيليجرام</button>
            </>
          )}
        </div>
        <p className={s.hint}>التقرير لا يتضمن الملاحظات الداخلية للمعلمين أو بيانات الإدارة. الإرسال عبر واتساب وتيليجرام يتم منك يدويًا بعد مراجعة الرسالة.</p>
      </div>
      {manualShare && (
        <Modal title="إرسال التقرير يدويًا" size="sm" onClose={() => setManualShare(false)}>
          <div className={s.steps}>
            <p>تم تنزيل ملف التقرير على جهازك. جهازك لا يدعم المشاركة المباشرة للملفات، لذلك أرفقه بنفسك:</p>
            <ol>
              <li>افتح واتساب أو تيليجرام وادخل على المحادثة.</li>
              <li>اضغط زر الإرفاق 📎 ثم اختر «مستند» أو «ملف».</li>
              <li>اختر ملف التقرير من مجلد التنزيلات، ثم اضغط إرسال.</li>
            </ol>
            <button type="button" className={s.btn} onClick={() => setManualShare(false)}>تم</button>
          </div>
        </Modal>
      )}
      {printModel && createPortal(<PrintReport model={printModel} onDone={() => setPrintModel(null)} />, document.body)}
    </Card>
  );
}
