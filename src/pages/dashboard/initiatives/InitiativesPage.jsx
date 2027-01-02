import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, CalendarDays, Clock, Moon, Plus, Sparkles, Sunrise } from 'lucide-react';
import CoverArt from '../../../components/ui/CoverArt.jsx';
import Badge from '../../../components/dashboard/Badge.jsx';
import Card from '../../../components/dashboard/Card.jsx';
import EmptyState from '../../../components/dashboard/EmptyState.jsx';
import LoadState from '../../../components/dashboard/LoadState.jsx';
import Modal from '../../../components/dashboard/Modal.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { getUserRole, hasPermission } from '../../../services/api.js';
import { createInitiative, listInitiatives } from '../../../services/initiativesApi.js';
import { HalaqaPicker } from './SettingsPanel.jsx';
import { INITIATIVE_STATUS, shortDay, windowMessage } from './labels.js';
import admin from '../AdminDirectoryPage.module.css';
import fam from '../family/family.module.css';
import s from './initiatives.module.css';
import { firstName } from '../../../utils/names.js';

const PRESETS = [
  ['fajr', 'رجال الفجر', 'تسجيل يومي حتى 06:00 صباحًا بالصورة أو الصوت أو التأكيد الكتابي'],
  ['prayers', 'الصلوات الخمس', 'إقرار يومي إن الطالب صلّى الخمس صلوات، طول اليوم'],
  ['wird', 'الورد اليومي', 'إقرار يومي بقراية الورد في البيت، مع تسجيل صوتي اختياري'],
  ['custom', 'مبادرة مخصصة', 'تبدأ من إعدادات فارغة وتضبطها بنفسك'],
];
const PRESET_ICONS = { fajr: Sunrise, prayers: Moon, wird: BookOpen };

const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());

function CreateModal({ onClose }) {
  const navigate = useNavigate();
  const { toast } = useDialogs();
  const [preset, setPreset] = useState('fajr');
  const [form, setForm] = useState(() => ({ name: '', startDay: todayIso(), endDay: '', halaqas: [], publicJoin: false }));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setError(''); };
  const submit = async () => {
    if (preset === 'custom' && form.name.trim().length < 3) { setError('اكتب اسم المبادرة.'); return; }
    if (!form.startDay || !form.endDay) { setError('حدد تاريخ البداية والنهاية.'); return; }
    setSaving(true);
    try {
      const body = { startDay: form.startDay, endDay: form.endDay, halaqas: form.halaqas, publicJoin: form.publicJoin, status: 'draft' };
      if (preset !== 'custom') body.preset = preset;
      else Object.assign(body, { name: form.name.trim(), methods: ['declaration'] });
      const created = await createInitiative(body);
      toast('تم إنشاء المبادرة كمسودة. راجع الإعدادات ثم فعّلها.');
      navigate(`/dashboard/initiatives/${created.id}?tab=settings`);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };
  return (
    <Modal title="مبادرة جديدة" onClose={onClose}>
      <div className={s.stack}>
        <div className={s.methods}>
          {PRESETS.map(([key, label, hint]) => (
            <button key={key} type="button" className={`${s.method} ${preset === key ? s.chipOn : ''}`} aria-pressed={preset === key} onClick={() => setPreset(key)}>
              {(() => { const Icon = PRESET_ICONS[key] || Plus; return <Icon size={24} aria-hidden="true" />; })()}{label}<small>{hint}</small>
            </button>
          ))}
        </div>
        <div className={s.formGrid}>
          {preset === 'custom' && <label className={`${admin.field} ${admin.full}`}>اسم المبادرة<input value={form.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} /></label>}
          <label className={admin.field}>تاريخ البداية<input type="date" value={form.startDay} onChange={(e) => set({ startDay: e.target.value })} /></label>
          <label className={admin.field}>تاريخ النهاية<input type="date" value={form.endDay} min={form.startDay} onChange={(e) => set({ endDay: e.target.value })} /></label>
          <label className={`${s.check} ${admin.full}`}><input type="checkbox" checked={form.publicJoin} onChange={(e) => set({ publicJoin: e.target.checked })} /><span>مفتوحة للجميع: يشارك فيها أي زائر للموقع بدون حساب (اختيار الحلقات يصبح اختياريًا)</span></label>
          <div className={`${admin.field} ${admin.full}`}>الحلقات المشاركة<HalaqaPicker value={form.halaqas} onChange={(halaqas) => set({ halaqas })} /></div>
        </div>
        {error && <p className={admin.formError} role="alert">{error}</p>}
        <div className={s.actions}>
          <button type="button" className={admin.secondaryButton} onClick={onClose} disabled={saving}>إلغاء</button>
          <button type="button" className={admin.primaryButton} onClick={submit} disabled={saving}>{saving ? 'جاري الإنشاء…' : 'إنشاء'}</button>
        </div>
      </div>
    </Modal>
  );
}

export default function InitiativesPage() {
  const role = getUserRole();
  const manager = hasPermission('student_affairs');
  const { data, error, loading, reload } = useLoader(() => listInitiatives(), []);
  const [creating, setCreating] = useState(false);
  const subtitle = manager
    ? 'مبادرات تربوية للحلقات: الإعدادات والمراجعة والترتيب.'
    : role === 'parent' ? 'المبادرات المتاحة لأبنائك وترتيبهم ومشاركتهم اليومية.'
      : role === 'student' ? 'شارك يوميًا وتابع ترتيبك واستمراريتك.' : 'مبادرات حلقاتك وترتيبها.';

  return (
    <div className={fam.page}>
      <div className={fam.pageHead}>
        <div><h2>المبادرات</h2><p>{subtitle}</p></div>
        {manager && <button type="button" className={admin.primaryButton} onClick={() => setCreating(true)}><Plus size={16} aria-hidden="true" />مبادرة جديدة</button>}
      </div>
      {(loading && !data) || error ? <LoadState title="المبادرات" loading={loading && !data} error={error} onRetry={reload} /> : null}
      {data && !data.length && (
        <Card><EmptyState icon={Sunrise}>{manager ? 'لا توجد مبادرات بعد. ابدأ بمبادرة «رجال الفجر» من زر مبادرة جديدة.' : 'لا توجد مبادرات متاحة حاليًا.'}</EmptyState></Card>
      )}
      {data?.length > 0 && (
        <div className={s.cards}>
          {data.map((item) => {
            const [label, tone] = INITIATIVE_STATUS[item.status] || [];
            return (
              <Link key={item.id} to={`/dashboard/initiatives/${item.id}`} className={s.initCard}>
                <CoverArt seed={item.preset || item.id} tone={item.preset === 'fajr' ? 2 : undefined} icon={PRESET_ICONS[item.preset] || Sparkles} className={s.cover} height={92} />
                <h3>{PRESET_ICONS[item.preset] && (() => { const Icon = PRESET_ICONS[item.preset]; return <Icon size={19} aria-hidden="true" />; })()}{item.name}</h3>
                {item.description && <p>{item.description}</p>}
                <div className={s.meta}>
                  <Badge tone={tone}>{label}</Badge>
                  <span><CalendarDays size={14} aria-hidden="true" /> {shortDay(item.startDay)} — {shortDay(item.endDay)}</span>
                </div>
                {item.status === 'active' && <div className={s.meta}><Clock size={14} aria-hidden="true" />{windowMessage(item.windowState)}</div>}
                {item.students?.length > 0 && <div className={s.meta}>{item.students.map((st) => firstName(st.name)).join('، ')}</div>}
              </Link>
            );
          })}
        </div>
      )}
      {creating && <CreateModal onClose={() => setCreating(false)} />}
    </div>
  );
}
