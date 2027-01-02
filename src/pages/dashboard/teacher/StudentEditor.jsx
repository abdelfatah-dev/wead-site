import { useEffect, useState, useSyncExternalStore } from 'react';
import { BookOpen, Check, Plus, X } from 'lucide-react';
import MushafViewer from '../../../components/quran/MushafViewer.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import ChoiceGroup from '../../../components/edu/ChoiceGroup.jsx';
import PracticalHomework from '../../../components/edu/PracticalHomework.jsx';
import PortionInput from '../../../components/edu/PortionInput.jsx';
import MistakesStepper from '../../../components/edu/MistakesStepper.jsx';
import { cleanPortion as stripPortion, formatPortion, nextFarPortion, nextPortion, portionError, surahName } from '../../../utils/quran.js';
import {
  ATTENDANCE_TONES, TEACHER_ATTENDANCE_OPTIONS, teacherAttendance, ATTENDED, GRADES, GRADE_LABELS, GRADE_TONES, HOMEWORK_TYPES, homeworkText, bonusText, pointsText, formatDay, addDays,
  BAG_OPTIONS, BAG_TONES, DAILY_GRADE_POINTS, DAILY_MAX, FAJR_PLACE_LABELS, RATING_OPTIONS, RATING_TONES,
  centerTime, lateText, minutesLate, punctualityPoints,
} from '../../../utils/education.js';
import { checkedPractical, practicalItems } from '../../../utils/practicalHomework.js';
import edu from '../../../components/edu/edu.module.css';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';

const GRADE_OPTIONS = GRADES.map((key) => [key, GRADE_LABELS[key]]);
const CHECK_OPTIONS = [['done', 'أنجزه'], ['partial', 'جزئيًا'], ['not_done', 'لم ينجزه']];
const CHECK_TONES = { done: 'success', partial: 'warning', not_done: 'danger' };

// الحالة الابتدائية للمحرر من السجل الحالي. المطلوب من المرة اللي فاتت بيظهر جاهز في تسميع النهارده،
// ومش بيتحفظ غير لما المعلم يختار له تقييم.
function initialDraft(row, attendance, defaultDueDay) {
  const record = row.record || {};
  const assigned = (type) => row.assignedHomework.find((item) => item.type === type);
  const hwMem = assigned('memorization');
  const hwRev = assigned('review');
  const hwFar = assigned('far_review');
  // أول مرة نسجل للطالب في الجلسة: نجهز له التسميع والمطلوب
  const fresh = !record.memorization?.surah && !record.review?.surah && !record.farReview?.surah && !record.evaluation;
  const ready = (key) => Boolean(fresh && row.suggestions[key]);
  return {
    auto: { memorization: ready('memorization'), review: ready('review'), farReview: ready('farReview') },
    hwAuto: { memorization: fresh && !hwMem, review: fresh && !hwRev, far_review: fresh && !hwFar },
    attendance: attendance || record.attendance || null,
    memOn: Boolean(record.memorization?.surah) || ready('memorization'),
    memorization: record.memorization?.surah ? { ...record.memorization } : (row.suggestions.memorization ? { ...row.suggestions.memorization } : null),
    revOn: Boolean(record.review?.surah) || ready('review'),
    review: record.review?.surah ? { ...record.review } : (row.suggestions.review ? { ...row.suggestions.review } : null),
    farOn: Boolean(record.farReview?.surah) || ready('farReview'),
    farReview: record.farReview?.surah ? { ...record.farReview } : (row.suggestions.farReview ? { ...row.suggestions.farReview } : null),
    mistakeLog: (record.mistakeLog || []).map((item) => ({ ...item })),
    overallGrade: record.overallGrade || null,
    parentNote: record.parentNote || '',
    teacherNotes: record.teacherNotes || '',
    showInternal: Boolean(record.teacherNotes),
    hwMemOn: Boolean(hwMem),
    hwMem: hwMem ? { portion: hwMem.portion, description: hwMem.description || '', dueDay: hwMem.dueDay } : null,
    hwRevOn: Boolean(hwRev),
    hwRev: hwRev ? { portion: hwRev.portion, description: hwRev.description || '', dueDay: hwRev.dueDay } : { portion: null, description: '', dueDay: defaultDueDay },
    hwFarOn: Boolean(hwFar),
    hwFar: hwFar ? { portion: hwFar.portion, description: hwFar.description || '', dueDay: hwFar.dueDay } : { portion: null, description: '', dueDay: defaultDueDay },
    practical: null, // null = المعلم ماغيّرش الواجب العملي هنا
    practicalKnown: [],
    awards: Object.fromEntries(row.homeworkToCheck.map((item) => [item._id, item.awardedPoints || 0])),
    fajr: Number.isInteger(record.evaluation?.fajr) ? record.evaluation.fajr : null,
    checks: Object.fromEntries(row.homeworkToCheck.map((item) => [item._id, item.status])),
    // تقييم اليوم من 50
    arrivalTime: row.daily?.arrivalTime || centerTime(record.arrivedAt),
    behavior: ratingOf(record.evaluation?.behavior),
    attention: ratingOf(record.evaluation?.attention),
    listening: ratingOf(record.evaluation?.listening),
    bag: ratingOf(record.evaluation?.bag),
    behaviorNote: record.evaluation?.behaviorNote || '',
    shareBehavior: Boolean(record.shareBehavior),
    shareReport: Boolean(record.shareReport),
  };
}

const ratingOf = (value) => (Number.isInteger(value) ? String(value) : null);
const RATED = [['behavior', 'السلوك'], ['attention', 'الانتباه'], ['listening', 'الاستماع']];

const MISTAKE_KINDS = { hifz: 'خطأ حفظ', tajweed: 'خطأ تجويد' };
const PARTS = [['memorization', 'الحفظ الجديد', 'memOn'], ['review', 'المراجعة القريبة', 'revOn'], ['farReview', 'المراجعة البعيدة', 'farOn']];

// مسودة آمنة: تُحفظ تلقائيًا في sessionStorage (تُمسح عند الخروج من الحساب) وتُسترجع بعد انقطاع أو إعادة تحميل
const draftKey = (sessionId, studentId) => `waed:recitation-draft:${sessionId}:${studentId}`;
function readDraft(key) {
  try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
}
const wideQuery = '(min-width: 1100px)';
const subscribeWide = (cb) => { const mq = window.matchMedia(wideQuery); mq.addEventListener('change', cb); return () => mq.removeEventListener('change', cb); };
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(wideQuery).matches, () => false);

// محرر متابعة طالب واحد داخل الجلسة
export default function StudentEditor({ row, attendance, sessionId, sessionDay, startTime, defaultDueDay, onSave, onSaveNext, onCancel, saving }) {
  const storageKey = draftKey(sessionId, row.student._id);
  const [restored] = useState(() => readDraft(storageKey));
  const [draft, setDraft] = useState(() => (restored ? { ...initialDraft(row, attendance, defaultDueDay), ...restored } : initialDraft(row, attendance, defaultDueDay)));
  const [dirty, setDirty] = useState(Boolean(restored));
  const [error, setError] = useState('');
  const [quranOpen, setQuranOpen] = useState(false);
  const [focusPart, setFocusPart] = useState(() => (draft.memOn ? 'memorization' : draft.revOn ? 'review' : draft.farOn ? 'farReview' : 'memorization'));
  const [pendingAyah, setPendingAyah] = useState(null);
  const [mistakeNote, setMistakeNote] = useState('');
  const wide = useWide();
  // «الواجب» = الواجب العملي بس. المطلوب من الحفظ والمراجعة بيتقيّم في أقسام التسميع نفسها
  const practicalChecks = row.homeworkToCheck.filter((item) => item.type === 'other');
  const required = row.homeworkToCheck.filter((item) => item.type !== 'other' && item.status === 'pending');
  const newestRequired = {};
  required.filter((item) => item.portion?.surah).forEach((item) => { newestRequired[item.type] = item; });
  // مطلوب قديم اتعدّى (مش هو اللي جاهز في التسميع دلوقتي): المعلم يقفله بإيده
  const followsNewest = (item) => {
    const newest = newestRequired[item.type];
    return Boolean(newest && item.portion?.surah && (newest === item || formatPortion(newest.portion) === formatPortion(item.portion)));
  };
  const leftovers = required.filter((item) => !followsNewest(item));
  const set = (patch) => { setDraft((current) => ({ ...current, ...patch })); setDirty(true); setError(''); };

  useEffect(() => {
    if (!dirty) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify(draft)); } catch { /* التخزين غير متاح */ }
  }, [draft, dirty, storageKey]);
  const discardDraft = () => { try { sessionStorage.removeItem(storageKey); } catch { /* */ } };
  const attended = ATTENDED.includes(draft.attendance);
  const maxDue = addDays(sessionDay, 60);

  // المطلوب القادم: الجديد يكمل بعد تسميع النهارده، والصغرى هي جديد النهارده
  const todayMem = attended && draft.memOn && draft.memorization?.grade ? stripPortion(draft.memorization) : null;
  const suggestedNext = todayMem
    ? (draft.memorization.grade === 'repeat' ? todayMem : nextPortion(todayMem, row.lastMemorization))
    : row.suggestions.memorization;
  const suggestedRev = todayMem || row.suggestions.review;
  const todayFar = attended && draft.farOn && draft.farReview?.grade ? stripPortion(draft.farReview) : null;
  const suggestedFar = todayFar ? (draft.farReview.grade === 'repeat' ? todayFar : nextFarPortion(todayFar, row.lastFarReview)) : null;
  const autoHw = (auto, portion) => (auto && attended && portion ? { portion, description: '', dueDay: defaultDueDay } : null);
  const autoMem = autoHw(draft.hwAuto?.memorization, suggestedNext);
  const autoRev = autoHw(draft.hwAuto?.review, suggestedRev);
  const autoFar = autoHw(draft.hwAuto?.far_review, suggestedFar);
  // واجب اتبعت للحلقة كلها بعد ما المسودة اتفتحت بيفضل موجود مع تعديلات المعلم هنا
  const savedPractical = practicalItems(row.assignedHomework);
  const practicalList = draft.practical ? [...draft.practical, ...savedPractical.filter((item) => !draft.practicalKnown.includes(item.key))] : savedPractical;
  const setPractical = (list) => set({ practical: list, practicalKnown: [...new Set([...draft.practicalKnown, ...savedPractical.map((item) => item.key)])] });
  const plan = {
    hwMemOn: draft.hwAuto?.memorization ? Boolean(autoMem) : draft.hwMemOn,
    hwMem: draft.hwAuto?.memorization ? autoMem : draft.hwMem,
    hwRevOn: draft.hwAuto?.review ? Boolean(autoRev) : draft.hwRevOn,
    hwRev: draft.hwAuto?.review ? autoRev : draft.hwRev,
    hwFarOn: draft.hwAuto?.far_review ? Boolean(autoFar) : draft.hwFarOn,
    hwFar: draft.hwAuto?.far_review ? autoFar : draft.hwFar,
  };
  const HW_KINDS = { hwMemOn: 'memorization', hwMem: 'memorization', hwRevOn: 'review', hwRev: 'review', hwFarOn: 'far_review', hwFar: 'far_review' };
  const HW_KEYS = { memorization: ['hwMemOn', 'hwMem'], review: ['hwRevOn', 'hwRev'], far_review: ['hwFarOn', 'hwFar'] };
  // أي تعديل في المطلوب يوقف الحساب التلقائي له
  const setHw = (key, value) => {
    const kind = HW_KINDS[key];
    const [onKey, valueKey] = HW_KEYS[kind];
    return set({ [onKey]: plan[onKey], [valueKey]: plan[valueKey], [key]: value, hwAuto: { ...draft.hwAuto, [kind]: false } });
  };
  const toggleHw = (type, onKey, valueKey) => {
    if (plan[onKey]) return setHw(onKey, false);
    const portion = type === 'memorization' ? suggestedNext : type === 'review' ? suggestedRev : type === 'far_review' ? suggestedFar : null;
    const value = plan[valueKey] || { portion: portion || null, description: '', dueDay: defaultDueDay };
    const kind = HW_KINDS[onKey];
    return set({ [onKey]: true, [valueKey]: value, hwAuto: { ...draft.hwAuto, [kind]: false } });
  };

  const buildBody = () => {
    if (!draft.attendance) throw new Error('اختر حالة حضور الطالب أولًا.');
    const record = row.record || {};
    const body = { attendance: draft.attendance };
    const portion = (key, on, value, existing, label) => {
      // قسم اتجهز تلقائي ومحدش قيّمه = الطالب ما سمّعوش
      if (on && attended && !(draft.auto?.[key] && !value?.grade)) {
        if (!value?.surah) throw new Error(`اختر سورة ${label}.`);
        const message = portionError(value, label);
        if (message) throw new Error(message);
        return { ...stripPortion(value), ...(value.grade ? { grade: value.grade } : {}), ...(Number.isInteger(value.mistakes) ? { mistakes: value.mistakes } : {}) };
      }
      return existing?.surah ? null : undefined;
    };
    body.memorization = portion('memorization', draft.memOn, draft.memorization, record.memorization, 'الحفظ الجديد');
    body.review = portion('review', draft.revOn, draft.review, record.review, 'المراجعة القريبة');
    body.farReview = portion('farReview', draft.farOn, draft.farReview, record.farReview, 'المراجعة البعيدة');
    const mistakes = attended ? draft.mistakeLog : [];
    body.mistakeLog = mistakes.length ? mistakes : (record.mistakeLog?.length ? null : undefined);
    body.overallGrade = draft.overallGrade ?? (record.overallGrade ? null : undefined);
    body.parentNote = draft.parentNote.trim() || (record.parentNote ? null : undefined);
    body.teacherNotes = draft.teacherNotes.trim() || (record.teacherNotes ? null : undefined);

    // تقييم اليوم: كل البنود تُرسل (null = غير مقيّم) حتى يطابق الخادم ما يظهر هنا
    if (attended) {
      const evaluation = {
        behavior: draft.behavior === null ? null : Number(draft.behavior),
        attention: draft.attention === null ? null : Number(draft.attention),
        listening: draft.listening === null ? null : Number(draft.listening),
        bag: draft.bag === null ? null : Number(draft.bag),
        behaviorNote: draft.behaviorNote.trim() || null,
        fajr: draft.fajr,
      };
      if (Object.values(evaluation).some((value) => value !== null) || record.evaluation) body.evaluation = evaluation;
      if (draft.shareBehavior !== Boolean(record.shareBehavior)) body.shareBehavior = draft.shareBehavior;
      if (draft.shareReport !== Boolean(record.shareReport)) body.shareReport = draft.shareReport;
      if (draft.arrivalTime && draft.arrivalTime !== (row.daily?.arrivalTime || centerTime(record.arrivedAt))) body.arrivalTime = draft.arrivalTime;
    }

    const homework = [];
    if (plan.hwMemOn) {
      const message = plan.hwMem?.portion?.surah ? portionError(plan.hwMem.portion, 'واجب الحفظ') : null;
      if (message) throw new Error(message);
      if (!plan.hwMem?.portion?.surah && !plan.hwMem?.description?.trim()) throw new Error('حدد مقطع واجب الحفظ.');
      homework.push({ type: 'memorization', portion: stripPortion(plan.hwMem.portion), description: plan.hwMem.description?.trim() || undefined, dueDay: plan.hwMem.dueDay });
    }
    if (plan.hwRevOn) {
      const message = plan.hwRev?.portion?.surah ? portionError(plan.hwRev.portion, 'واجب المراجعة') : null;
      if (message) throw new Error(message);
      if (!plan.hwRev?.portion?.surah && !plan.hwRev?.description?.trim()) throw new Error('حدد مقطع واجب المراجعة أو اكتب وصفه.');
      homework.push({ type: 'review', portion: stripPortion(plan.hwRev.portion), description: plan.hwRev.description?.trim() || undefined, dueDay: plan.hwRev.dueDay });
    }
    if (plan.hwFarOn) {
      const message = plan.hwFar?.portion?.surah ? portionError(plan.hwFar.portion, 'واجب المراجعة الكبرى') : null;
      if (message) throw new Error(message);
      if (!plan.hwFar?.portion?.surah && !plan.hwFar?.description?.trim()) throw new Error('حدد مقطع المراجعة الكبرى أو اكتب وصفه.');
      homework.push({ type: 'far_review', portion: stripPortion(plan.hwFar.portion), description: plan.hwFar.description?.trim() || undefined, dueDay: plan.hwFar.dueDay });
    }
    body.homework = homework;
    if (draft.practical) body.practical = checkedPractical(practicalList);

    // تقييم المقطع المطلوب = متابعة الواجب (لو المعلم ما حددهاش بنفسه)
    const statusFromGrade = { excellent: 'done', very_good: 'done', good: 'done', weak: 'partial', repeat: 'not_done' };
    const graded = { memorization: body.memorization, review: body.review, far_review: body.farReview };
    const checks = row.homeworkToCheck
      .map((item) => {
        const auto = item.type !== 'other' && item.status === 'pending' && followsNewest(item) && draft.checks[item._id] === 'pending' ? statusFromGrade[graded[item.type]?.grade] : null;
        return { id: item._id, before: item.status, status: auto || draft.checks[item._id] || 'pending', ...(item.type === 'other' ? { points: draft.awards[item._id] || 0, pointsBefore: item.awardedPoints || 0 } : {}) };
      })
      .filter((item) => item.status !== item.before || item.points !== item.pointsBefore)
      .map(({ id, status, points }) => ({ id, status, ...(points === undefined ? {} : { points }) }));
    if (checks.length) body.homeworkChecks = checks;
    return body;
  };

  const submit = async (next) => {
    let body;
    try {
      body = buildBody();
    } catch (err) {
      setError(err.message);
      return;
    }
    try {
      await (next ? onSaveNext : onSave)(body);
      discardDraft();
      setDirty(false);
    } catch (err) {
      // المدخلات تبقى كما هي لتصحيح الخطأ فقط
      setError(err.message);
    }
  };

  const focusPortion = draft[focusPart]?.surah ? stripPortion(draft[focusPart]) : null;
  const addMistake = (kind) => {
    if (!pendingAyah) return;
    const note = mistakeNote.trim();
    set({ mistakeLog: [...draft.mistakeLog, { kind, part: focusPart, surah: pendingAyah.surah, ayah: pendingAyah.ayah, ...(note ? { note } : {}) }].slice(0, 50) });
    setPendingAyah(null);
    setMistakeNote('');
  };
  const quranPanel = (
    <div className={s.quranSide}>
      <div className={edu.sectionHead}>
        <span>المصحف</span>
        <button type="button" className={s.toggleLink} onClick={() => setQuranOpen(false)}><X size={15} aria-hidden="true" />إغلاق</button>
      </div>
      <div className={edu.row} role="group" aria-label="المقطع المعروض في المصحف">
        {PARTS.filter(([, , on]) => draft[on]).map(([key, label]) => (
          <button key={key} type="button" className={`${s.partChip} ${focusPart === key ? s.partChipOn : ''}`} aria-pressed={focusPart === key} onClick={() => setFocusPart(key)}>{label}</button>
        ))}
      </div>
      <MushafViewer compact focus={focusPortion} selectedAyah={pendingAyah} onAyahSelect={({ surah, ayah }) => setPendingAyah({ surah, ayah })} />
      {pendingAyah ? (
        <div className={s.mistakeBox}>
          <p>تسجيل خطأ في {surahName(pendingAyah.surah)} آية {pendingAyah.ayah}</p>
          <input className={edu.input} value={mistakeNote} maxLength={120} placeholder="ملاحظة قصيرة (اختياري) — تظهر لولي الأمر" onChange={(e) => setMistakeNote(e.target.value)} />
          <div className={edu.row}>
            <button type="button" className={admin.secondaryButton} onClick={() => addMistake('hifz')}>خطأ حفظ</button>
            <button type="button" className={admin.secondaryButton} onClick={() => addMistake('tajweed')}>خطأ تجويد</button>
            <button type="button" className={s.toggleLink} onClick={() => setPendingAyah(null)}>إلغاء</button>
          </div>
        </div>
      ) : <p className={edu.inlineHint}>اضغط على آية لتسجيل خطأ مرتبط بها.</p>}
    </div>
  );

  const openQuran = (key) => { setFocusPart(key); setQuranOpen(true); };
  const portionSection = (key, label, onKey, hint) => (
    <section className={edu.section}>
      <div className={edu.sectionHead}>
        <span>
          {label}{' '}
          <button type="button" className={s.toggleLink} aria-label={`افتح المصحف على ${label}`} onClick={() => openQuran(key)}><BookOpen size={17} aria-hidden="true" />المصحف</button>
        </span>
        <button type="button" className={s.toggleLink} aria-pressed={draft[onKey]} onClick={() => set({ [onKey]: !draft[onKey] })}>
          {draft[onKey] ? <><X size={15} aria-hidden="true" />إلغاء</> : <><Plus size={15} aria-hidden="true" />سمّع {label}</>}
        </button>
      </div>
      {draft[onKey] ? (
        <>
          <PortionInput label={label} value={draft[key]} allowSpan={key === 'farReview'} allowMore={key !== 'memorization'}
            onChange={(value) => set({ [key]: value ? { ...draft[key], ...value } : null, auto: { ...draft.auto, [key]: false } })} />
          <div className={edu.fieldLabel}>
            التقييم
            <ChoiceGroup label={`تقييم ${label}`} options={GRADE_OPTIONS} tones={GRADE_TONES} value={draft[key]?.grade ?? null}
              onChange={(grade) => set({ [key]: { ...draft[key], grade } })} compact allowClear />
          </div>
          <div className={edu.row}>
            <span className={edu.inlineHint}>عدد الأخطاء</span>
            <MistakesStepper value={draft[key]?.mistakes} onChange={(mistakes) => set({ [key]: { ...draft[key], mistakes } })} />
          </div>
        </>
      ) : (
        hint && <p className={edu.inlineHint}>{hint}</p>
      )}
    </section>
  );

  // تقييم اليوم من 50: معاينة فورية (الفجر من مبادرة رجال الفجر كما حسبه الخادم)
  const late = minutesLate(draft.arrivalTime, startTime);
  const fajr = row.daily?.fajr;
  const fajrAuto = fajr?.status === 'approved' ? fajr.points ?? 0 : 0;
  const fajrPoints = draft.fajr ?? fajrAuto;
  const bonus = practicalChecks.reduce((sum, item) => sum + (['done', 'partial'].includes(draft.checks[item._id]) ? draft.awards[item._id] || 0 : 0), 0);
  const preview = [
    ...PARTS.map(([key, , onKey]) => (draft[onKey] ? DAILY_GRADE_POINTS[draft[key]?.grade] ?? null : null)),
    startTime ? punctualityPoints(late) : null,
    ...RATED.map(([key]) => (draft[key] === null ? null : Number(draft[key]))),
    draft.bag === null ? null : Number(draft.bag),
  ];
  const missingCount = [
    // القسم الاختياري: ناقص بس لو المعلم فتحه ومقيّمش (اللي اتجهز تلقائي ومتقيمش مش بيتحفظ)
    ...PARTS.map(([key, , onKey]) => draft[onKey] && !draft[key]?.grade && !draft.auto?.[key] && Boolean(draft[key]?.surah)),
    !draft.arrivalTime,
    ...RATED.map(([key]) => draft[key] === null),
    draft.bag === null,
  ].filter(Boolean).length;
  const previewTotal = preview.reduce((sum, value) => sum + (value || 0), 0) + fajrPoints + bonus;
  const dailySection = (
    <section className={edu.section} aria-label="تقييم اليوم">
      <div className={edu.sectionHead}>
        <span>تقييم اليوم</span>
        <strong>{previewTotal} / {DAILY_MAX}{bonus > 0 && <small> (منهم {bonusText(bonus)})</small>}</strong>
      </div>
      {missingCount > 0 && <p className={edu.inlineHint}>باقي {missingCount} بند لازم يتملوا قبل إنهاء الجلسة (وقت الوصول، والسلوك، والانتباه، والاستماع، والحقيبة، وتقييم أي تسميع سجلته).</p>}
      <label className={edu.fieldLabel}>
        وقت الوصول {startTime ? `(موعد الحلقة ${startTime})` : ''}
        <input className={edu.input} type="time" value={draft.arrivalTime || ''} onChange={(event) => set({ arrivalTime: event.target.value })} />
        {startTime && draft.arrivalTime && <small className={edu.inlineHint}>{lateText(late)} · التبكير {punctualityPoints(late)} من 5</small>}
        {!startTime && <small className={edu.inlineHint}>موعد بداية الحلقة غير محدد، فالتبكير لن يُحسب. حدده من صفحة الحلقة.</small>}
      </label>
      {RATED.map(([key, label]) => (
        <div key={key} className={edu.fieldLabel}>
          {label} (من 5)
          <ChoiceGroup label={label} options={RATING_OPTIONS} tones={RATING_TONES} value={draft[key]} onChange={(value) => set({ [key]: value })} compact allowClear />
        </div>
      ))}
      <label className={edu.fieldLabel}>
        ملاحظة السلوك (اختياري — تُسجَّل في كارت الطالب)
        <input className={edu.input} value={draft.behaviorNote} maxLength={300} onChange={(event) => set({ behaviorNote: event.target.value })} />
      </label>
      {draft.behaviorNote.trim() && (
        <label className={s.shareCheck}>
          <input type="checkbox" checked={draft.shareBehavior} onChange={(event) => set({ shareBehavior: event.target.checked })} />
          ابعت ملاحظة السلوك لولي الأمر
        </label>
      )}
      <div className={edu.fieldLabel}>
        الحقيبة
        <ChoiceGroup label="الحقيبة" options={BAG_OPTIONS} tones={BAG_TONES} value={draft.bag} onChange={(value) => set({ bag: value })} compact allowClear />
      </div>
    </section>
  );

  // الفجر: اللي الطالب سجّله الصبح في مبادرة الفجر بنقاطه، والمعلم يأكد أو يغيّر الرقم
  const fajrPlace = fajr?.place ? FAJR_PLACE_LABELS[fajr.place] : '';
  const fajrSuggested = fajr && fajr.status !== 'rejected' ? fajr.points ?? 0 : 0;
  const fajrText = !fajr ? 'ماسجّلش صلاة الفجر النهارده.'
    : fajr.status === 'approved' ? `سجّل إنه صلى الفجر ${fajrPlace}: ${pointsText(fajrAuto)}.`
      : fajr.status === 'rejected' ? 'تسجيل الفجر النهارده اترفض في المراجعة.'
        : `سجّل إنه صلى الفجر ${fajrPlace}، والتوثيق لسه قيد المراجعة. أكّد عشان النقاط تتحسب.`;
  const fajrSection = (
    <section className={edu.section} aria-label="صلاة الفجر">
      <div className={edu.sectionHead}>
        <span>صلاة الفجر</span>
        <strong>{fajrPoints} من 10</strong>
      </div>
      <p className={edu.inlineHint}>{fajrText}</p>
      <div className={edu.row}>
        <MistakesStepper label="نقاط الفجر" value={fajrPoints} max={10} onChange={(value) => set({ fajr: value })} />
        {draft.fajr === null ? fajrSuggested > 0 && (
          <button type="button" className={admin.secondaryButton} onClick={() => set({ fajr: fajrSuggested })}><Check size={16} aria-hidden="true" />تأكيد {pointsText(fajrSuggested)}</button>
        ) : (
          <>
            <span className={s.fajrOk}><Check size={15} aria-hidden="true" />أكّدتها</span>
            <button type="button" className={s.toggleLink} onClick={() => set({ fajr: null })}>إلغاء التأكيد</button>
          </>
        )}
      </div>
    </section>
  );

  const setCheck = (item, status) => set({
    checks: { ...draft.checks, [item._id]: status || 'pending' },
    awards: { ...draft.awards, [item._id]: status === 'done' ? item.points || 0 : status === 'partial' ? Math.floor((item.points || 0) / 2) : 0 },
  });

  const homeworkSection = (type, onKey, valueKey) => (
    <div className={edu.section}>
      <div className={edu.sectionHead}>
        <span>المطلوب: {HOMEWORK_TYPES[type]}</span>
        <button type="button" className={s.toggleLink} aria-pressed={plan[onKey]} onClick={() => toggleHw(type, onKey, valueKey)}>
          {plan[onKey] ? <><X size={15} aria-hidden="true" />إلغاء</> : <><Plus size={15} aria-hidden="true" />إضافة</>}
        </button>
      </div>
      {plan[onKey] && (
        <>
          <PortionInput label={`المطلوب: ${HOMEWORK_TYPES[type]}`} value={plan[valueKey]?.portion} allowSpan={type === 'far_review'} allowMore={type !== 'memorization'}
            onChange={(portion) => setHw(valueKey, { ...plan[valueKey], portion })} />
          <label className={edu.fieldLabel}>
            موعد التسميع
            <input className={edu.input} type="date" min={sessionDay} max={maxDue} value={plan[valueKey]?.dueDay ?? defaultDueDay}
              onChange={(event) => setHw(valueKey, { ...plan[valueKey], dueDay: event.target.value })} />
          </label>
        </>
      )}
    </div>
  );

  const form = (
    <div className={s.recBody}>
      {restored && dirty && <p className={edu.inlineHint} role="status">تم استرجاع مسودة غير محفوظة لهذا الطالب.</p>}
      <div className={edu.fieldLabel}>
        الحضور
        <ChoiceGroup label={`حضور ${row.student.fullName}`} options={TEACHER_ATTENDANCE_OPTIONS} tones={ATTENDANCE_TONES} value={teacherAttendance(draft.attendance)}
          onChange={(value) => set({ attendance: value })} compact />
      </div>

      {practicalChecks.length > 0 && attended && (
        <section className={edu.section}>
          <div className={edu.sectionHead}><span>الواجب العملي السابق</span></div>
          {practicalChecks.map((item) => (
            <div key={item._id} className={s.hwCheck}>
              <p>{item.description || homeworkText(item)} <small>· موعده {formatDay(item.dueDay, { weekday: false })}{item.points ? ` · عليه ${bonusText(item.points)}` : ''}{item.selfDoneAt ? ' · البيت قال إنه خلص' : ''}</small></p>
              <ChoiceGroup label="حالة الواجب" options={CHECK_OPTIONS} tones={CHECK_TONES} compact allowClear
                value={draft.checks[item._id] === 'pending' ? null : draft.checks[item._id]}
                onChange={(status) => setCheck(item, status)} />
              {['done', 'partial'].includes(draft.checks[item._id]) && (
                <div className={edu.row}>
                  <span className={edu.inlineHint}>نقاط بونص</span>
                  <MistakesStepper label="نقاط بونص للواجب" value={draft.awards[item._id]} max={10} onChange={(points) => set({ awards: { ...draft.awards, [item._id]: points } })} />
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {attended ? (
        <>
          {fajrSection}
          {portionSection('memorization', 'الحفظ الجديد', 'memOn', row.suggestions.memorization ? `المقترح: ${formatPortion(row.suggestions.memorization)}` : null)}
          {portionSection('review', 'المراجعة القريبة', 'revOn', row.suggestions.review ? `المقترح: ${formatPortion(row.suggestions.review)}` : null)}
          {portionSection('farReview', 'المراجعة البعيدة', 'farOn', row.suggestions.farReview ? `المقترح: ${formatPortion(row.suggestions.farReview)}` : null)}
          <section className={edu.section}>
            <div className={edu.sectionHead}>
              <span>أخطاء مرتبطة بالآيات (اختياري)</span>
              {!quranOpen && <button type="button" className={s.toggleLink} onClick={() => setQuranOpen(true)}><BookOpen size={15} aria-hidden="true" />فتح المصحف</button>}
            </div>
            {draft.mistakeLog.length ? (
              <div className={s.mistakeChips}>
                {draft.mistakeLog.map((m, i) => (
                  <span key={`${m.surah}-${m.ayah}-${i}`} className={m.kind === 'tajweed' ? s.chipTajweed : s.chipHifz}>
                    {MISTAKE_KINDS[m.kind]} · {surahName(m.surah)} {m.ayah}{m.note ? ` · ${m.note}` : ''}
                    <button type="button" aria-label="حذف الخطأ" onClick={() => set({ mistakeLog: draft.mistakeLog.filter((_, j) => j !== i) })}><X size={13} /></button>
                  </span>
                ))}
              </div>
            ) : <p className={edu.inlineHint}>افتح المصحف واضغط على الآية لتسجيل خطأ حفظ أو تجويد عليها.</p>}
          </section>
          {leftovers.length > 0 && (
            <details>
              <summary className={s.toggleLink}>مطلوب قديم لسه من غير متابعة ({leftovers.length})</summary>
              {leftovers.map((item) => (
                <div key={item._id} className={s.hwCheck}>
                  <p>{homeworkText(item)} <small>· موعده {formatDay(item.dueDay, { weekday: false })}</small></p>
                  <ChoiceGroup label="حالة المطلوب" options={CHECK_OPTIONS} tones={CHECK_TONES} compact allowClear
                    value={draft.checks[item._id] === 'pending' ? null : draft.checks[item._id]}
                    onChange={(status) => set({ checks: { ...draft.checks, [item._id]: status || 'pending' } })} />
                </div>
              ))}
            </details>
          )}
          {dailySection}
          <div className={edu.fieldLabel}>
            التقييم العام للجلسة (اختياري)
            <ChoiceGroup label="التقييم العام" options={GRADE_OPTIONS} tones={GRADE_TONES} value={draft.overallGrade}
              onChange={(value) => set({ overallGrade: value })} compact allowClear />
          </div>
        </>
      ) : (
        <p className={edu.inlineHint}>{draft.attendance ? 'الطالب غائب: لا يُسجَّل له تسميع في هذه الجلسة، لكن اكتب له المطلوب للحلقة القادمة عشان ولي الأمر يتابع معاه.' : 'اختر حالة الحضور أولًا.'}</p>
      )}

      {draft.attendance && (
        <>
          <h4 className={s.nextHead}>المطلوب للحلقة القادمة</h4>
          {homeworkSection('memorization', 'hwMemOn', 'hwMem')}
          {homeworkSection('review', 'hwRevOn', 'hwRev')}
          {homeworkSection('far_review', 'hwFarOn', 'hwFar')}
          <h4 className={s.nextHead}>الواجب العملي</h4>
          <PracticalHomework items={practicalList} onChange={setPractical} defaultDueDay={defaultDueDay} minDay={sessionDay} maxDay={maxDue} />
        </>
      )}

      {attended && (
        <label className={s.shareCheck}>
          <input type="checkbox" checked={draft.shareReport} onChange={(event) => set({ shareReport: event.target.checked })} />
          ابعت التقرير كامل (من 50) لولي الأمر
        </label>
      )}
      <label className={edu.fieldLabel}>
        {draft.shareReport ? 'رسالة تحفيزية لولي الأمر (تظهر مع التقرير)' : 'ملاحظة لولي الأمر (تظهر له بعد إنهاء الجلسة)'}
        <textarea className={edu.textarea} value={draft.parentNote} maxLength={500} rows={2}
          onChange={(event) => set({ parentNote: event.target.value })} />
      </label>
      {draft.showInternal ? (
        <label className={`${edu.fieldLabel} ${edu.section} ${edu.internal}`}>
          ملاحظة داخلية — لا تظهر لولي الأمر
          <textarea className={edu.textarea} value={draft.teacherNotes} maxLength={1000} rows={2}
            onChange={(event) => set({ teacherNotes: event.target.value })} />
        </label>
      ) : (
        <button type="button" className={s.toggleLink} onClick={() => set({ showInternal: true })}>
          <Plus size={15} aria-hidden="true" />ملاحظة داخلية (للمعلم والإدارة فقط)
        </button>
      )}

      {error && <p className={admin.formError} role="alert">{error}</p>}
      <div className={s.editorActions}>
        <button type="button" className={admin.secondaryButton} onClick={onCancel} disabled={saving}>إغلاق</button>
        <button type="button" className={admin.secondaryButton} onClick={() => submit(false)} disabled={saving}>
          <Check size={16} aria-hidden="true" />حفظ
        </button>
        <button type="button" className={admin.primaryButton} onClick={() => submit(true)} disabled={saving}>
          {saving ? 'جاري الحفظ...' : 'حفظ والطالب التالي'}
        </button>
      </div>
    </div>
  );

  // الشاشات الواسعة: المصحف بجانب النموذج. الموبايل: نافذة فوق النموذج (النموذج يبقى محمّلًا فلا تضيع المدخلات)
  if (!quranOpen) return form;
  if (wide) return <div className={s.recSplit}>{form}{quranPanel}</div>;
  return (
    <>
      {form}
      <Modal title="المصحف" onClose={() => setQuranOpen(false)}>{quranPanel}</Modal>
    </>
  );
}
