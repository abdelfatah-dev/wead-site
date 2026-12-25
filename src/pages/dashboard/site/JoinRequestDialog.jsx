import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, CheckCircle2, MessageCircle, Phone, UserCheck, X } from 'lucide-react';
import Modal from '../../../components/dashboard/Modal.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Loader from '../../../components/ui/Loader.jsx';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { hasPermission } from '../../../services/api.js';
import { enrollJoinRequest, getJoinPlacement, updateJoinRequest } from '../../../services/siteApi.js';
import { ageText, digits, waLink } from '../../public/publicFormat.js';
import { scheduleText } from '../../../utils/education.js';
import { CredentialsNotice } from '../admin/shared.jsx';
import { JOIN_STATUS, dateTime } from './joinLabels.js';
import s from './site.module.css';
import j from './join.module.css';

const DELIVERY = { in_person: 'حضوري', online: 'أونلاين', hybrid: 'حضوري وأونلاين', any: 'الاثنان مناسبان' };
const TIME = { morning: 'صباحًا', afternoon: 'بعد الظهر', evening: 'مساءً', any: 'أي وقت' };
const STEPS = [['new', 'وصل الطلب'], ['contacted', 'تم التواصل'], ['under_review', 'المراجعة'], ['accepted', 'القبول']];
const when = scheduleText;

function Steps({ status }) {
  const at = STEPS.findIndex(([k]) => k === status);
  return <ol className={j.steps} aria-label="مراحل الطلب">{STEPS.map(([key, label], i) => <li key={key} className={i < at || status === 'accepted' ? j.stepDone : i === at ? j.stepNow : ''} aria-current={i === at ? 'step' : undefined}><i>{i < at || status === 'accepted' ? <Check size={14} aria-hidden="true" /> : i + 1}</i><span>{label}</span></li>)}</ol>;
}

function TargetCard({ x, on, onPick }) {
  return (
    <button type="button" className={`${j.target} ${on ? j.targetOn : ''}`} aria-pressed={on} disabled={x.full} onClick={onPick}>
      <span className={j.targetTop}><strong>{x.name}</strong><span>{x.full ? 'مكتملة' : x.capacity ? `${x.count} من ${x.capacity}` : `${x.count} طالب`}</span></span>
      <small>{[x.program?.name, x.teacher && `المعلم: ${x.teacher}`].filter(Boolean).join(' · ') || 'بدون معلم'}</small>
      <small>{when(x)}</small>
      <span className={x.modeFits ? j.fit : j.unfit}>{DELIVERY[x.deliveryMode]}{x.modeFits ? '' : '، غير ما طلبه ولي الأمر'}</span>
    </button>
  );
}

// شاشة القبول: أين سيكون الطالب؟ + مراجعة البيانات + ربط حساب موجود
function Accept({ item, onBack, onDone }) {
  const { toast, confirm } = useDialogs();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [target, setTarget] = useState('');
  const [others, setOthers] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ studentName: item.studentName, studentAge: item.studentAge || '', gender: item.gender || '', guardianName: item.guardianName, student: '' });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  useEffect(() => {
    let alive = true;
    getJoinPlacement(item._id).then((x) => {
      if (!alive) return;
      setData(x);
      const best = x.targets.find((t) => t.requested && !t.full);
      setTarget(best?._id || '');
      const same = x.children.find((c) => c.sameName);
      if (same) setForm((f) => ({ ...f, student: same._id }));
    }).catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [item._id]);

  if (error) return <><p className={s.error} role="alert">{error}</p><button type="button" className={s.btn} onClick={onBack}>رجوع</button></>;
  if (!data) return <Loader text="جاري تجهيز الحلقات المناسبة" />;
  const picked = data.targets.find((x) => x._id === target);
  const wanted = data.targets.filter((x) => x.requested);
  const rest = data.targets.filter((x) => !x.requested);
  const needs = !form.student && (!form.studentAge || !form.gender);

  const submit = async (extra = {}) => {
    setSaving(true);
    try {
      const result = await enrollJoinRequest(item._id, {
        ...(target === 'later' ? { later: true } : { target, changePath: !picked.requested }),
        ...(form.student ? { student: form.student } : { studentName: form.studentName, studentAge: form.studentAge, gender: form.gender }),
        guardianName: form.guardianName, ...(data.parent ? { parent: data.parent._id } : {}), ...extra,
      });
      toast(result.message || 'تم قبول الطلب');
      onDone(result.data?.request ? result.data : { request: result.data });
    } catch (e) {
      setSaving(false);
      if (e.code === 'ALREADY_IN_HALAQA' && !extra.moveHalaqa) {
        if (await confirm({ title: 'نقل الطالب؟', description: `الطالب مسجل في حلقة أخرى. هل تنقله إلى ${picked.name}؟`, confirmLabel: 'نقل' })) submit({ moveHalaqa: true });
        return;
      }
      toast(e.message, 'error');
    }
  };

  return (
    <div className={s.dialogBody}>
      <button type="button" className={j.back} onClick={onBack}><ArrowRight size={16} aria-hidden="true" />رجوع للطلب</button>
      <section className={j.block}>
        <h3>أين يبدأ الطالب؟</h3>
        <p>طلب ولي الأمر: <strong>{item.program?.name ? `برنامج ${item.program.name}` : 'حلقة تحفيظ'}</strong>، {DELIVERY[item.deliveryPreference] || 'لم يحدد الطريقة'}{TIME[item.preferredTime] && item.preferredTime !== 'any' ? `، ${TIME[item.preferredTime]}` : ''}</p>
        {!wanted.length && <p className={s.hint}>لا توجد {item.program ? 'مجموعات نشطة لهذا البرنامج' : 'حلقات نشطة'} الآن. سجّله وحدد مكانه لاحقًا، أو اختر مكانًا آخر.</p>}
        <div className={j.targets}>
          {wanted.map((x) => <TargetCard key={x._id} x={x} on={target === x._id} onPick={() => setTarget(x._id)} />)}
          <button type="button" className={`${j.target} ${target === 'later' ? j.targetOn : ''}`} aria-pressed={target === 'later'} onClick={() => setTarget('later')}>
            <span className={j.targetTop}><strong>أحدد المكان لاحقًا</strong></span><small>يُنشأ ملف الطالب وحساب ولي الأمر الآن، ويبقى بلا حلقة.</small>
          </button>
        </div>
        {rest.length > 0 && (others ? (
          <><h4>أماكن أخرى غير المطلوبة</h4><div className={j.targets}>{rest.map((x) => <TargetCard key={x._id} x={x} on={target === x._id} onPick={() => setTarget(x._id)} />)}</div></>
        ) : <button type="button" className={s.btn} onClick={() => setOthers(true)}>عرض أماكن أخرى ({rest.length})</button>)}
      </section>

      <section className={j.block}>
        <h3>بيانات الطالب</h3>
        {data.children.length > 0 && (
          <label className={s.field}><span className={s.label}>لولي الأمر أبناء مسجلون</span>
            <Select value={form.student} onChange={(e) => set({ student: e.target.value })} aria-label="الطالب">
              <option value="">ابن جديد: {form.studentName}</option>
              {data.children.map((c) => <option key={c._id} value={c._id}>{c.fullName}{c.halaqa ? ` (${c.halaqa})` : ''}</option>)}
            </Select>
          </label>
        )}
        {!form.student && (
          <div className={s.formGrid2}>
            <label className={s.field}><span className={s.label}>اسم الطالب</span><input value={form.studentName} maxLength={80} onChange={(e) => set({ studentName: e.target.value })} /></label>
            <label className={s.field}><span className={s.label}>العمر</span><input type="number" min="3" max="80" value={form.studentAge} onChange={(e) => set({ studentAge: e.target.value })} /></label>
            <label className={s.field}><span className={s.label}>النوع</span><Select value={form.gender} onChange={(e) => set({ gender: e.target.value })} aria-label="النوع"><option value="">اختر</option><option value="male">ذكر</option><option value="female">أنثى</option></Select></label>
            {!data.parent && <label className={s.field}><span className={s.label}>صاحب الحساب</span><input value={form.guardianName} maxLength={80} onChange={(e) => set({ guardianName: e.target.value })} /></label>}
          </div>
        )}
      </section>

      <section className={j.summary}>
        <h3>عند القبول</h3>
        <ul>
          <li>{form.student ? 'يُستخدم ملف الطالب الموجود' : 'يُنشأ ملف للطالب في النظام'}.</li>
          <li>{data.parent ? `يُربط بحساب ${data.parent.name} الموجود` : <>يُنشأ حساب متابعة برقم <span dir="ltr">{item.phone}</span> وتظهر لك كلمة سر مؤقتة</>}.</li>
          <li>{target === 'later' ? 'يبقى بلا حلقة حتى تحدد مكانه' : picked ? `ينضم إلى ${picked.name} ويظهر عند معلمها` : 'اختر مكانًا من الأعلى'}.</li>
        </ul>
        {data.phoneConflict && <p className={s.error} role="alert">رقم الهاتف مستخدم لحساب آخر ليس حساب ولي أمر نشط. راجع الرقم مع صاحب الطلب قبل القبول.</p>}
        {needs && <p className={s.error}>أكمل العمر والنوع لإنشاء ملف الطالب.</p>}
      </section>
      <div className={s.actionsEnd}><button type="button" className={s.btnPrimary} disabled={saving || !target || needs || data.phoneConflict} onClick={() => submit()}><UserCheck size={17} aria-hidden="true" />{saving ? 'جاري التسجيل…' : 'قبول وتسجيل الطالب'}</button></div>
    </div>
  );
}

function Done({ result, onClose }) {
  const { request, credentials, student, parent, placement } = result;
  const lines = [
    `السلام عليكم، تم قبول ${student?.fullName || request.studentName} في مركز واعد.`,
    placement && `${placement.name}: ${when(placement)}${placement.location ? `، ${placement.location}` : ''} (${DELIVERY[placement.deliveryMode]})`,
    !placement && 'سنحدد الحلقة ونبلغكم بموعدها قريبًا.',
    credentials && `للمتابعة ادخل على ${window.location.origin}/login\nرقم الدخول: ${credentials.phone}\nكلمة السر المؤقتة: ${credentials.temporaryPassword}`,
  ].filter(Boolean).join('\n');
  return (
    <div className={s.dialogBody}>
      <div className={j.done}><CheckCircle2 size={44} aria-hidden="true" /><h3>{student?.fullName || request.studentName} مسجل الآن في النظام</h3><p>{placement ? `في ${placement.name}، ${when(placement)}` : request.program ? 'في انتظار تحديد مجموعته داخل البرنامج.' : 'بلا حلقة حتى تحدد مكانه من ملفه.'}</p></div>
      {credentials ? <CredentialsNotice credentials={{ ...credentials, name: parent?.name || request.guardianName }} /> : <p className={s.hint}>ولي الأمر عنده حساب بالفعل، ويدخل بكلمة السر الحالية.</p>}
      <div className={s.actionsEnd}>
        {student?._id && hasPermission('student_affairs') && <Link className={s.btn} to={`/dashboard/students/${student._id}`}>ملف الطالب</Link>}
        <a className={s.btnPrimary} href={waLink(request.phone, lines)} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} aria-hidden="true" />إرسال التفاصيل على واتساب</a>
        <button type="button" className={s.btn} onClick={onClose}>تم</button>
      </div>
    </div>
  );
}

export default function JoinRequestDialog({ item: initial, onClose, onChanged }) {
  const { toast } = useDialogs();
  const [item, setItem] = useState(initial);
  const [view, setView] = useState('details'); // details | accept | reject | done
  const [result, setResult] = useState(null);
  const [note, setNote] = useState(initial.internalNote || '');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const open = ['new', 'contacted', 'under_review'].includes(item.status);
  const self = item.applicant === 'self';
  const patch = async (body, done) => {
    setSaving(true);
    try {
      const { data, message } = await updateJoinRequest(item._id, body);
      setItem(data); onChanged(data); toast(done || message); setView('details');
    } catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  // التواصل خطوة فعلية: فتح الاتصال أو واتساب ثم تسجيلها بضغطة
  const greeting = `السلام عليكم، معكم مركز واعد لتعليم القرآن الكريم بخصوص طلب الانضمام رقم ${item.number}${self ? '' : ` للطالب ${item.studentName}`}.`;

  return (
    <Modal title={view === 'accept' ? `قبول الطلب #${item.number}` : `طلب انضمام #${item.number}`} onClose={onClose}>
      {view === 'accept' && <Accept item={item} onBack={() => setView('details')} onDone={(r) => { setItem(r.request); setResult(r); onChanged(r.request); setView('done'); }} />}
      {view === 'done' && <Done result={result} onClose={onClose} />}
      {(view === 'details' || view === 'reject') && (
        <div className={s.dialogBody}>
          {open || item.status === 'accepted' ? <Steps status={item.status} /> : <p><Badge tone={JOIN_STATUS[item.status]?.[1]}>{JOIN_STATUS[item.status]?.[0]}</Badge></p>}
          <dl className={s.details}>
            <div><dt>{self ? 'المتقدم لنفسه' : 'الطالب'}</dt><dd>{item.studentName}{item.studentAge ? `، ${ageText(item.studentAge)}` : ''}{item.gender ? `، ${item.gender === 'male' ? 'ذكر' : 'أنثى'}` : ''}</dd></div>
            {!self && <div><dt>ولي الأمر</dt><dd>{item.guardianName}</dd></div>}
            <div><dt>يريد الانضمام إلى</dt><dd>{item.program?.name ? `برنامج ${item.program.name}` : 'حلقة تحفيظ'}</dd></div>
            <div><dt>طريقة الدراسة</dt><dd>{DELIVERY[item.deliveryPreference] || 'لم يحدد'}</dd></div>
            <div><dt>الوقت المناسب</dt><dd>{TIME[item.preferredTime] || 'لم يحدد'}</dd></div>
            <div><dt>تاريخ الطلب</dt><dd>{dateTime(item.createdAt)}</dd></div>
            {item.memorized && <div className={s.wide}><dt>المحفوظ الحالي</dt><dd>{item.memorized}</dd></div>}
            {item.notes && <div className={s.wide}><dt>ملاحظات</dt><dd>{item.notes}</dd></div>}
          </dl>
          <div className={j.contact}>
            <a className={s.btn} href={`tel:${digits(item.phone)}`}><Phone size={17} aria-hidden="true" /><span dir="ltr">{item.phone}</span></a>
            <a className={s.btn} href={waLink(item.phone, greeting)} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} aria-hidden="true" />واتساب</a>
          </div>

          {view === 'reject' ? (
            <div className={j.reject}>
              <label className={s.field}><span className={s.label}>سبب الرفض (للإدارة فقط)</span><input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="مثال: لا يوجد مكان في هذا العمر حاليًا" /></label>
              <div className={s.actionsEnd}><button type="button" className={s.btn} onClick={() => setView('details')}>تراجع</button><button type="button" className={s.btnDanger} disabled={saving} onClick={() => patch({ status: 'rejected', note: reason }, 'رُفض الطلب')}>رفض الطلب</button></div>
            </div>
          ) : (
            <>
              <label className={s.field}><span className={s.label}>ملاحظة داخلية</span><textarea rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="لا تظهر لولي الأمر" /></label>
              {note !== (item.internalNote || '') && <button type="button" className={`${s.btn} ${j.start}`} disabled={saving} onClick={() => patch({ internalNote: note }, 'حُفظت الملاحظة')}>حفظ الملاحظة</button>}
              {item.history?.length > 0 && (
                <details className={s.history}><summary>سجل الطلب ({item.history.length})</summary>
                  <ul>{item.history.map((x, i) => <li key={i}>{dateTime(x.at)}، {x.byName || 'النظام'}: {JOIN_STATUS[x.to]?.[0] || x.to}{x.note ? ` (${x.note})` : ''}</li>)}</ul>
                </details>
              )}
              <div className={j.actions}>
                {open && <button type="button" className={s.btnPrimary} onClick={() => setView('accept')}><UserCheck size={17} aria-hidden="true" />قبول وتحديد المكان</button>}
                {item.status === 'new' && <button type="button" className={s.btn} disabled={saving} onClick={() => patch({ status: 'contacted' }, 'سُجل التواصل')}><Check size={17} aria-hidden="true" />تم التواصل</button>}
                {item.status === 'contacted' && <button type="button" className={s.btn} disabled={saving} onClick={() => patch({ status: 'under_review' }, 'الطلب قيد المراجعة')}>نقله للمراجعة</button>}
                {open && <button type="button" className={s.btnDanger} onClick={() => setView('reject')}><X size={17} aria-hidden="true" />رفض</button>}
                {item.status === 'rejected' && <><button type="button" className={s.btn} disabled={saving} onClick={() => patch({ status: 'under_review' }, 'أُعيد فتح الطلب')}>إعادة فتح الطلب</button><button type="button" className={s.btn} disabled={saving} onClick={() => patch({ status: 'archived' }, 'أُرشف الطلب')}>أرشفة</button></>}
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
