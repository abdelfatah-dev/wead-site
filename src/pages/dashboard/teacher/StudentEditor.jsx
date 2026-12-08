import { useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import ChoiceGroup from '../../../components/edu/ChoiceGroup.jsx';
import PortionInput from '../../../components/edu/PortionInput.jsx';
import MistakesStepper from '../../../components/edu/MistakesStepper.jsx';
import { continuationOf, formatPortion, portionError } from '../../../utils/quran.js';
import {
  ATTENDANCE_OPTIONS, ATTENDANCE_TONES, ATTENDED, GRADES, GRADE_LABELS, GRADE_TONES, HOMEWORK_TYPES, homeworkText, formatDay, addDays,
} from '../../../utils/education.js';
import edu from '../../../components/edu/edu.module.css';
import admin from '../AdminDirectoryPage.module.css';
import s from './teacher.module.css';

const GRADE_OPTIONS = GRADES.map((key) => [key, GRADE_LABELS[key]]);
const CHECK_OPTIONS = [['done', 'أنجزه'], ['partial', 'جزئيًا'], ['not_done', 'لم ينجزه']];
const CHECK_TONES = { done: 'success', partial: 'warning', not_done: 'danger' };

const stripPortion = (p) => (p?.surah ? { surah: Number(p.surah), fromAyah: Number(p.fromAyah), toAyah: Number(p.toAyah || p.fromAyah) } : null);

// الحالة الابتدائية للمحرر من السجل الحالي، مع الاقتراحات كقيمة جاهزة (لا تُحفظ إلا بتفعيل القسم)
function initialDraft(row, attendance, defaultDueDay) {
  const record = row.record || {};
  const assigned = (type) => row.assignedHomework.find((item) => item.type === type);
  const hwMem = assigned('memorization');
  const hwRev = assigned('review');
  const hwOther = assigned('other');
  return {
    attendance: attendance || record.attendance || null,
    memOn: Boolean(record.memorization?.surah),
    memorization: record.memorization?.surah ? { ...record.memorization } : (row.suggestions.memorization ? { ...row.suggestions.memorization } : null),
    revOn: Boolean(record.review?.surah),
    review: record.review?.surah ? { ...record.review } : (row.suggestions.review ? { ...row.suggestions.review } : null),
    overallGrade: record.overallGrade || null,
    parentNote: record.parentNote || '',
    teacherNotes: record.teacherNotes || '',
    showInternal: Boolean(record.teacherNotes),
    hwMemOn: Boolean(hwMem),
    hwMem: hwMem ? { portion: hwMem.portion, description: hwMem.description || '', dueDay: hwMem.dueDay } : null,
    hwRevOn: Boolean(hwRev),
    hwRev: hwRev ? { portion: hwRev.portion, description: hwRev.description || '', dueDay: hwRev.dueDay } : { portion: null, description: '', dueDay: defaultDueDay },
    hwOtherOn: Boolean(hwOther),
    hwOther: hwOther ? { description: hwOther.description || '', dueDay: hwOther.dueDay } : { description: '', dueDay: defaultDueDay },
    checks: Object.fromEntries(row.homeworkToCheck.map((item) => [item._id, item.status])),
  };
}

// محرر متابعة طالب واحد داخل الجلسة
export default function StudentEditor({ row, attendance, sessionDay, defaultDueDay, onSave, onSaveNext, onCancel, saving }) {
  const [draft, setDraft] = useState(() => initialDraft(row, attendance, defaultDueDay));
  const [error, setError] = useState('');
  const set = (patch) => { setDraft((current) => ({ ...current, ...patch })); setError(''); };
  const attended = ATTENDED.includes(draft.attendance);
  const maxDue = addDays(sessionDay, 60);

  // اقتراح واجب الحفظ: ما بعد حفظ اليوم (أو ما بعد الاقتراح)
  const suggestedNext = useMemo(
    () => continuationOf(stripPortion(draft.memOn ? draft.memorization : null) || row.suggestions.memorization || row.lastMemorization),
    [draft.memOn, draft.memorization, row.suggestions.memorization, row.lastMemorization],
  );

  const toggleHwMem = () => {
    if (draft.hwMemOn) return set({ hwMemOn: false });
    return set({ hwMemOn: true, hwMem: draft.hwMem || { portion: suggestedNext, description: '', dueDay: defaultDueDay } });
  };

  const buildBody = () => {
    if (!draft.attendance) throw new Error('اختر حالة حضور الطالب أولًا.');
    const record = row.record || {};
    const body = { attendance: draft.attendance };
    const portion = (on, value, existing, label) => {
      if (on && attended) {
        if (!value?.surah) throw new Error(`اختر سورة ${label}.`);
        const message = portionError(value, label);
        if (message) throw new Error(message);
        return { ...stripPortion(value), ...(value.grade ? { grade: value.grade } : {}), ...(Number.isInteger(value.mistakes) ? { mistakes: value.mistakes } : {}) };
      }
      return existing?.surah ? null : undefined;
    };
    body.memorization = portion(draft.memOn, draft.memorization, record.memorization, 'الحفظ الجديد');
    body.review = portion(draft.revOn, draft.review, record.review, 'المراجعة');
    body.overallGrade = draft.overallGrade ?? (record.overallGrade ? null : undefined);
    body.parentNote = draft.parentNote.trim() || (record.parentNote ? null : undefined);
    body.teacherNotes = draft.teacherNotes.trim() || (record.teacherNotes ? null : undefined);

    const homework = [];
    if (draft.hwMemOn) {
      const message = draft.hwMem?.portion?.surah ? portionError(draft.hwMem.portion, 'واجب الحفظ') : null;
      if (message) throw new Error(message);
      if (!draft.hwMem?.portion?.surah && !draft.hwMem?.description?.trim()) throw new Error('حدد مقطع واجب الحفظ.');
      homework.push({ type: 'memorization', portion: stripPortion(draft.hwMem.portion), description: draft.hwMem.description?.trim() || undefined, dueDay: draft.hwMem.dueDay });
    }
    if (draft.hwRevOn) {
      const message = draft.hwRev?.portion?.surah ? portionError(draft.hwRev.portion, 'واجب المراجعة') : null;
      if (message) throw new Error(message);
      if (!draft.hwRev?.portion?.surah && !draft.hwRev?.description?.trim()) throw new Error('حدد مقطع واجب المراجعة أو اكتب وصفه.');
      homework.push({ type: 'review', portion: stripPortion(draft.hwRev.portion), description: draft.hwRev.description?.trim() || undefined, dueDay: draft.hwRev.dueDay });
    }
    if (draft.hwOtherOn) {
      if (!draft.hwOther.description.trim()) throw new Error('اكتب وصف الواجب.');
      homework.push({ type: 'other', description: draft.hwOther.description.trim(), dueDay: draft.hwOther.dueDay });
    }
    body.homework = homework;

    const checks = row.homeworkToCheck
      .filter((item) => draft.checks[item._id] !== item.status)
      .map((item) => ({ id: item._id, status: draft.checks[item._id] || 'pending' }));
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
    } catch (err) {
      // المدخلات تبقى كما هي لتصحيح الخطأ فقط
      setError(err.message);
    }
  };

  const portionSection = (key, label, onKey, hint) => (
    <section className={edu.section}>
      <div className={edu.sectionHead}>
        <span>{label}</span>
        <button type="button" className={s.toggleLink} aria-pressed={draft[onKey]} onClick={() => set({ [onKey]: !draft[onKey] })}>
          {draft[onKey] ? <><X size={15} aria-hidden="true" />إلغاء</> : <><Plus size={15} aria-hidden="true" />سمّع {label}</>}
        </button>
      </div>
      {draft[onKey] ? (
        <>
          <PortionInput label={label} value={draft[key]} onChange={(value) => set({ [key]: value ? { ...draft[key], ...value } : null })} />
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

  const homeworkSection = (type, onKey, valueKey, withPortion) => (
    <div className={edu.section}>
      <div className={edu.sectionHead}>
        <span>واجب {HOMEWORK_TYPES[type]}</span>
        <button type="button" className={s.toggleLink} aria-pressed={draft[onKey]}
          onClick={type === 'memorization' ? toggleHwMem : () => set({ [onKey]: !draft[onKey] })}>
          {draft[onKey] ? <><X size={15} aria-hidden="true" />إلغاء</> : <><Plus size={15} aria-hidden="true" />إضافة</>}
        </button>
      </div>
      {draft[onKey] && (
        <>
          {withPortion && (
            <PortionInput label={`واجب ${HOMEWORK_TYPES[type]}`} value={draft[valueKey]?.portion}
              onChange={(portion) => set({ [valueKey]: { ...draft[valueKey], portion } })} />
          )}
          <label className={edu.fieldLabel}>
            {withPortion ? 'توضيح (اختياري)' : 'وصف الواجب'}
            <input className={edu.input} value={draft[valueKey]?.description ?? ''} maxLength={300}
              onChange={(event) => set({ [valueKey]: { ...draft[valueKey], description: event.target.value } })} />
          </label>
          <label className={edu.fieldLabel}>
            موعد التسميع
            <input className={edu.input} type="date" min={sessionDay} max={maxDue} value={draft[valueKey]?.dueDay ?? defaultDueDay}
              onChange={(event) => set({ [valueKey]: { ...draft[valueKey], dueDay: event.target.value } })} />
          </label>
        </>
      )}
    </div>
  );

  return (
    <div className={s.recBody}>
      <div className={edu.fieldLabel}>
        الحضور
        <ChoiceGroup label={`حضور ${row.student.fullName}`} options={ATTENDANCE_OPTIONS} tones={ATTENDANCE_TONES} value={draft.attendance}
          onChange={(value) => set({ attendance: value })} compact />
      </div>

      {row.homeworkToCheck.length > 0 && attended && (
        <section className={edu.section}>
          <div className={edu.sectionHead}><span>متابعة الواجب السابق</span></div>
          {row.homeworkToCheck.map((item) => (
            <div key={item._id} className={s.hwCheck}>
              <p>{homeworkText(item)} <small>· موعده {formatDay(item.dueDay, { weekday: false })}</small></p>
              <ChoiceGroup label="حالة الواجب" options={CHECK_OPTIONS} tones={CHECK_TONES} compact allowClear
                value={draft.checks[item._id] === 'pending' ? null : draft.checks[item._id]}
                onChange={(status) => set({ checks: { ...draft.checks, [item._id]: status || 'pending' } })} />
            </div>
          ))}
        </section>
      )}

      {attended ? (
        <>
          {portionSection('memorization', 'الحفظ الجديد', 'memOn', row.suggestions.memorization ? `المقترح: ${formatPortion(row.suggestions.memorization)}` : null)}
          {portionSection('review', 'المراجعة', 'revOn', row.suggestions.review ? `المقترح: ${formatPortion(row.suggestions.review)}` : null)}
          <div className={edu.fieldLabel}>
            التقييم العام للجلسة (اختياري)
            <ChoiceGroup label="التقييم العام" options={GRADE_OPTIONS} tones={GRADE_TONES} value={draft.overallGrade}
              onChange={(value) => set({ overallGrade: value })} compact allowClear />
          </div>
          {homeworkSection('memorization', 'hwMemOn', 'hwMem', true)}
          {homeworkSection('review', 'hwRevOn', 'hwRev', true)}
          {homeworkSection('other', 'hwOtherOn', 'hwOther', false)}
        </>
      ) : (
        <p className={edu.inlineHint}>{draft.attendance ? 'الطالب غائب: لا يُسجَّل له تسميع في هذه الجلسة.' : 'اختر حالة الحضور أولًا.'}</p>
      )}

      <label className={edu.fieldLabel}>
        ملاحظة لولي الأمر (تظهر له بعد إنهاء الجلسة)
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
}
