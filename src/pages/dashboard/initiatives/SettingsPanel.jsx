import { useState } from 'react';
import { Copy, Save } from 'lucide-react';
import { Link } from 'react-router-dom';
import Card from '../../../components/dashboard/Card.jsx';
import Select from '../../../components/ui/Select.jsx';
import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { listHalaqas } from '../../../services/api.js';
import { updateInitiative } from '../../../services/initiativesApi.js';
import { METHOD_LABELS } from './labels.js';
import admin from '../AdminDirectoryPage.module.css';
import s from './initiatives.module.css';
import Loader from '../../../components/ui/Loader.jsx';

// مدن لحساب ميعاد أذان الفجر (نداء الفجر ينزل بعده بدقائق)
const CITIES = [
  ['القاهرة', 30.0444, 31.2357], ['الجيزة', 30.0131, 31.2089], ['الإسكندرية', 31.2001, 29.9187], ['القليوبية - بنها', 30.4659, 31.1848],
  ['المنصورة', 31.0409, 31.3785], ['طنطا', 30.7865, 31.0004], ['الزقازيق', 30.5877, 31.502], ['شبين الكوم', 30.5503, 31.0106],
  ['دمنهور', 31.0341, 30.4682], ['كفر الشيخ', 31.1107, 30.9388], ['دمياط', 31.4165, 31.8133], ['بورسعيد', 31.2653, 32.3019],
  ['الإسماعيلية', 30.5965, 32.2715], ['السويس', 29.9668, 32.5498], ['الفيوم', 29.3084, 30.8428], ['بني سويف', 29.0661, 31.0994],
  ['المنيا', 28.0871, 30.7618], ['أسيوط', 27.1783, 31.1859], ['سوهاج', 26.5591, 31.6957], ['قنا', 26.1551, 32.716],
  ['الأقصر', 25.6872, 32.6396], ['أسوان', 24.0889, 32.8998],
];
const cityOf = (lat, lng) => CITIES.find(([, a, b]) => Math.abs(a - lat) < 0.01 && Math.abs(b - lng) < 0.01)?.[0] || '';

const toForm = (i) => ({
  name: i.name || '', description: i.description || '', startDay: i.startDay || '', endDay: i.endDay || '',
  halaqas: (i.halaqas || []).map(String), opensAt: i.window?.opensAt || '00:00', closesAt: i.window?.closesAt || '06:00',
  methods: i.methods || [], allowParentProxy: Boolean(i.allowParentProxy), requireConsent: Boolean(i.requireConsent),
  autoApprove: Boolean(i.autoApprove), perDay: i.points?.perDay ?? 1, every: i.points?.streakBonus?.every ?? 0,
  bonus: i.points?.streakBonus?.bonus ?? 0, retention: i.mediaRetentionDays ?? 14, shortNames: i.leaderboard?.shortNames !== false,
  status: i.status || 'draft', publicJoin: Boolean(i.publicJoin),
  callEnabled: i.call?.enabled !== false, callOffset: i.call?.offsetMinutes ?? 10,
  city: cityOf(i.call?.lat ?? 30.0444, i.call?.lng ?? 31.2357) || 'القاهرة',
});

// اختيار الحلقات المشاركة (شرائح قابلة للتبديل)
export function HalaqaPicker({ value, onChange }) {
  const { data, error } = useLoader(() => listHalaqas(), []);
  if (error) return <p className={admin.formError}>{error}</p>;
  if (!data) return <Loader inline text="جاري تحميل الحلقات" />;
  const active = data.filter((h) => h.active !== false);
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className={s.stack}>
      <div className={s.chips} role="group" aria-label="الحلقات المشاركة">
        {active.map((h) => (
          <button key={h._id} type="button" className={`${s.chip} ${value.includes(String(h._id)) ? s.chipOn : ''}`} aria-pressed={value.includes(String(h._id))} onClick={() => toggle(String(h._id))}>{h.name}</button>
        ))}
      </div>
      <div className={s.row}>
        <button type="button" className={admin.linkButton} onClick={() => onChange(active.map((h) => String(h._id)))}>كل الحلقات</button>
        {value.length > 0 && <button type="button" className={admin.linkButton} onClick={() => onChange([])}>إلغاء الكل</button>}
        <small className={admin.hintText}>{value.length} حلقة مختارة</small>
      </div>
    </div>
  );
}

function callBody(form) {
  const city = CITIES.find(([name]) => name === form.city);
  return { enabled: form.callEnabled, offsetMinutes: Number(form.callOffset), ...(city ? { lat: city[1], lng: city[2] } : {}) };
}

const timeText = (iso) => new Date(iso).toLocaleTimeString('ar-EG', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' });

export default function SettingsPanel({ initiative, onSaved }) {
  const { toast } = useDialogs();
  const [form, setForm] = useState(() => toForm(initiative));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setError(''); };
  const field = (key) => ({ value: form[key], onChange: (e) => set({ [key]: e.target.value }) });
  const toggle = (key) => ({ checked: form[key], onChange: (e) => set({ [key]: e.target.checked }) });

  const shareUrl = `${window.location.origin}/initiative/${initiative.id}`;
  const save = async () => {
    setSaving(true);
    try {
      await updateInitiative(initiative.id, {
        name: form.name, description: form.description, startDay: form.startDay, endDay: form.endDay, halaqas: form.halaqas,
        window: { opensAt: form.opensAt, closesAt: form.closesAt }, methods: form.methods,
        allowParentProxy: form.allowParentProxy, requireConsent: form.requireConsent, autoApprove: form.autoApprove,
        points: { perDay: Number(form.perDay), streakBonus: { every: Number(form.every), bonus: Number(form.bonus) } },
        mediaRetentionDays: Number(form.retention), leaderboard: { shortNames: form.shortNames }, status: form.status, publicJoin: form.publicJoin,
        ...(initiative.preset === 'fajr' ? { call: callBody(form) } : {}),
      });
      toast('تم حفظ إعدادات المبادرة');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={s.stack}>
      <Card title="البيانات الأساسية">
        <div className={s.formGrid}>
          <label className={admin.field}>اسم المبادرة<input {...field('name')} maxLength={80} /></label>
          <label className={admin.field}>الحالة
            <Select value={form.status} onChange={(e) => set({ status: e.target.value })} aria-label="حالة المبادرة">
              <option value="draft">مسودة (غير ظاهرة للمشاركين)</option>
              <option value="active">مفعلة</option>
              <option value="ended">منتهية</option>
            </Select>
          </label>
          <label className={`${admin.field} ${admin.full}`}>الوصف<textarea {...field('description')} rows={3} maxLength={1000} /></label>
          <label className={admin.field}>تاريخ البداية<input type="date" {...field('startDay')} /></label>
          <label className={admin.field}>تاريخ النهاية<input type="date" {...field('endDay')} min={form.startDay} /></label>
          <div className={`${admin.field} ${admin.full}`}>الحلقات المشاركة<HalaqaPicker value={form.halaqas} onChange={(halaqas) => set({ halaqas })} /></div>
        </div>
      </Card>
      <Card title="من يشارك؟">
        <div className={s.formGrid}>
          <label className={`${s.check} ${admin.full}`}><input type="checkbox" {...toggle('publicJoin')} /><span>مفتوحة للجميع: أي زائر للموقع يشارك باسمه بدون حساب، ويسجل يومه بضغطة واحدة</span></label>
          {form.publicJoin && (
            <div className={`${admin.full} ${s.stack}`}>
              <p className={admin.hintText}>مشاركات الزوار إقرار منهم بلا صور ولا تسجيلات، وتظهر في تبويب «الزوار» منفصلة عن ترتيب الطلاب. لعرضها في الصفحة الرئيسية أضفها من <Link to="/dashboard/site/initiatives">الموقع العام ← المبادرات</Link>.</p>
              <div className={s.row}>
                <code dir="ltr">{shareUrl}</code>
                <button type="button" className={admin.secondaryButton} onClick={() => navigator.clipboard?.writeText(shareUrl).then(() => toast('نُسخ رابط المبادرة')).catch(() => {})}><Copy size={16} aria-hidden="true" />نسخ الرابط</button>
              </div>
              {!(initiative.publicJoin && initiative.status === 'active') && <p className={admin.hintText}>الرابط يعمل بعد حفظ الإعدادات والمبادرة مفعلة.</p>}
            </div>
          )}
        </div>
      </Card>
      <Card title="التسجيل اليومي">
        <div className={s.formGrid}>
          <label className={admin.field}>يفتح التسجيل الساعة<input type="time" {...field('opensAt')} /></label>
          <label className={admin.field}>يغلق التسجيل الساعة<input type="time" {...field('closesAt')} /></label>
          <p className={`${admin.hintText} ${admin.full}`}>التوقيت حسب {initiative.timezone === 'Africa/Cairo' ? 'القاهرة' : initiative.timezone} ووقت الخادم، وليس ساعة جهاز المستخدم. مشاركة واحدة لكل طالب في اليوم.</p>
          <div className={`${admin.field} ${admin.full}`}>وسائل المشاركة المسموحة
            <div className={s.chips}>
              {Object.entries(METHOD_LABELS).map(([key, label]) => (
                <button key={key} type="button" className={`${s.chip} ${form.methods.includes(key) ? s.chipOn : ''}`} aria-pressed={form.methods.includes(key)}
                  onClick={() => set({ methods: form.methods.includes(key) ? form.methods.filter((m) => m !== key) : [...form.methods, key] })}>{label}</button>
              ))}
            </div>
          </div>
          <div className={`${s.toggles} ${admin.full}`}>
            <label className={s.check}><input type="checkbox" {...toggle('requireConsent')} /><span>اشتراط موافقة ولي الأمر قبل المشاركة (رفع الصور والصوت يحتاج موافقة دائمًا)</span></label>
            <label className={s.check}><input type="checkbox" {...toggle('allowParentProxy')} /><span>السماح لولي الأمر بتسجيل المشاركة نيابة عن ابنه</span></label>
            <label className={s.check}><input type="checkbox" {...toggle('autoApprove')} /><span>اعتماد المشاركات السليمة تلقائيًا (المشكوك فيها تبقى للمراجعة)</span></label>
          </div>
        </div>
      </Card>
      {initiative.preset === 'fajr' && (
        <Card title="نداء الفجر التلقائي">
          <div className={s.formGrid}>
            <label className={`${s.check} ${admin.full}`}><input type="checkbox" {...toggle('callEnabled')} />
              <span>نشر «أين هم أبطال الفجر؟» في غرف الحلقات المشاركة وإرسال إشعار لأولياء الأمور كل يوم</span></label>
            <label className={admin.field}>بعد الأذان بـ (دقيقة)<input type="number" min={0} max={120} {...field('callOffset')} disabled={!form.callEnabled} /></label>
            <label className={admin.field}>مدينة المركز (لحساب ميعاد الفجر)
              <Select value={form.city} onChange={(e) => set({ city: e.target.value })} aria-label="مدينة المركز" disabled={!form.callEnabled}>
                {CITIES.map(([name]) => <option key={name} value={name}>{name}</option>)}
              </Select>
            </label>
            {initiative.call?.todayAt && (
              <p className={`${admin.hintText} ${admin.full}`}>النداء النهارده الساعة {timeText(initiative.call.todayAt)} بتوقيت القاهرة (حسب آخر إعدادات محفوظة). تأكد إن التسجيل اليومي مفتوح في الوقت ده.</p>
            )}
          </div>
        </Card>
      )}
      <Card title="النقاط والترتيب والخصوصية">
        <div className={s.formGrid}>
          <label className={admin.field}>نقاط كل يوم معتمد<input type="number" min={1} max={100} {...field('perDay')} /></label>
          <label className={admin.field}>مدة الاحتفاظ بالصور والتسجيلات (يوم)<input type="number" min={1} max={90} {...field('retention')} /></label>
          <label className={admin.field}>مكافأة الاستمرارية كل (يوم متتالٍ، 0 = بلا مكافأة)<input type="number" min={0} max={365} {...field('every')} /></label>
          <label className={admin.field}>نقاط المكافأة<input type="number" min={0} max={100} {...field('bonus')} /></label>
          <label className={`${s.check} ${admin.full}`}><input type="checkbox" {...toggle('shortNames')} /><span>عرض أسماء مختصرة في الترتيب (مثل «عمر أ.»)</span></label>
        </div>
      </Card>
      {error && <p className={admin.formError} role="alert">{error}</p>}
      <div className={s.saveBar}>
        <button type="button" className={admin.primaryButton} onClick={save} disabled={saving}><Save size={16} aria-hidden="true" />{saving ? 'جاري الحفظ…' : 'حفظ الإعدادات'}</button>
      </div>
    </div>
  );
}
