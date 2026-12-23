import { useEffect, useState } from 'react';
import { Info, RefreshCw } from 'lucide-react';
import Select from '../../../components/ui/Select.jsx';
import { Btn, Sheet } from '../../../components/ui/Controls.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { getSession, saveAttendance, saveStudentRecord } from '../../../services/api.js';
import { getLiveAttendance, markAttendanceReviewed } from '../../../services/liveApi.js';
import StudentEditor from '../teacher/StudentEditor.jsx';
import { ATT, ar, minutes, timeOnly } from './liveUtils.js';
import l from './live.module.css';

// مراجعة الحضور: حضور الاتصال المقترح بجانب الحضور الرسمي — لا يُكتب شيء إلا بقرار المعلم
export function AttendanceSheet({ meetingId, onClose }) {
  const { toast } = useDialogs();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [pick, setPick] = useState({});
  const [busy, setBusy] = useState(false);
  const load = () => getLiveAttendance(meetingId).then((d) => {
    setData(d);
    // الاختيار المبدئي: الاقتراح فقط حيث لا يوجد قرار رسمي سابق (لا استبدال تلقائي لقرار يدوي)
    setPick(Object.fromEntries(d.students.filter((s) => !s.official && s.suggested).map((s) => [s.student, s.suggested])));
  }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [meetingId]); // eslint-disable-line react-hooks/exhaustive-deps
  const linked = Boolean(data?.meeting.session);
  const apply = async () => {
    const records = Object.entries(pick).filter(([, v]) => v).map(([student, attendance]) => ({ student, attendance, source: 'live_review' }));
    if (!records.length) { toast('لم تختر أي تغيير', 'error'); return; }
    setBusy(true);
    try {
      await saveAttendance(data.meeting.session, records);
      await markAttendanceReviewed(meetingId);
      toast(`اعتُمد حضور ${ar(records.length)} طالب في سجل الجلسة`);
      onClose();
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  return (
    <Sheet wide title="حضور الجلسة المباشرة" subtitle="مدة الاتصال الفعلية من خادم البث، والقرار الرسمي لك" onClose={onClose} footer={(
      <>
        <Btn variant="outline" onClick={onClose}>إغلاق</Btn>
        {linked && <Btn onClick={apply} disabled={busy || !data}>{busy ? 'جاري الاعتماد…' : 'اعتماد في سجل الجلسة'}</Btn>}
      </>
    )}>
      {error && <p className={l.warn} role="alert">{error}</p>}
      {!data ? <p className={l.muted}>جاري التحميل…</p> : (
        <>
          <p className={l.note}><Info size={16} aria-hidden="true" />الاقتراح: حاضر عند الاتصال نصف مدة الجلسة على الأقل، ومتأخر عند الدخول بعد ١٠ دقائق. الاتصال الجزئي يُترك لقرارك. {!linked && 'هذا الاجتماع غير مرتبط بجلسة تعليمية، فالعرض للاطلاع فقط.'}</p>
          <Btn variant="outline" icon={RefreshCw} onClick={load}>تحديث</Btn>
          <table className={l.attTable}>
            <thead><tr><th>الطالب</th><th>مدة الاتصال</th><th>أول دخول</th><th>المقترح</th><th>الرسمي الحالي</th>{linked && <th>القرار</th>}</tr></thead>
            <tbody>
              {data.students.map((s) => (
                <tr key={s.student}>
                  <td>{s.fullName}{s.via.length > 0 && !s.via.includes('student') && <small> (عبر ولي الأمر)</small>}</td>
                  <td>{s.seconds ? minutes(s.seconds) : '—'}</td>
                  <td>{s.firstJoinAt ? timeOnly(s.firstJoinAt) : '—'}</td>
                  <td>{s.suggested ? <Badge tone={s.suggested === 'absent' ? 'warning' : 'success'}>{ATT[s.suggested]}</Badge> : <Badge tone="neutral">اتصال جزئي</Badge>}</td>
                  <td>{s.official ? `${ATT[s.official]}${s.officialSource === 'live_review' ? ' (من المراجعة)' : ''}` : '—'}</td>
                  {linked && (
                    <td>
                      <Select value={pick[s.student] || ''} onChange={(e) => setPick({ ...pick, [s.student]: e.target.value })} aria-label={`قرار حضور ${s.fullName}`}>
                        <option value="">بدون تغيير</option>
                        {Object.entries(ATT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </Select>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {data.participants.some((p) => !['student', 'parent'].includes(p.role)) && (
            <p className={l.muted}>الطاقم: {data.participants.filter((p) => !['student', 'parent'].includes(p.role)).map((p) => `${p.name} (${minutes(p.seconds)})`).join('، ')}</p>
          )}
        </>
      )}
    </Sheet>
  );
}

// تسجيل التسميع داخل الغرفة عبر نفس محرر الجلسة (نفس الحفظ والدرجات والواجبات)
export function RecordSheet({ sessionId, studentIds, onClose }) {
  const { toast } = useDialogs();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [studentId, setStudentId] = useState(studentIds?.[0] ? String(studentIds[0]) : '');
  const [saving, setSaving] = useState(false);
  useEffect(() => { getSession(sessionId).then(setData).catch((e) => setError(e.message)); }, [sessionId]);
  const row = data?.students.find((r) => String(r.student._id) === studentId);
  const save = async (body) => {
    setSaving(true);
    try {
      await saveStudentRecord(sessionId, studentId, body);
      toast(`حُفظ تسميع ${row.student.fullName}`);
      onClose();
    } catch (e) { toast(e.message, 'error'); setSaving(false); }
  };
  return (
    <Sheet wide title="تسجيل التسميع" subtitle="يُحفظ في سجل الجلسة التعليمية مثل أي تسميع" onClose={onClose}>
      {error && <p className={l.warn} role="alert">{error}</p>}
      {!data ? <p className={l.muted}>جاري التحميل…</p> : !data.canEdit ? <p className={l.warn}>{data.readOnlyReason}</p> : (
        <>
          <Select value={studentId} onChange={(e) => setStudentId(e.target.value)} aria-label="الطالب">
            <option value="">اختر الطالب</option>
            {data.students.filter((r) => r.student.inHalaqa || r.record).map((r) => <option key={r.student._id} value={r.student._id}>{r.student.fullName}</option>)}
          </Select>
          {row && (
            <StudentEditor key={studentId} row={row} attendance={row.record?.attendance || 'present'} sessionId={sessionId} sessionDay={data.session.day}
              defaultDueDay={data.defaultDueDay} saving={saving} onCancel={onClose} onSave={save} onSaveNext={save} />
          )}
        </>
      )}
    </Sheet>
  );
}
