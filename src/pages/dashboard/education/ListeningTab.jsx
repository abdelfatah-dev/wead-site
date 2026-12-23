import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Ban, Headphones, Info, Plus, RefreshCw, RotateCcw, Send } from 'lucide-react';
import { createListening, getReciters, listListening, updateListening } from '../../../services/educationV2Api.js';
import { getHalaqa } from '../../../services/api.js';
import { useAudioPlayer } from '../../../context/AudioPlayerContext.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import Select from '../../../components/ui/Select.jsx';
import { Btn, ChipToggle, Field, IconButton, Segmented, Sheet, Stepper } from '../../../components/ui/Controls.jsx';
import { SURAHS, ayahCount } from '../../../utils/quran.js';
import { ListeningCard, MoreButton } from './ListeningCard.jsx';
import { Empty, Skeleton } from './shared.jsx';
import { ar, usePaged } from './eduUtils.js';
import s from './EducationV2Page.module.css';
import f from './forms.module.css';

const todayIso = () => new Date().toISOString().slice(0, 10);

// ===== إنشاء واجب (المعلم/المشرف/الإدارة ضمن حلقاتهم — الخادم يفرض النطاق) =====
function NewAssignment({ halaqas, onClose, onCreated }) {
  const { toast } = useDialogs();
  const [halaqa, setHalaqa] = useState(halaqas.length === 1 ? halaqas[0]._id : '');
  const [students, setStudents] = useState(null);
  const [target, setTarget] = useState('all');
  const [picked, setPicked] = useState([]);
  const [reciters, setReciters] = useState(null);
  const [v, setV] = useState({ reciter: 'ar.alafasy', surah: 1, fromAyah: 1, toAyah: 7, repeats: 3, dueAt: '' });
  const [busy, setBusy] = useState(false);
  const count = ayahCount(v.surah);
  const set = (k, x) => setV((d) => ({ ...d, [k]: x }));

  useEffect(() => { getReciters().then(setReciters).catch(() => setReciters([])); }, []);
  useEffect(() => {
    if (!halaqa) return undefined;
    let alive = true;
    getHalaqa(halaqa)
      .then((h) => alive && setStudents((h.students || []).filter((x) => x.active !== false)))
      .catch(() => alive && setStudents([]));
    return () => { alive = false; setStudents(null); setPicked([]); };
  }, [halaqa]);

  const submit = async () => {
    if (!halaqa) { toast('اختر الحلقة', 'error'); return; }
    if (target === 'some' && !picked.length) { toast('اختر طالبًا واحدًا على الأقل', 'error'); return; }
    setBusy(true);
    try {
      const reciter = reciters?.find((r) => r.id === v.reciter) || (v.reciter === 'ar.alafasy' ? { name: 'مشاري العفاسي', style: 'murattal' } : null);
      const rows = await createListening({
        ...(target === 'all' ? { halaqa } : { students: picked }),
        reciter: v.reciter, reciterName: reciter?.name, style: reciter?.style,
        surah: v.surah, fromAyah: v.fromAyah, toAyah: v.toAyah, repeats: v.repeats,
        ...(v.dueAt ? { dueAt: `${v.dueAt}T21:59:00` } : {}),
        idempotencyKey: `ui:${halaqa}:${Date.now()}`,
      });
      toast(`أُسند الواجب إلى ${ar(rows.length)} طالب`);
      onCreated();
    } catch (e) { toast(e.message || 'تعذر إنشاء الواجب', 'error'); setBusy(false); }
  };

  return (
    <Sheet wide title="واجب استماع جديد" subtitle="يظهر للطالب وولي الأمر مع إشعار" onClose={onClose} footer={(
      <>
        <Btn variant="outline" onClick={onClose}>إلغاء</Btn>
        <Btn icon={Send} onClick={submit} disabled={busy || !halaqa}>{busy ? 'جاري الإسناد…' : 'إسناد الواجب'}</Btn>
      </>
    )}>
      <Field label="الحلقة">
        <Select value={halaqa} onChange={(e) => setHalaqa(e.target.value)} aria-label="الحلقة" searchable={halaqas.length > 6}>
          <option value="">اختر الحلقة</option>
          {halaqas.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
        </Select>
      </Field>
      {halaqa && (
        <Field label="الطلاب">
          <Segmented label="المستهدفون" value={target} onChange={setTarget} options={[{ value: 'all', label: `كل الحلقة${students ? ` (${ar(students.length)})` : ''}` }, { value: 'some', label: 'طلاب محددون' }]} />
          {target === 'some' && (students === null ? <Skeleton rows={1} /> : students.length
            ? <ChipToggle label="اختر الطلاب" value={picked} onChange={setPicked} options={students.map((x) => ({ value: x._id, label: x.fullName }))} />
            : <p className={f.muted}>لا يوجد طلاب نشطون في هذه الحلقة.</p>)}
        </Field>
      )}
      <div className={f.fieldGrid}>
        <Field label="القارئ">
          <Select value={v.reciter} onChange={(e) => set('reciter', e.target.value)} aria-label="القارئ" searchable searchPlaceholder="ابحث باسم القارئ…">
            {/* القارئ المختار يبقى متاحًا حتى لو تعذر تحميل القائمة */}
            {!(reciters || []).some((r) => r.id === v.reciter) && <option value={v.reciter}>{v.reciter === 'ar.alafasy' ? 'مشاري العفاسي' : v.reciter}</option>}
            {(reciters || []).map((r) => <option key={r.id} value={r.id}>{r.name}{r.style === 'muallim' ? ' · معلم' : ''}</option>)}
          </Select>
        </Field>
        <Field label="السورة">
          <Select value={v.surah} onChange={(e) => { const n = Number(e.target.value); setV((d) => ({ ...d, surah: n, fromAyah: 1, toAyah: Math.min(ayahCount(n), 10) })); }} aria-label="السورة" searchable searchPlaceholder="ابحث باسم السورة…">
            {SURAHS.map((x, i) => <option key={x[0]} value={i + 1}>{ar(i + 1)}. {x[0]}</option>)}
          </Select>
        </Field>
        <Field label="من الآية"><Stepper label="من الآية" min={1} max={count} value={v.fromAyah} onChange={(x) => setV((d) => ({ ...d, fromAyah: x, toAyah: Math.max(Number(x) || 1, d.toAyah) }))} /></Field>
        <Field label="إلى الآية"><Stepper label="إلى الآية" min={Number(v.fromAyah) || 1} max={count} value={v.toAyah} onChange={(x) => set('toAyah', x)} /></Field>
        <Field label="عدد مرات الاستماع"><Stepper label="عدد مرات الاستماع" min={1} max={100} value={v.repeats} onChange={(x) => set('repeats', x)} /></Field>
        <Field label="الموعد (اختياري)"><input type="date" min={todayIso()} value={v.dueAt} onChange={(e) => set('dueAt', e.target.value)} aria-label="موعد الواجب" /></Field>
      </div>
      <p className={s.note}><Info size={16} aria-hidden="true" />تُحتسب المرة عند الاستماع المتصل للمقطع كاملًا داخل المشغل. هذا تأكيد تشغيل وليس تقييمًا للحفظ أو الفهم.</p>
    </Sheet>
  );
}

export default function ListeningTab({ role, halaqas }) {
  const player = useAudioPlayer();
  const { confirm, toast } = useDialogs();
  const [status, setStatus] = useState('active');
  const [creating, setCreating] = useState(false);
  const fetcher = useCallback((p) => listListening(p), []);
  const params = useMemo(() => ({ status }), [status]);
  const list = usePaged(fetcher, params);
  const canCreate = ['admin', 'teacher', 'supervisor'].includes(role) && halaqas.length > 0;

  const cancel = async (item) => {
    if (!(await confirm({ title: 'إلغاء الواجب؟', description: 'يختفي من قائمة الطالب الجارية ولا يُحتسب له استماع جديد. يمكن إعادته لاحقًا.', confirmLabel: 'إلغاء الواجب' }))) return;
    try { list.replace(await updateListening(item._id, { cancel: true })); toast('أُلغي الواجب'); } catch (e) { toast(e.message || 'تعذر الإلغاء', 'error'); }
  };
  const restore = async (item) => {
    try { list.replace(await updateListening(item._id, { cancel: false })); toast('أُعيد الواجب'); } catch (e) { toast(e.message || 'تعذر الإعادة', 'error'); }
  };

  return (
    <div className={s.stack}>
      <div className={f.listBar}>
        <Segmented label="حالة الواجبات" value={status} onChange={setStatus} options={[
          { value: 'active', label: 'الجارية' }, { value: 'completed', label: 'المكتملة' }, { value: 'cancelled', label: 'الملغاة' }, { value: 'all', label: 'الكل' },
        ]} />
        {canCreate && <Btn icon={Plus} onClick={() => setCreating(true)}>واجب جديد</Btn>}
      </div>
      {list.loading ? <Skeleton /> : list.error ? (
        <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>تعذر تحميل الواجبات</strong><p>{list.error}</p><Btn icon={RefreshCw} onClick={list.reload}>إعادة المحاولة</Btn></div>
      ) : list.items.length ? (
        <>
          <ul className={s.list}>
            {list.items.map((x) => (
              <ListeningCard key={x._id} item={x} showStudent preview onPlay={() => player?.play({ edition: x.reciter, reciterName: x.reciterName, surah: x.surah, ayah: x.fromAyah, toAyah: x.toAyah, repeats: 1 })}
                actions={x.state === 'cancelled'
                  ? <IconButton small icon={RotateCcw} label="إعادة الواجب" onClick={() => restore(x)} />
                  : x.state !== 'completed' && <IconButton small icon={Ban} label="إلغاء الواجب" onClick={() => cancel(x)} />} />
            ))}
          </ul>
          <MoreButton list={list} />
        </>
      ) : (
        <Empty icon={Headphones} title={status === 'active' ? 'لا توجد واجبات جارية' : 'لا توجد واجبات بهذه الحالة'} action={canCreate && status === 'active' ? <Btn icon={Plus} onClick={() => setCreating(true)}>إسناد أول واجب</Btn> : null}>
          {canCreate ? 'أسند مقطعًا لطلاب حلقتك ليستمعوا إليه بعدد مرات محدد، ويصلهم إشعار.' : 'تظهر هنا واجبات الاستماع ضمن حلقاتك.'}
        </Empty>
      )}
      <p className={s.note}><Info size={16} aria-hidden="true" />اكتمال تشغيل واجب الاستماع يسجل التشغيل المتصل فقط، ولا يُعد إثباتًا للفهم أو الأداء؛ يبقى تقييم المعلم منفصلًا.</p>
      {creating && <NewAssignment halaqas={halaqas} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); if (status !== 'active') setStatus('active'); else list.reload(); }} />}
    </div>
  );
}
