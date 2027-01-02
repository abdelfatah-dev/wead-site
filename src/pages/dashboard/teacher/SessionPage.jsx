import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Check, CheckCheck, ChevronDown, ClipboardList, Clock, Hourglass, Lock, Radio, RefreshCw, Send, Users } from 'lucide-react';
import { publishRoomReport } from '../../../services/platformApi.js';
import { startForSession } from '../../../services/liveApi.js';
import { useLiveEnabled } from '../../../services/liveStatus.js';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import ChoiceGroup from '../../../components/edu/ChoiceGroup.jsx';
import PortionInput from '../../../components/edu/PortionInput.jsx';
import {
  assignBulkHomework, getSession, recordArrival, saveAttendance, saveStudentRecord, updateSession,
} from '../../../services/api.js';
import { useLoader } from '../../../hooks/useLoader.js';
import { cleanPortion, portionError } from '../../../utils/quran.js';
import {
  ATTENDANCE_OPTIONS, ATTENDANCE_TONES, TEACHER_ATTENDANCE_OPTIONS, teacherAttendance, ATTENDED, GRADE_LABELS, HOMEWORK_TYPES, addDays, centerTime, formatDay, isOnline, portionSummary, todayDay,
} from '../../../utils/education.js';
import StudentEditor from './StudentEditor.jsx';
import edu from '../../../components/edu/edu.module.css';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import PdfReportButton from '../../../components/report/PdfReportButton.jsx';
import { sessionPdfModel } from '../../../utils/export/educationReports.js';
import { getUserRole } from '../../../services/api.js';
import ReviewPanel, { RevisionNote, ScoreChip } from './ReviewPanel.jsx';
import KnightPanel from './KnightPanel.jsx';
import FirstAttendeesSend from './FirstAttendeesSend.jsx';

const ATT_LABEL = Object.fromEntries(ATTENDANCE_OPTIONS);

function recordSummary(record) {
  if (!record) return 'لم يُسجّل بعد';
  const parts = [];
  if (record.memorization?.surah) parts.push(`حفظ: ${portionSummary(record.memorization)}`);
  if (record.review?.surah) parts.push(`مراجعة: ${portionSummary(record.review)}`);
  if (!parts.length && ATTENDED.includes(record.attendance)) parts.push('لم يُسجّل تسميع');
  if (record.overallGrade) parts.push(`التقييم: ${GRADE_LABELS[record.overallGrade]}`);
  return parts.join(' · ') || ATT_LABEL[record.attendance];
}

// جلسة الحلقة: الحضور الجماعي ثم التسميع والتقييم لكل طالب ثم إنهاء الجلسة
export default function SessionPage() {
  const { confirm, toast } = useDialogs();
  const navigate = useNavigate();
  const [goingLive, setGoingLive] = useState(false);
  const liveEnabled = useLiveEnabled();
  // WAED Live: جلسة مباشرة واحدة لهذه الجلسة (تُنشأ أو تُفتح)، والحضور يُراجع ثم يُعتمد هنا
  const goLive = async () => {
    setGoingLive(true);
    try { const m = await startForSession(sessionId); navigate(`/dashboard/live/${m._id}`); } catch (e) { toast(e.message, 'error'); setGoingLive(false); }
  };
  const { sessionId } = useParams();
  const { data, loading, error, reload, setData } = useLoader(() => getSession(sessionId), [sessionId]);
  const [tab, setTab] = useState(null);
  const [attendance, setAttendance] = useState({});
  const [attState, setAttState] = useState({ status: 'idle', message: '' });
  const [openId, setOpenId] = useState(null);
  const [savingStudent, setSavingStudent] = useState(false);
  const [flash, setFlash] = useState('');
  const [finishOpen, setFinishOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  // الحضور المحفوظ من الخادم هو نقطة البداية
  const savedAttendance = useMemo(() => Object.fromEntries(
    (data?.students ?? []).filter((row) => row.record).map((row) => [row.student._id, row.record.attendance]),
  ), [data]);
  const effective = { ...savedAttendance, ...attendance };
  const attDirty = Object.entries(attendance).some(([id, value]) => savedAttendance[id] !== value);
  const [arriving, setArriving] = useState('');
  // تعديل وقت الوصول من قائمة الحضور (مثلًا لو المعلم سجّل الحضور متأخرًا)
  const [arrivalEdit, setArrivalEdit] = useState(null);
  const saveArrival = async () => {
    const { id, value } = arrivalEdit;
    if (!/^\d{2}:\d{2}$/.test(value || '')) return;
    setArriving(id);
    try {
      await saveStudentRecord(data.session._id, id, { attendance: savedAttendance[id], arrivalTime: value });
      setArrivalEdit(null);
      reload();
    } catch (err) {
      setAttState({ status: 'error', message: err.message });
    }
    setArriving('');
  };
  // تسجيل وصول فردي موثّق (وقت الخادم) — يُستخدم في ترتيب «أول الحاضرين»
  const markArrival = async (studentId) => {
    setArriving(studentId);
    try {
      const { record } = await recordArrival(data.session._id, studentId);
      setData((d) => ({ ...d, students: d.students.map((row) => (row.student._id === studentId ? { ...row, record: { ...(row.record || {}), ...record } } : row)) }));
      setAttendance((a) => { const next = { ...a }; delete next[studentId]; return next; });
      reload();
    } catch (err) {
      setAttState({ status: 'error', message: err.message });
      // الوصول متسجل بالفعل (مع «الباقي حاضر» مثلًا): نحدّث الصفحة علشان الوقت يظهر
      if (err.status === 409) reload();
    }
    setArriving('');
  };

  // تحذير قبل مغادرة الصفحة مع وجود تعديلات غير محفوظة
  useEffect(() => {
    if (!attDirty && !openId) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [attDirty, openId]);

  if (loading && !data) return <Card><EmptyState>جاري تحميل الجلسة...</EmptyState></Card>;
  if (error || !data) {
    return (
      <Card>
        <div className={admin.loadError} role="alert">
          <span>{error || 'تعذر تحميل الجلسة.'}</span>
          <button type="button" className={admin.secondaryButton} onClick={reload}><RefreshCw size={16} />إعادة المحاولة</button>
        </div>
      </Card>
    );
  }

  const { session, students, canEdit, readOnlyReason, defaultDueDay } = data;
  const current = students.filter((row) => row.student.inHalaqa || row.record);
  const unrecorded = current.filter((row) => !effective[row.student._id]);
  const attendedRows = current.filter((row) => ATTENDED.includes(effective[row.student._id]));
  const absentRows = current.filter((row) => effective[row.student._id] && !ATTENDED.includes(effective[row.student._id]));
  // التبويب الافتراضي من الحضور المحفوظ فقط (مش المسودة) حتى لا تتغير الشاشة أثناء التسجيل
  const savedMissing = current.some((row) => !savedAttendance[row.student._id]);
  const activeTab = tab ?? (savedMissing && canEdit ? 'attendance' : 'recitation');

  const updateRow = (studentId, patch) => setData({
    ...data,
    students: data.students.map((row) => (row.student._id === studentId ? { ...row, ...patch } : row)),
  });

  // أول تعديل في الحضور يثبّت التبويب (حتى لا ينتقل تلقائيًا بعد الحفظ)
  const pinAttendance = () => { if (!tab) setTab('attendance'); };

  const setAll = (value) => {
    pinAttendance();
    const next = { ...attendance };
    current.forEach((row) => { if (!effective[row.student._id]) next[row.student._id] = value; });
    setAttendance(next);
  };

  const saveAll = async () => {
    const records = current
      .filter((row) => effective[row.student._id])
      .map((row) => ({ student: row.student._id, attendance: effective[row.student._id] }));
    if (!records.length) {
      setAttState({ status: 'error', message: 'اختر حالة الحضور لطالب واحد على الأقل.' });
      return;
    }
    try {
      setAttState({ status: 'saving', message: '' });
      const result = await saveAttendance(session._id, records);
      const map = Object.fromEntries(records.map((item) => [item.student, item.attendance]));
      setData({
        ...data,
        session: { ...data.session, counts: result.counts },
        students: data.students.map((row) => (map[row.student._id]
          ? { ...row, record: { ...(row.record || {}), attendance: map[row.student._id] } }
          : row)),
      });
      setAttendance({});
      setAttState({ status: 'saved', message: `تم حفظ حضور ${records.length} طالب` });
      // وقت الوصول وتقييم اليوم يحسبهما الخادم مع الحضور
      reload();
    } catch (err) {
      if (err.queued) {
        // من غير نت: نعرض الحضور زي ما اتسجل، والإرسال بيحصل تلقائي بعدين
        const map = Object.fromEntries(records.map((item) => [item.student, item.attendance]));
        setData({ ...data, students: data.students.map((row) => (map[row.student._id] ? { ...row, record: { ...(row.record || {}), attendance: map[row.student._id] } } : row)) });
        setAttendance({});
        setAttState({ status: 'saved', message: `حضور ${records.length} طالب ${err.message}` });
        return;
      }
      setAttState({ status: 'error', message: err.message });
    }
  };

  // اقتراح الفارس بيتحسب على الخادم، فنجيبه بعد كل حفظ تقييم من غير ما نعيد تحميل الصفحة
  const refreshKnight = () => getSession(sessionId)
    .then((fresh) => setData((d) => ({ ...d, knight: fresh.knight })))
    .catch(() => {});

  const saveStudent = async (row, body, next) => {
    setSavingStudent(true);
    try {
      let result;
      try {
        result = await saveStudentRecord(session._id, row.student._id, body, `متابعة ${row.student.fullName}`);
      } catch (err) {
        if (!err.queued) throw err;
        updateRow(row.student._id, { record: { ...(row.record || {}), ...body } });
        setFlash(`متابعة ${row.student.fullName}: ${err.message}`);
        setOpenId(null);
        return;
      }
      const checkedIds = new Set((body.homeworkChecks || []).map((item) => item.id));
      const statusOf = Object.fromEntries((body.homeworkChecks || []).map((item) => [item.id, item.status]));
      updateRow(row.student._id, {
        record: result.record,
        daily: result.daily ?? row.daily,
        assignedHomework: result.homework.filter((item) => item.session === session._id),
        homeworkToCheck: row.homeworkToCheck.map((item) => (checkedIds.has(item._id) ? { ...item, status: statusOf[item._id] } : item)),
      });
      setAttendance((currentDraft) => {
        const copy = { ...currentDraft };
        delete copy[row.student._id];
        return copy;
      });
      setFlash(`تم حفظ متابعة ${row.student.fullName}`);
      // الدرجة وسجل التعديلات يحسبهما الخادم: تحديث هادئ دون إغلاق المحرر
      if (session.status === 'completed' || result.record?.overallGrade) reload();
      else refreshKnight();
      if (next) {
        // الطالب التالي الذي لم يُسجّل له تسميع بعد (بعد الحالي ثم من أول القائمة)
        const index = attendedRows.findIndex((item) => item.student._id === row.student._id);
        const ordered = [...attendedRows.slice(index + 1), ...attendedRows.slice(0, index)];
        const following = ordered.find((item) => (item.daily ? !item.daily.complete : !item.record?.memorization && !item.record?.review));
        setOpenId(following ? following.student._id : null);
        if (!following) setFlash(`تم حفظ متابعة ${row.student.fullName} — اكتمل تقييم كل الحاضرين`);
      } else {
        setOpenId(null);
      }
    } finally {
      setSavingStudent(false);
    }
  };

  const toggleStudent = async (id) => {
    if (openId && openId !== id && !(await confirm({ title: 'إغلاق متابعة الطالب؟', description: 'أغلق متابعة الطالب الحالي؟ التعديلات غير المحفوظة ستضيع.', confirmLabel: 'إغلاق دون حفظ' }))) return;
    setOpenId(openId === id ? null : id);
    setFlash('');
  };

  const done = session.status === 'completed';
  const pendingReview = done && session.roomReport === 'pending';
  const publishReport = async () => {
    const ok = await confirm({
      title: 'نشر التقرير في غرفة الحلقة',
      description: 'هيظهر تقرير الجلسة (الحضور، الفرسان، المطلوب للحلقة الجاية) لأولياء الأمور في غرفة الحلقة.',
      confirmLabel: 'انشر', tone: 'primary',
    });
    if (!ok) return;
    try {
      await publishRoomReport(session._id);
      toast('اتنشر التقرير في غرفة الحلقة');
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };
  const liveArrival = canEdit && session.status === 'open' && session.day === todayDay();
  const arrivalOrder = new Map(students.filter((row) => row.record?.arrivedAt)
    .sort((a, b) => new Date(a.record.arrivedAt) - new Date(b.record.arrivedAt))
    .map((row, index) => [row.student._id, (index + 1).toLocaleString('ar-EG')]));
  const attStateClass = attDirty ? edu.dirty : attState.status === 'saved' ? edu.saved : attState.status === 'error' ? edu.error : '';

  return (
    <div className={s.page}>
      <Link className={admin.backButton} to={`/dashboard/halaqas/${session.halaqa._id}`}><ArrowRight size={17} />{session.halaqa.name}</Link>

      <Card>
        <div className={s.todayHead}>
          <div>
            <strong style={{ fontSize: 18 }}>{session.halaqa.name}</strong>
            <small>{formatDay(session.day)}{session.generalTopic ? ` · ${session.generalTopic}` : ''}</small>
            {session.meetingLink && <small><a href={session.meetingLink} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-teal)', fontWeight: 600 }}>رابط الاجتماع</a> — سجّل الحضور هنا يدويًا</small>}
          </div>
          <Badge tone={done ? 'success' : 'warning'}>{done ? 'مكتملة' : 'جارية'}</Badge>
        </div>
        <div className={edu.row}>
          <PdfReportButton model={() => sessionPdfModel(data)} className={admin.secondaryButton} label="تقرير الجلسة PDF" />
          {session.day === todayDay() && (canEdit || session.canPublishReport) && <FirstAttendeesSend session={session} rows={students} />}
          {liveEnabled && canEdit && !done && <button type="button" className={isOnline(session) ? admin.primaryButton : admin.secondaryButton} onClick={goLive} disabled={goingLive}><Radio size={16} aria-hidden="true" />{goingLive ? 'جاري الفتح…' : 'بث مباشر (WAED Live)'}</button>}
        </div>
        <div className={s.summaryLine}>
          <span>الحضور المسجل: <strong>{session.counts.recorded} من {session.rosterSize}</strong></span>
          <span>حاضر: <strong>{session.counts.present + session.counts.late}</strong></span>
          <span>غائب: <strong>{session.counts.absent + session.counts.excused}</strong></span>
        </div>
        {!canEdit && <p className={s.banner}><Lock size={16} aria-hidden="true" />{readOnlyReason}</p>}
        {pendingReview && (
          <div className={`${s.banner} ${s.bannerWarn}`}>
            <Hourglass size={16} aria-hidden="true" />
            <span>{session.canPublishReport ? 'التقرير مستني مراجعتك قبل ما ينزل غرفة الحلقة.' : 'التقرير مستني مراجعة المشرف قبل ما ينزل غرفة الحلقة.'}</span>
            {session.canPublishReport && <button type="button" className={admin.primaryButton} onClick={publishReport}><Send size={15} aria-hidden="true" />انشر في الغرفة</button>}
          </div>
        )}
        {done && canEdit && <p className={`${s.banner} ${s.bannerInfo}`}><CheckCheck size={16} aria-hidden="true" />الجلسة مكتملة وظاهرة لأولياء الأمور. أي تعديل الآن يظهر لهم مباشرة.</p>}
      </Card>

      {data.knight && (
        <KnightPanel
          key={`${data.knight.status}|${data.knight.selected.join(',')}|${data.knight.suggested.join(',')}|${data.knight.minScore}|${data.knight.design}|${data.knight.photos}`}
          session={session} knight={data.knight} students={students} onChange={reload}
        />
      )}

      {done && <ReviewPanel sessionId={session._id} review={data.review} role={getUserRole()} canEdit={canEdit} onChange={(review) => setData({ ...data, review })} />}

      <div className={s.tabs} role="tablist" aria-label="أقسام الجلسة">
        <button type="button" role="tab" className={s.tab} aria-selected={activeTab === 'attendance'} onClick={() => setTab('attendance')}>
          ١. الحضور {unrecorded.length ? `(${unrecorded.length} متبقي)` : '✓'}
        </button>
        <button type="button" role="tab" className={s.tab} aria-selected={activeTab === 'recitation'} onClick={() => setTab('recitation')}>
          ٢. التسميع والتقييم
        </button>
      </div>

      {activeTab === 'attendance' && (
        <Card title="تسجيل الحضور" action={canEdit && unrecorded.length > 0 && (
          <button type="button" className={admin.secondaryButton} onClick={() => setAll('present')}>
            <Users size={16} aria-hidden="true" />الباقي حاضر
          </button>
        )}>
          {liveArrival && <p className={s.arrivalHint}><Clock size={15} aria-hidden="true" />وقت الوصول يتسجل لحظة تسجيل الطالب حاضر. لو سجّلت متأخر، اضغط على الوقت جنب اسمه وعدّله. اللي يوصل لحد 5 دقايق بعد الميعاد يدخل «أول الحاضرين»، ومن نصف ساعة يتحسب متأخر. ولي الأمر بيوصله إشعار أول ما تسجل ابنه.</p>}
          {current.length ? (
            <div>
              {current.map((row) => (
                <div key={row.student._id} className={s.attRow}>
                  <span className={s.attName}>
                    <strong>{row.student.fullName}</strong>
                    {!row.student.inHalaqa && <small>انتقل من الحلقة</small>}
                    {effective[row.student._id] === 'late' && <Badge tone="warning">متأخر</Badge>}
                    {row.parentNotified && <small>✓ وصل إشعار لولي الأمر</small>}
                    {arrivalEdit?.id === row.student._id ? (
                      <span className={s.arrivedEdit}>
                        <input type="time" aria-label={`وقت وصول ${row.student.fullName}`} value={arrivalEdit.value}
                          onChange={(event) => setArrivalEdit({ ...arrivalEdit, value: event.target.value })} />
                        <button type="button" className={admin.secondaryButton} onClick={saveArrival} disabled={arriving === row.student._id}>حفظ</button>
                        <button type="button" className={s.toggleLink} onClick={() => setArrivalEdit(null)}>إلغاء</button>
                      </span>
                    ) : row.record?.arrivedAt ? (
                      <span className={s.arrived} title="وقت الوصول — اضغط للتعديل">
                        <span className={s.arrivedNo}>{arrivalOrder.get(row.student._id)}</span>
                        {canEdit && ATTENDED.includes(savedAttendance[row.student._id]) ? (
                          <button type="button" className={s.arrivedButton} onClick={() => setArrivalEdit({ id: row.student._id, value: centerTime(row.record.arrivedAt) })}>
                            {new Date(row.record.arrivedAt).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}
                          </button>
                        ) : new Date(row.record.arrivedAt).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}
                      </span>
                    ) : liveArrival && (
                      <button type="button" className={s.arriveBtn} disabled={loading || arriving === row.student._id} onClick={() => markArrival(row.student._id)}>
                        <Clock size={15} aria-hidden="true" />{arriving === row.student._id ? '…' : 'وصل الآن'}
                      </button>
                    )}
                  </span>
                  <ChoiceGroup label={`حضور ${row.student.fullName}`} options={TEACHER_ATTENDANCE_OPTIONS} tones={ATTENDANCE_TONES}
                    value={teacherAttendance(effective[row.student._id])} disabled={!canEdit} compact
                    onChange={(value) => { pinAttendance(); setAttendance({ ...attendance, [row.student._id]: value }); setAttState({ status: 'idle', message: '' }); }} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={Users}>لا يوجد طلاب في هذه الحلقة. تواصل مع الإدارة لإضافة الطلاب.</EmptyState>
          )}
          {canEdit && current.length > 0 && (
            <div className={edu.saveBar}>
              <span className={`${edu.saveState} ${attStateClass}`} role="status">
                {attState.status === 'saving' ? 'جاري الحفظ...'
                  : attDirty ? 'تغييرات غير محفوظة'
                    : attState.message || (unrecorded.length ? `${unrecorded.length} طالب بلا حضور` : 'كل الحضور محفوظ')}
              </span>
              <span className={edu.row}>
                {!attDirty && !unrecorded.length && (
                  <button type="button" className={admin.secondaryButton} onClick={() => setTab('recitation')}>التالي: التسميع</button>
                )}
                <button type="button" className={admin.primaryButton} onClick={saveAll} disabled={attState.status === 'saving' || !attDirty}>
                  <Check size={16} aria-hidden="true" />حفظ الحضور
                </button>
              </span>
            </div>
          )}
        </Card>
      )}

      {activeTab === 'recitation' && (
        <Card
          title="التسميع والتقييم"
          action={canEdit && attendedRows.length > 0 && (
            <button type="button" className={admin.secondaryButton} onClick={() => setBulkOpen(true)}>
              <ClipboardList size={16} aria-hidden="true" />واجب للحلقة كلها
            </button>
          )}
        >
          {flash && <p className={`${edu.saveState} ${edu.saved}`} role="status"><Check size={15} aria-hidden="true" />{flash}</p>}
          {attendedRows.length === 0 && unrecorded.length === 0 && absentRows.length === 0 && (
            <EmptyState>سجّل الحضور أولًا.</EmptyState>
          )}
          {attendedRows.length === 0 && (unrecorded.length > 0 || absentRows.length > 0) && (
            <EmptyState>{unrecorded.length ? 'سجّل الحضور أولًا، ثم ابدأ التسميع للحاضرين.' : 'لا يوجد طلاب حاضرون في هذه الجلسة.'}</EmptyState>
          )}
          <ul className={s.history}>
            {attendedRows.map((row) => {
              const isOpen = openId === row.student._id;
              // الخادم القديم لا يرسل daily: نرجع لعلامة التسميع السابقة
              const recorded = row.daily ? row.daily.complete : (row.record?.memorization || row.record?.review || row.record?.overallGrade);
              return (
                <li key={row.student._id} className={s.recRow} data-open={isOpen}>
                  <RowHead canEdit={canEdit} isOpen={isOpen} onToggle={() => toggleStudent(row.student._id)}>
                    <span>
                      <strong>{row.student.fullName}</strong>
                      <small>{recordSummary(row.record)}</small>
                      {row.homeworkToCheck.some((item) => item.status === 'pending') && <small>واجب سابق ينتظر المتابعة</small>}
                      <RevisionNote record={row.record} />
                    </span>
                    <span className={edu.itemSide}>
                      {row.daily ? <Badge tone={row.daily.complete ? 'success' : 'neutral'}>{row.daily.total}/{row.daily.max}</Badge> : <ScoreChip score={row.score} />}
                      {effective[row.student._id] === 'late' && <Badge tone="warning">متأخر</Badge>}
                      {recorded ? <span className={s.doneDot} aria-label="التقييم مكتمل"><Check size={15} /></span> : <span className={s.todoDot} aria-label="التقييم ناقص" />}
                      {canEdit && <ChevronDown size={18} aria-hidden="true" style={{ transform: isOpen ? 'rotate(180deg)' : 'none' }} />}
                    </span>
                  </RowHead>
                  {isOpen && canEdit && (
                    <StudentEditor
                      row={row}
                      attendance={effective[row.student._id]}
                      sessionId={session._id}
                      sessionDay={session.day}
                      startTime={session.startTime}
                      defaultDueDay={defaultDueDay}
                      saving={savingStudent}
                      onCancel={() => setOpenId(null)}
                      onSave={(body) => saveStudent(row, body, false)}
                      onSaveNext={(body) => saveStudent(row, body, true)}
                    />
                  )}
                  {!canEdit && (row.record?.parentNote || row.record?.teacherNotes || row.assignedHomework.length > 0) && (
                    <div className={s.recBody}>
                      {row.assignedHomework.map((item) => <p key={item._id} className={s.muted}>الواجب: {HOMEWORK_TYPES[item.type]} {item.portion ? portionSummary(item.portion) : ''} {item.description || ''}</p>)}
                      {row.record?.parentNote && <p className={s.muted}>لولي الأمر: {row.record.parentNote}</p>}
                      {row.record?.teacherNotes && <p className={s.internalNote}>ملاحظة داخلية: {row.record.teacherNotes}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {absentRows.length > 0 && (
            <p className={s.muted}>الغائبون: {absentRows.map((row) => `${row.student.fullName} (${ATT_LABEL[effective[row.student._id]]})`).join('، ')}</p>
          )}
        </Card>
      )}

      {/* إنهاء الجلسة: في نهاية الصفحة (غير ثابت) حتى لا يتزاحم مع شريط حفظ الحضور */}
      {canEdit && (
        <div className={s.footerBar}>
          <span className={edu.saveState}>{done ? 'الجلسة مكتملة' : 'بعد الانتهاء من التسجيل أنهِ الجلسة لتظهر لأولياء الأمور'}</span>
          {done ? (
            <button type="button" className={admin.secondaryButton} onClick={() => setFinishOpen(true)}>إعادة فتح</button>
          ) : (
            <button type="button" className={admin.primaryButton} onClick={() => setFinishOpen(true)} disabled={attDirty}>
              <CheckCheck size={16} aria-hidden="true" />إنهاء الجلسة
            </button>
          )}
        </div>
      )}

      {finishOpen && (
        <FinishDialog
          session={session}
          unrecorded={unrecorded.length}
          withoutRecitation={attendedRows.filter((row) => !row.record?.memorization && !row.record?.review).length}
          incomplete={attendedRows.filter((row) => row.daily && !row.daily.complete).length}
          withoutHomework={current.filter((row) => effective[row.student._id] && effective[row.student._id] !== 'excused' && !row.assignedHomework.length).length}
          onClose={() => setFinishOpen(false)}
          onDone={(updated) => { setData({ ...data, session: { ...session, ...updated } }); setFinishOpen(false); }}
        />
      )}
      {bulkOpen && (
        <BulkHomeworkDialog
          session={session}
          defaultDueDay={defaultDueDay}
          studentIds={current.filter((row) => row.student.inHalaqa).map((row) => row.student._id)}
          onClose={() => setBulkOpen(false)}
          onDone={(message) => { setBulkOpen(false); setFlash(message); reload(); }}
        />
      )}
    </div>
  );
}

// رأس صف الطالب: زر يفتح المحرر للمعلم، ونص فقط في وضع العرض
function RowHead({ canEdit, isOpen, onToggle, children }) {
  if (!canEdit) return <div className={s.recHead}>{children}</div>;
  return <button type="button" className={s.recHead} aria-expanded={isOpen} onClick={onToggle}>{children}</button>;
}

// تأكيد إنهاء الجلسة (أو إعادة فتحها) — إجراء حساس لأنه يتيح البيانات لأولياء الأمور
function FinishDialog({ session, unrecorded, withoutRecitation, incomplete, withoutHomework, onClose, onDone }) {
  const reopening = session.status === 'completed';
  const [topic, setTopic] = useState(session.generalTopic || '');
  const [state, setState] = useState({ saving: false, error: '' });

  const confirm = async () => {
    try {
      setState({ saving: true, error: '' });
      const result = await updateSession(session._id, reopening
        ? { status: 'open' }
        : { status: 'completed', dailyEvaluation: true, generalTopic: topic.trim() || null });
      onDone(result);
    } catch (err) {
      setState({ saving: false, error: err.message });
    }
  };

  return (
    <Modal title={reopening ? 'إعادة فتح الجلسة' : 'إنهاء الجلسة'} onClose={onClose}>
      <div className={s.page}>
        {reopening ? (
          <p>ستختفي متابعة هذه الجلسة من بوابة أولياء الأمور حتى تنهيها مرة أخرى.</p>
        ) : (
          <>
            <p>بعد الإنهاء ستظهر متابعة الطلاب والواجبات وملاحظات ولي الأمر في بوابة أولياء الأمور. الملاحظات الداخلية لا تظهر لهم.</p>
            {unrecorded > 0 && <p className={s.banner}>{unrecorded} طالب بلا حضور مسجل — لن يُحتسبوا حاضرين أو غائبين.</p>}
            {incomplete > 0 ? (
              <p className={s.banner}>{incomplete} طالب حاضر تقييمه ناقص. لازم تكمل تقييم اليوم لكل الحاضرين قبل إنهاء الجلسة.</p>
            ) : withoutRecitation > 0 && <p className={`${s.banner} ${s.bannerInfo}`}>{withoutRecitation} طالب حاضر بدون تسميع مسجل.</p>}
            {incomplete === 0 && withoutHomework > 0 && (
              <p className={s.banner}>{withoutHomework} طالب (حاضر أو غايب) من غير «مطلوب للحلقة القادمة». تقدر تنهي الجلسة، لكن ولي الأمر مش هيعرف المطلوب.</p>
            )}
            <label className={edu.fieldLabel}>
              موضوع الجلسة (اختياري)
              <input className={edu.input} value={topic} maxLength={200} onChange={(event) => setTopic(event.target.value)} placeholder="مثال: سورة الملك" />
            </label>
          </>
        )}
        {state.error && <p className={admin.formError} role="alert">{state.error}</p>}
        <div className={s.editorActions}>
          <button type="button" className={admin.secondaryButton} onClick={onClose} disabled={state.saving}>تراجع</button>
          <button type="button" className={admin.primaryButton} onClick={confirm} disabled={state.saving}>
            {state.saving ? 'جاري الحفظ...' : reopening ? 'إعادة الفتح' : 'تأكيد الإنهاء'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// واجب واحد لكل الحاضرين (يقلل التكرار في الحلقات الجماعية)
function BulkHomeworkDialog({ session, defaultDueDay, studentIds, onClose, onDone }) {
  const [type, setType] = useState('other');
  const [portion, setPortion] = useState(null);
  const [description, setDescription] = useState('');
  const [dueDay, setDueDay] = useState(defaultDueDay);
  const [state, setState] = useState({ saving: false, error: '' });

  const submit = async () => {
    const message = portion?.surah ? portionError(portion, 'الواجب') : null;
    if (message) return setState({ saving: false, error: message });
    if (!portion?.surah && !description.trim()) return setState({ saving: false, error: 'حدد مقطع الواجب أو اكتب وصفه.' });
    try {
      setState({ saving: true, error: '' });
      const result = await assignBulkHomework(session._id, {
        students: studentIds,
        homework: {
          type,
          portion: cleanPortion(portion) || undefined,
          description: type === 'other' ? description.trim() || undefined : undefined,
          dueDay,
        },
      });
      return onDone(result.message);
    } catch (err) {
      return setState({ saving: false, error: err.message });
    }
  };

  return (
    <Modal title="واجب للحلقة كلها" onClose={onClose}>
      <div className={s.page}>
        <p className={s.muted}>سيُسند نفس الواجب لكل طلاب الحلقة ({studentIds.length}). لو للطالب واجب من نفس النوع في هذه الجلسة سيُستبدل.</p>
        <ChoiceGroup label="نوع الواجب" options={Object.entries(HOMEWORK_TYPES)} value={type} onChange={setType} />
        {type !== 'other' && <PortionInput label="مقطع الواجب" value={portion} onChange={setPortion} allowSpan={type === 'far_review'} />}
        {type === 'other' && (
          <label className={edu.fieldLabel}>
            وصف الواجب
            <input className={edu.input} value={description} maxLength={300} onChange={(event) => setDescription(event.target.value)} />
          </label>
        )}
        <label className={edu.fieldLabel}>
          موعد التسميع
          <input className={edu.input} type="date" min={session.day} max={addDays(session.day, 60)} value={dueDay} onChange={(event) => setDueDay(event.target.value)} />
        </label>
        {state.error && <p className={admin.formError} role="alert">{state.error}</p>}
        <div className={s.editorActions}>
          <button type="button" className={admin.secondaryButton} onClick={onClose} disabled={state.saving}>إلغاء</button>
          <button type="button" className={admin.primaryButton} onClick={submit} disabled={state.saving}>{state.saving ? 'جاري الإسناد...' : 'إسناد الواجب'}</button>
        </div>
      </div>
    </Modal>
  );
}
