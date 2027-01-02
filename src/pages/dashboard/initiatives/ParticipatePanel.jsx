import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Clock, FileCheck2, Info, Lock, Mic, ShieldCheck } from 'lucide-react';
import Card from '../../../components/dashboard/Card.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import {
  setInitiativeConsent, startInitiativeAttempt, submitInitiativeEntry, uploadInitiativeProof,
} from '../../../services/initiativesApi.js';
import { AudioCapture, CameraCapture } from './ProofCapture.jsx';
import ChoiceGroup from '../../../components/edu/ChoiceGroup.jsx';
import { FAJR_PLACE_LABELS, FAJR_PLACE_OPTIONS } from '../../../utils/education.js';
import { ENTRY_STATUS, HONEST_NOTE, METHOD_LABELS, countdownText, dayText, windowMessage } from './labels.js';
import admin from '../AdminDirectoryPage.module.css';
import s from './initiatives.module.css';
import { firstName } from '../../../utils/names.js';

const METHOD_ICONS = { photo: Camera, audio: Mic, declaration: FileCheck2 };
const METHOD_HINTS = { photo: 'صورة مباشرة من كاميرا الجهاز', audio: 'تسجيل قصير بصوتك', declaration: 'لمن لا يملك كاميرا أو ميكروفون أو لا يرغب في التصوير' };

// عدّاد حتى إغلاق التسجيل بوقت الخادم (فرق الساعة محسوب عند التحميل)
function Countdown({ until, offset, onEnd }) {
  const [left, setLeft] = useState(null);
  const endRef = useRef(onEnd);
  useEffect(() => { endRef.current = onEnd; });
  useEffect(() => {
    let fired = false;
    const tick = () => {
      const ms = Date.parse(until) - (Date.now() + offset);
      setLeft(ms);
      if (ms <= 0 && !fired) { fired = true; clearInterval(timer); endRef.current?.(); }
    };
    const timer = setInterval(tick, 1000);
    const first = setTimeout(tick, 0);
    return () => { clearInterval(timer); clearTimeout(first); };
  }, [until, offset]);
  if (left === null) return null;
  return <span className={s.countdown}><Clock size={15} aria-hidden="true" />يغلق التسجيل خلال {countdownText(left)}</span>;
}

function ConsentForm({ initiative, mine, studentId, onSaved }) {
  const { toast } = useDialogs();
  const [participate, setParticipate] = useState(mine.consent.participate || !initiative.requireConsent);
  const [media, setMedia] = useState(mine.consent.media);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await setInitiativeConsent(initiative.id, { student: studentId, participate, media: participate && media });
      toast('تم حفظ الموافقة');
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className={s.stack}>
      <p>قبل مشاركة {firstName(mine.student.name)} نحتاج موافقتك:</p>
      <label className={s.check}>
        <input type="checkbox" checked={participate} onChange={(e) => setParticipate(e.target.checked)} />
        <span>أوافق على مشاركة ابني في المبادرة وظهوره في الترتيب الداخلي {initiative.leaderboard?.shortNames !== false ? 'باسم مختصر' : ''} (داخل المنصة فقط، وليس للعامة).</span>
      </label>
      <label className={s.check}>
        <input type="checkbox" checked={media && participate} disabled={!participate} onChange={(e) => setMedia(e.target.checked)} />
        <span>أوافق على رفع صورة أو تسجيل صوتي للمشاركة، يراه المراجعون المخولون فقط ويُحذف بعد {initiative.mediaRetentionDays || 14} يومًا تقريبًا. بدون هذه الموافقة تتم المشاركة بالتأكيد الكتابي.</span>
      </label>
      <div className={s.actions}>
        <button type="button" className={admin.primaryButton} onClick={save} disabled={saving}><ShieldCheck size={16} aria-hidden="true" />{saving ? 'جاري الحفظ…' : 'حفظ الموافقة'}</button>
      </div>
    </div>
  );
}

// معالج المشاركة: الموافقة ← اختيار الوسيلة ← الالتقاط ← الإرسال
export default function ParticipatePanel({ initiative, mine, studentId, role, offset, onChanged }) {
  const { toast } = useDialogs();
  const [attempt, setAttempt] = useState(null);
  const [method, setMethod] = useState(null);
  const [proof, setProof] = useState(null);
  const [declared, setDeclared] = useState(false);
  // مبادرة الفجر: أين صلّى (أساس درجة الفجر في تقييم الحلقة)
  const [prayerPlace, setPrayerPlace] = useState(null);
  const isFajr = initiative.preset === 'fajr';
  const [busy, setBusy] = useState(false);
  const [editConsent, setEditConsent] = useState(false);
  const state = mine.windowState;
  const consentMissing = initiative.requireConsent && !mine.consent.participate;

  const reset = () => { setAttempt(null); setMethod(null); setProof(null); setDeclared(false); setPrayerPlace(null); };

  const choose = async (value) => {
    setBusy(true);
    try {
      const data = await startInitiativeAttempt(initiative.id, role === 'parent' ? studentId : undefined);
      setAttempt(data);
      setMethod(value);
    } catch (err) {
      toast(err.message, 'error');
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (isFajr && !prayerPlace) { toast('اختر أين صليت الفجر أولًا', 'warning'); return; }
    if (method === 'declaration' && !declared) { toast('ضع علامة على خانة التأكيد أولًا', 'warning'); return; }
    if (method !== 'declaration' && !proof) { toast(method === 'photo' ? 'التقط الصورة أولًا' : 'سجّل المقطع أولًا', 'warning'); return; }
    setBusy(true);
    try {
      if (method !== 'declaration') await uploadInitiativeProof(initiative.id, attempt, proof.blob, proof.hash);
      const result = await submitInitiativeEntry(initiative.id, {
        attemptId: attempt.attemptId, nonce: attempt.nonce, method, ...(method === 'declaration' ? { declaration: true } : {}),
        ...(isFajr ? { prayerPlace } : {}),
      });
      toast(result.message || 'تم تسجيل المشاركة');
      reset();
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
      if (['ATTEMPT_EXPIRED', 'ATTEMPT_USED', 'ALREADY_SUBMITTED', 'WINDOW_CLOSED'].includes(err.code)) { reset(); onChanged(); }
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (role === 'parent' && (consentMissing || editConsent)) {
    body = <ConsentForm initiative={initiative} mine={mine} studentId={studentId} onSaved={() => { setEditConsent(false); onChanged(); }} />;
  } else if (consentMissing) {
    body = <div className={s.state}><Lock size={30} aria-hidden="true" /><strong>تحتاج موافقة ولي الأمر</strong><p>اطلب من ولي أمرك الموافقة على مشاركتك من حسابه في المنصة، ثم ارجع لتسجيل مشاركتك.</p></div>;
  } else if (role === 'parent' && !mine.canProxy) {
    body = <div className={s.state}><Info size={30} aria-hidden="true" /><strong>المشاركة من حساب الطالب</strong><p>هذه المبادرة لا تسمح بالمشاركة نيابة عن الابن. يشارك ابنك من حسابه الخاص.</p></div>;
  } else if (mine.today) {
    const [label, tone] = ENTRY_STATUS[mine.today.status] || [];
    body = (
      <div className={`${s.state} ${s.stateDone}`}>
        <CheckCircle2 size={34} aria-hidden="true" />
        <strong>تم تسجيل مشاركة اليوم</strong>
        <p>{METHOD_LABELS[mine.today.method]}{mine.today.prayerPlace ? ` · ${FAJR_PLACE_LABELS[mine.today.prayerPlace]}` : ''} · <Badge tone={tone}>{label}</Badge></p>
        <p>بارك الله فيك. موعدنا غدًا بإذن الله.</p>
      </div>
    );
  } else if (!state.open) {
    body = <div className={s.state}><Clock size={30} aria-hidden="true" /><strong>التسجيل غير متاح الآن</strong><p>{windowMessage(state)}</p></div>;
  } else if (!attempt) {
    body = (
      <div className={s.stack}>
        <div className={`${s.row} ${s.between}`}>
          <strong>كيف تحب أن تسجل مشاركة اليوم؟</strong>
          {state.closesAtInstant && <Countdown until={state.closesAtInstant} offset={offset} onEnd={onChanged} />}
        </div>
        <div className={s.methods}>
          {initiative.methods.map((key) => {
            const Icon = METHOD_ICONS[key];
            const blocked = key !== 'declaration' && !mine.consent.media;
            return (
              <button key={key} type="button" className={s.method} onClick={() => choose(key)} disabled={busy || blocked}>
                <Icon size={26} aria-hidden="true" />
                {METHOD_LABELS[key]}
                <small>{blocked ? 'تحتاج موافقة ولي الأمر على الوسائط' : METHOD_HINTS[key]}</small>
              </button>
            );
          })}
        </div>
      </div>
    );
  } else {
    body = (
      <div className={s.stack}>
        <div className={`${s.row} ${s.between}`}>
          <span>رمز هذه المحاولة: <span className={s.code}>{attempt.code}</span></span>
          <Countdown until={attempt.expiresAt} offset={offset} onEnd={() => { reset(); toast('انتهت صلاحية المحاولة. ابدأ من جديد', 'warning'); }} />
        </div>
        {isFajr && (
          <div className={s.stack}>
            <strong>{role === 'parent' ? `أين صلّى ${firstName(mine.student.name)} الفجر؟` : 'أين صليت الفجر؟'}</strong>
            <ChoiceGroup label="مكان صلاة الفجر" options={FAJR_PLACE_OPTIONS} value={prayerPlace} onChange={setPrayerPlace} disabled={busy} />
          </div>
        )}
        {method === 'photo' && <CameraCapture code={attempt.code} serverOffset={offset} timeZone={initiative.timezone} onReady={setProof} disabled={busy} />}
        {method === 'audio' && <AudioCapture code={attempt.code} onReady={setProof} disabled={busy} />}
        {method === 'declaration' && (
          <label className={s.check}>
            <input type="checkbox" checked={declared} onChange={(e) => setDeclared(e.target.checked)} />
            <span>{role === 'parent' ? `أؤكد أن ${firstName(mine.student.name)} أدّى صلاة الفجر اليوم.` : 'أؤكد أنني أدّيت صلاة الفجر اليوم.'}</span>
          </label>
        )}
        <div className={s.actions}>
          <button type="button" className={admin.secondaryButton} onClick={reset} disabled={busy}>رجوع</button>
          <button type="button" className={admin.primaryButton} onClick={submit} disabled={busy}>{busy ? 'جاري الإرسال…' : 'إرسال المشاركة'}</button>
        </div>
      </div>
    );
  }

  return (
    <Card title={`مشاركة اليوم — ${dayText(state.day)}`} action={role === 'parent' && !consentMissing && !editConsent
      ? <button type="button" className={admin.linkButton} onClick={() => setEditConsent(true)}>الموافقات</button> : null}>
      <div className={s.stack}>
        {body}
        <p className={s.note}><Info size={15} aria-hidden="true" />{HONEST_NOTE}</p>
      </div>
    </Card>
  );
}

export function HistoryPanel({ mine }) {
  return (
    <Card title={`سجل مشاركة ${firstName(mine.student.name)}`}>
      <div className={s.stack}>
        <div className={s.stats}>
          <div className={s.stat}><strong>{mine.points}</strong><span>النقاط</span></div>
          <div className={s.stat}><strong>{mine.currentStreak}</strong><span>أيام متتالية الآن</span></div>
          <div className={s.stat}><strong>{mine.longestStreak}</strong><span>أطول استمرارية</span></div>
        </div>
        {mine.history.length ? (
          <ul className={s.list}>
            {mine.history.map((item) => {
              const [label, tone] = ENTRY_STATUS[item.status] || [];
              return (
                <li key={item.day} className={s.item}>
                  <div>
                    <strong>{dayText(item.day)}</strong>
                    <small>{METHOD_LABELS[item.method]}{item.prayerPlace ? ` · ${FAJR_PLACE_LABELS[item.prayerPlace]}` : ''}{item.submittedRole === 'parent' ? ' · سجّلها ولي الأمر' : ''}{item.reason ? ` · السبب: ${item.reason}` : ''}</small>
                  </div>
                  <Badge tone={tone}>{label}</Badge>
                </li>
              );
            })}
          </ul>
        ) : <EmptyState>لا توجد مشاركات مسجلة بعد. ابدأ اليوم!</EmptyState>}
      </div>
    </Card>
  );
}
