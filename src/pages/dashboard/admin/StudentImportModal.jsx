import { useState } from 'react';
import { Copy, Download, FileSpreadsheet, Upload } from 'lucide-react';
import Modal from '../../../components/dashboard/Modal.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { importStudents } from '../../../services/api.js';
import { readSheet, rowsToStudents } from '../../../utils/import/readSheet.js';
import { buildXlsx } from '../../../utils/export/xlsxWriter.js';
import { downloadBlob } from '../../../utils/export/studentReport.js';
import styles from '../AdminDirectoryPage.module.css';

const STATUS = { ready: ['success', 'جاهز'], duplicate: ['warning', 'مكرر'], error: ['danger', 'ناقص'], created: ['success', 'اتضاف'] };
const TEMPLATE = ['اسم الطالب', 'الحلقة', 'النوع', 'السن', 'رقم ولي الأمر', 'اسم ولي الأمر'];

// استيراد طلاب من Excel/CSV: قراية الملف هنا، معاينة من السيرفر (من غير أي تعديل)، وبعدها إضافة الجاهز بس
export default function StudentImportModal({ onClose, onDone }) {
  const [rows, setRows] = useState(null);
  const [result, setResult] = useState(null);
  const [credentials, setCredentials] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (file) => {
    if (!file) return;
    setError(''); setResult(null); setCredentials([]); setBusy(true);
    try {
      const students = rowsToStudents(await readSheet(file));
      if (!students.length) throw new Error('الملف مفيهوش طلاب');
      setRows(students);
      setResult(await importStudents({ rows: students, preview: true }));
    } catch (e) { setError(e.message); setRows(null); } finally { setBusy(false); }
  };
  const run = async () => {
    setBusy(true); setError('');
    try {
      const done = await importStudents({ rows, preview: false });
      setResult(done); setCredentials(done.parentCredentials || []);
      onDone?.(done.summary.created);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const template = async () => downloadBlob(await buildXlsx([{ name: 'الطلاب', columns: TEMPLATE.map((header) => ({ header, width: header === 'اسم الطالب' ? 32 : 18 })), rows: [] }]), 'نموذج-استيراد-الطلاب.xlsx');
  const copyCreds = () => navigator.clipboard.writeText(credentials.map((c) => `مركز واعد\nالاسم: ${c.name}\nرقم الدخول: ${c.phone}\nكلمة السر المؤقتة: ${c.temporaryPassword}`).join('\n\n'));
  const s = result?.summary;
  const imported = s?.created !== undefined;

  return (
    <Modal title="استيراد طلاب من Excel" onClose={onClose} size="lg">
      <div className={styles.importBox}>
        {!imported && (
          <>
            <p className={styles.importHint}>الأعمدة: اسم الطالب، الحلقة، النوع (ذكر/أنثى)، السن، رقم ولي الأمر، واسم ولي الأمر لو رقمه جديد. هتشوف معاينة لكل صف قبل ما يتضاف أي حاجة.</p>
            <div className={styles.importActions}>
              <label className={styles.primaryButton}>
                <Upload size={16} aria-hidden="true" />{busy ? 'جاري القراية...' : 'اختار الملف'}
                <input type="file" accept=".xlsx,.csv" hidden disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
              </label>
              <button type="button" className={styles.secondaryButton} onClick={template}><Download size={16} aria-hidden="true" />نموذج فاضي</button>
            </div>
          </>
        )}
        {error && <p className={styles.formError} role="alert">{error}</p>}
        {s && (
          <p className={styles.bulkResult} role="status">
            <FileSpreadsheet size={16} aria-hidden="true" />
            {imported ? `اتضاف ${s.created} طالب من ${s.total}` : `${s.total} صف: ${s.ready} جاهز، ${s.duplicates} مكرر، ${s.errors} ناقص`}
          </p>
        )}
        {credentials.length > 0 && (
          <div className={styles.credentials} role="status">
            <strong>اتعمل {credentials.length} حساب ولي أمر جديد. انسخ بيانات الدخول دلوقتي، مش هتظهر تاني.</strong>
            <button type="button" className={styles.secondaryButton} onClick={copyCreds}><Copy size={16} aria-hidden="true" />نسخ بيانات الدخول</button>
          </div>
        )}
        {result?.data?.length > 0 && (
          <div className={styles.importTable}>
            <table>
              <thead><tr><th>#</th><th>الطالب</th><th>الحلقة</th><th>ولي الأمر</th><th>الحالة</th></tr></thead>
              <tbody>
                {result.data.map((r) => (
                  <tr key={r.row}>
                    <td>{r.row}</td>
                    <td>{r.fullName}</td>
                    <td>{r.halaqa || '—'}</td>
                    <td>{r.parent === 'existing' ? `موجود: ${r.parentName}` : r.parent === 'new' ? `جديد: ${r.parentName}` : '—'}</td>
                    <td><Badge tone={STATUS[r.status]?.[0]}>{STATUS[r.status]?.[1]}</Badge>{r.errors?.length > 0 && <small>{r.errors.join('، ')}</small>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className={styles.importActions}>
          {!imported && s?.ready > 0 && <button type="button" className={styles.primaryButton} onClick={run} disabled={busy}>{busy ? 'جاري الإضافة...' : `ضيف ${s.ready} طالب جاهز`}</button>}
          <button type="button" className={styles.secondaryButton} onClick={onClose}>{imported ? 'تم' : 'إلغاء'}</button>
        </div>
      </div>
    </Modal>
  );
}
