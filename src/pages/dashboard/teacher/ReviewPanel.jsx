import { useState } from 'react';
import { CheckCheck, MessageSquareText, Send, ShieldAlert } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { Btn, TextArea } from '../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { addReviewNote, resolveCorrection } from '../../../services/platformApi.js';
import { CORRECTION } from './reviewLabels.js';
import r from './review.module.css';

const KIND = {
  administrative: 'ملاحظة إدارية',
  supervisory: 'ملاحظة إشرافية',
  correction_request: 'طلب تصحيح',
  correction_response: 'رد المعلم',
};
const when = (d) => new Date(d).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// مراجعة تقرير الجلسة: ملاحظات المشرف/الإدارة وطلب التصحيح ورد المعلم — للطاقم فقط ولا تصل للأسرة.
// التقرير نفسه يبقى ظاهرًا كما هو قبل المراجعة وبعدها.
export default function ReviewPanel({ sessionId, review, role, canEdit, onChange }) {
  const { toast } = useDialogs();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const reviewer = role === 'admin' || role === 'supervisor';
  const status = review?.correctionStatus || 'none';
  const notes = review?.notes || [];
  const [label, tone] = CORRECTION[status] || CORRECTION.none;
  const canRespond = canEdit && status === 'requested' && !reviewer;

  const run = async (kind) => {
    const value = text.trim();
    if (kind !== 'resolve' && !value) { toast('اكتب الملاحظة أولًا', 'error'); return; }
    setBusy(kind);
    try {
      const data = kind === 'resolve'
        ? await resolveCorrection(sessionId, value)
        : await addReviewNote(sessionId, { text: value, requestCorrection: kind === 'request' });
      onChange({ correctionStatus: data.correctionStatus, notes: data.reviewNotes });
      setText('');
      toast(kind === 'resolve' ? 'أُرسل الرد وأُبلغ المراجع' : kind === 'request' ? 'أُرسل طلب التصحيح للمعلم' : 'حُفظت الملاحظة وأُبلغ المعلم');
    } catch (e) { toast(e.message || 'تعذر الحفظ', 'error'); }
    setBusy('');
  };

  if (!reviewer && !notes.length) return null;
  return (
    <Card title="المراجعة والتصحيح" action={<Badge tone={tone}>{label}</Badge>}>
      <p className={r.hint}><ShieldAlert size={15} aria-hidden="true" />للطاقم فقط — لا تظهر لأولياء الأمور أو الطلاب.</p>
      {notes.length > 0 ? (
        <ol className={r.timeline}>
          {notes.map((n, i) => (
            <li key={`${n.at}-${i}`} data-kind={n.kind}>
              <div className={r.noteHead}><strong>{KIND[n.kind] || 'ملاحظة'}</strong><span>{n.byName} · {when(n.at)}</span></div>
              <p>{n.text}</p>
            </li>
          ))}
        </ol>
      ) : <p className={r.empty}>لا توجد ملاحظات مراجعة بعد.</p>}
      {(reviewer || canRespond) && (
        <div className={r.compose}>
          <TextArea value={text} maxLength={1000} rows={3} onChange={(e) => setText(e.target.value)}
            aria-label={canRespond ? 'رد المعلم على طلب التصحيح' : 'ملاحظة المراجعة'}
            placeholder={canRespond ? 'وضّح ما صححته (اختياري)' : 'اكتب ملاحظتك على التقرير'} />
          <div className={r.actions}>
            {reviewer && <Btn variant="outline" icon={MessageSquareText} disabled={Boolean(busy)} onClick={() => run('note')}>{busy === 'note' ? 'جاري الحفظ…' : 'إضافة ملاحظة'}</Btn>}
            {reviewer && <Btn icon={Send} disabled={Boolean(busy)} onClick={() => run('request')}>{busy === 'request' ? 'جاري الإرسال…' : 'طلب تصحيح'}</Btn>}
            {canRespond && <Btn icon={CheckCheck} disabled={Boolean(busy)} onClick={() => run('resolve')}>{busy === 'resolve' ? 'جاري الإرسال…' : 'تم التصحيح'}</Btn>}
          </div>
        </div>
      )}
    </Card>
  );
}

// شارة درجة التقرير التعليمي لسجل الطالب مع تفصيل الحساب في التلميح
export function ScoreChip({ score }) {
  if (!score) return null;
  const detail = [
    ...score.breakdown.filter((b) => b.value !== null && b.weight > 0).map((b) => `${b.label}: ${b.value} × ${b.weight}٪`),
    ...(score.deductions || []).map((d) => `خصم ${d.label}: −${d.points}`),
  ].join('\n');
  return <span className={r.score} title={detail}>{score.score.toLocaleString('ar-EG')}<small> من ١٠٠</small></span>;
}

// سجل تعديلات سجل الطالب بعد إنهاء الجلسة (للطاقم)
export function RevisionNote({ record }) {
  const list = record?.revisions || [];
  if (!list.length) return null;
  const last = list[list.length - 1];
  return <small className={r.revision}>عُدّل بعد إنهاء الجلسة {list.length.toLocaleString('ar-EG')} مرة — آخرها {last.byName} {when(last.at)}</small>;
}
