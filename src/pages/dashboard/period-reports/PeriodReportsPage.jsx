import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarRange, FileText, Info, RefreshCw, Sparkles } from 'lucide-react';
import { getUserRole } from '../../../services/api.js';
import { generatePeriodReports, listPeriodReports } from '../../../services/platformApi.js';
import { useSelectedChild } from '../../../context/ChildContext.jsx';
import ChildSwitcher from '../../../components/dashboard/ChildSwitcher.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Select from '../../../components/ui/Select.jsx';
import { Btn, Field, Segmented, Sheet, Switch } from '../../../components/ui/Controls.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { Empty, Skeleton } from '../education/shared.jsx';
import { ar, usePaged, useHalaqas } from '../education/eduUtils.js';
import { addDays, todayDay } from '../../../utils/education.js';
import { KIND, STATUS, periodText, rateText } from './periodUtils.js';
import s from '../education/EducationV2Page.module.css';
import p from './period.module.css';

const STAFF = ['admin', 'teacher', 'supervisor'];

// الفترات الجاهزة: الأسبوع الماضي (٧ أيام حتى أمس) والشهر الماضي كاملًا
function presetRange(preset) {
  const today = todayDay();
  if (preset === 'week') return { from: addDays(today, -7), to: addDays(today, -1) };
  if (preset === 'month') {
    const last = addDays(`${today.slice(0, 8)}01`, -1);
    return { from: `${last.slice(0, 8)}01`, to: last };
  }
  return null;
}

function GenerateSheet({ halaqas, onClose, onDone }) {
  const { toast } = useDialogs();
  const [halaqa, setHalaqa] = useState(halaqas.length === 1 ? halaqas[0]._id : '');
  const [preset, setPreset] = useState('week');
  const [custom, setCustom] = useState(presetRange('week'));
  const [publish, setPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const range = preset === 'custom' ? custom : presetRange(preset);
  const submit = async () => {
    if (!halaqa) { toast('اختر الحلقة', 'error'); return; }
    setBusy(true);
    try {
      const r = await generatePeriodReports({ halaqa, ...range, publish });
      toast(`${publish ? 'نُشر' : 'جُهّز'} ${ar(r.count)} تقرير${publish ? ' وأُبلغت الأسر' : ' كمسودة'}`);
      onDone();
    } catch (e) { toast(e.message || 'تعذر التوليد', 'error'); setBusy(false); }
  };
  return (
    <Sheet title="توليد تقارير دورية" subtitle="من الجلسات المسجلة فعلًا فقط؛ إعادة التوليد لنفس الفترة تحدّث التقارير ولا تكررها" onClose={onClose} footer={(
      <>
        <Btn variant="outline" onClick={onClose}>إلغاء</Btn>
        <Btn icon={Sparkles} onClick={submit} disabled={busy || !halaqa}>{busy ? 'جاري التوليد…' : publish ? 'توليد ونشر' : 'توليد كمسودة'}</Btn>
      </>
    )}>
      <Field label="الحلقة">
        <Select value={halaqa} onChange={(e) => setHalaqa(e.target.value)} aria-label="الحلقة" searchable={halaqas.length > 6}>
          <option value="">اختر الحلقة</option>
          {halaqas.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
        </Select>
      </Field>
      <Field label="الفترة">
        <Segmented label="الفترة" value={preset} onChange={setPreset} options={[{ value: 'week', label: 'الأسبوع الماضي' }, { value: 'month', label: 'الشهر الماضي' }, { value: 'custom', label: 'مخصصة' }]} />
      </Field>
      {preset === 'custom' ? (
        <div className={p.dates}>
          <label>من<input type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></label>
          <label>إلى<input type="date" value={custom.to} min={custom.from} max={todayDay()} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></label>
        </div>
      ) : <p className={p.muted}>{periodText(range)}</p>}
      <Switch checked={publish} onChange={setPublish}>نشر مباشرة لأولياء الأمور والطلاب مع إشعار</Switch>
      <p className={s.note}><Info size={16} aria-hidden="true" />بدون نشر تبقى التقارير مسودات للطاقم: راجعها وأضف تعليقك ثم انشرها. الحد الأقصى للفترة ٩٢ يومًا.</p>
    </Sheet>
  );
}

// التقارير الدورية (أسبوعية/شهرية): الطاقم يولّد ويراجع وينشر، والأسرة ترى المنشور فقط
export default function PeriodReportsPage() {
  const role = getUserRole();
  const staff = STAFF.includes(role);
  const parent = role === 'parent';
  return staff ? <StaffView role={role} /> : <FamilyView parent={parent} />;
}

function ReportRow({ item, staff }) {
  const m = item.metrics || {};
  const [label, tone] = STATUS[item.status] || STATUS.draft;
  return (
    <li>
      <Link to={`/dashboard/period-reports/${item._id}`} className={s.row}>
        <span className={s.rowIcon}><FileText size={20} aria-hidden="true" /></span>
        <span className={s.rowMain}>
          <span className={s.rowTitle}>
            <strong>{item.student?.fullName || 'طالب'}</strong>
            <Badge tone="info">{KIND[item.kind] || 'تقرير'}</Badge>
            {staff && <Badge tone={tone}>{label}</Badge>}
          </span>
          <span className={s.meta}>{periodText(item)}{item.halaqa?.name ? ` · ${item.halaqa.name}` : ''}</span>
          <span className={s.meta}>
            {m.sessions ? `${ar(m.sessions)} جلسة · الحضور ${rateText(m.attendance?.rate)} · حفظ ${ar(m.memorization?.ayahs ?? 0)} آية` : 'لا توجد جلسات مسجلة في الفترة'}
            {staff && m.score ? ` · متوسط الدرجة ${ar(m.score.average)}` : ''}
          </span>
        </span>
      </Link>
    </li>
  );
}

function ListBody({ list, staff, empty }) {
  if (list.loading) return <Skeleton />;
  if (list.error) return <div className={s.errorState} role="alert"><AlertTriangle size={24} aria-hidden="true" /><strong>تعذر تحميل التقارير</strong><p>{list.error}</p><Btn icon={RefreshCw} onClick={list.reload}>إعادة المحاولة</Btn></div>;
  if (!list.items.length) return empty;
  return (
    <>
      <ul className={s.list}>{list.items.map((x) => <ReportRow key={x._id} item={x} staff={staff} />)}</ul>
      {list.hasMore && <Btn variant="outline" onClick={list.loadMore} disabled={list.more}>{list.more ? 'جاري التحميل…' : 'عرض المزيد'}</Btn>}
    </>
  );
}

function StaffView({ role }) {
  const halaqas = useHalaqas().list;
  const [halaqa, setHalaqa] = useState('');
  const [status, setStatus] = useState('draft');
  const [open, setOpen] = useState(false);
  const fetcher = useCallback((q) => listPeriodReports(q), []);
  const params = useMemo(() => ({ status, ...(halaqa ? { halaqa } : {}) }), [status, halaqa]);
  const list = usePaged(fetcher, params);
  return (
    <div className={s.page}>
      <header className={s.head}>
        <div>
          <h1>التقارير الدورية</h1>
          <p>تقارير أسبوعية وشهرية لكل طالب من الجلسات المسجلة. تُراجع كمسودة ثم تُنشر للأسرة.</p>
        </div>
        <Btn icon={CalendarRange} onClick={() => setOpen(true)} disabled={!halaqas.length}>توليد تقارير</Btn>
      </header>
      <div className={p.filters}>
        <Segmented label="الحالة" value={status} onChange={setStatus} options={[{ value: 'draft', label: 'مسودات' }, { value: 'published', label: 'منشورة' }, { value: 'all', label: 'الكل' }]} />
        {halaqas.length > 1 && (
          <Select value={halaqa} onChange={(e) => setHalaqa(e.target.value)} aria-label="الحلقة">
            <option value="">{role === 'admin' ? 'كل الحلقات' : 'كل حلقاتي'}</option>
            {halaqas.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
          </Select>
        )}
      </div>
      <ListBody list={list} staff empty={(
        <Empty icon={FileText} title={status === 'draft' ? 'لا توجد مسودات' : 'لا توجد تقارير'} action={<Btn variant="soft" onClick={() => setOpen(true)}>توليد تقارير</Btn>}>
          ولّد تقارير لحلقة وفترة محددة، أو فعّل قاعدة أتمتة أسبوعية/شهرية من «التوسع التعليمي».
        </Empty>
      )} />
      {open && <GenerateSheet halaqas={halaqas} onClose={() => setOpen(false)} onDone={() => { setOpen(false); setStatus('draft'); list.reload(); }} />}
    </div>
  );
}

function FamilyView({ parent }) {
  const { child } = useSelectedChild();
  const fetcher = useCallback((q) => listPeriodReports(q), []);
  const params = useMemo(() => (parent && child ? { student: child.id } : {}), [parent, child]);
  const list = usePaged(fetcher, params);
  return (
    <div className={s.page}>
      <header className={s.head}>
        <div>
          <h1>التقارير الدورية</h1>
          <p>{parent ? 'ملخص أسبوعي وشهري لمتابعة ابنك كما سجّله المعلم.' : 'ملخص أسبوعي وشهري لمتابعتك كما سجّلها المعلم.'}</p>
        </div>
      </header>
      {parent && <ChildSwitcher />}
      <ListBody list={list} staff={false} empty={<Empty icon={FileText} title="لا توجد تقارير منشورة بعد">عندما ينشر المعلم تقريرًا دوريًا سيظهر هنا ويصلك إشعار.</Empty>} />
    </div>
  );
}
