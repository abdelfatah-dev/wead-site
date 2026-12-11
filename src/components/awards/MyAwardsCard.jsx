import { useState } from 'react';
import { Award, Download, Eye } from 'lucide-react';
import Card from '../dashboard/Card.jsx';
import EmptyState from '../dashboard/EmptyState.jsx';
import Modal from '../dashboard/Modal.jsx';
import { useDialogs } from '../dashboard/DialogProvider.jsx';
import { useLoader } from '../../hooks/useLoader.js';
import { getMyAwards } from '../../services/awardsApi.js';
import AwardDesigner from './AwardDesigner.jsx';
import { certificateBlob, certificateFileName, periodText } from './certificateTemplates.js';
import { downloadBlob } from './awardShare.js';
import s from './awards.module.css';

// تكريمات منشورة لولي الأمر (لابن محدد) أو للطالب نفسه — داخل المنصة فقط
export default function MyAwardsCard({ studentId, className = '' }) {
  const { toast } = useDialogs();
  const { data, error, loading } = useLoader(() => getMyAwards(studentId ? { student: studentId } : {}), [studentId]);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(null);

  // بدون تكريمات: لا نعرض بطاقة فارغة في الصفحة الرئيسية
  if (loading || error || !data?.length) {
    if (studentId && !loading && !error) {
      return <Card title="التكريمات" className={className}><EmptyState icon={Award}>لا توجد تكريمات منشورة بعد.</EmptyState></Card>;
    }
    return null;
  }

  const download = async (award) => {
    if (busy) return;
    setBusy(award.id);
    try {
      downloadBlob(await certificateBlob(award), certificateFileName(award));
      toast('تم تنزيل شهادة التكريم');
    } catch (err) {
      toast(err.message || 'تعذر تجهيز الصورة', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card title="التكريمات 🏅" className={className}>
      <ul className={s.mine}>
        {data.map((award) => (
          <li key={award.id} className={s.mineItem}>
            <span className={s.medal} aria-hidden="true"><Award size={20} /></span>
            <div className={s.mineText}>
              <strong>{award.title}</strong>
              <small>{award.student.fullName}{award.halaqa ? ` · ${award.halaqa}` : ''}</small>
              <small>{periodText(award)}</small>
            </div>
            <div className={s.mineActions}>
              <button type="button" className={s.iconBtn} onClick={() => setOpen(award)} aria-label={`عرض ${award.title}`}><Eye size={17} /></button>
              <button type="button" className={s.iconBtn} onClick={() => download(award)} disabled={busy === award.id} aria-label={`تنزيل ${award.title}`}><Download size={17} /></button>
            </div>
          </li>
        ))}
      </ul>
      {open && (
        <Modal title={open.title} onClose={() => setOpen(null)}>
          <AwardDesigner award={open} />
        </Modal>
      )}
    </Card>
  );
}
