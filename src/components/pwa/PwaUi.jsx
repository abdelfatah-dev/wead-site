import { useEffect, useRef, useState } from 'react';
import { BellOff, BellRing, Download, PlusSquare, RefreshCw, Share, Smartphone, WifiOff } from 'lucide-react';
import Modal from '../dashboard/Modal.jsx';
import Card from '../dashboard/Card.jsx';
import { useDialogs } from '../dashboard/DialogProvider.jsx';
import { usePwa } from '../../pwa/usePwa.js';
import { applyUpdate, promptInstall } from '../../pwa/pwa.js';
import { currentSubscription, disablePush, enablePush, pushSupported } from '../../pwa/push.js';
import { flushOfflineQueue, getNotificationPreferences, hasSession, offlineOwner, pushConfig, pushPreferences, updateNotificationPreferences } from '../../services/api.js';
import { onQueueChange, pendingCount } from '../../utils/offlineQueue.js';
import s from './pwa.module.css';
import Loader from '../ui/Loader.jsx';

// خطوات التثبيت على iPhone/iPad (Safari لا يدعم نافذة التثبيت التلقائية)
export function IOSInstallDialog({ onClose }) {
  const { iosSafari } = usePwa();
  return (
    <Modal title="ثبّت تطبيق واعد على iPhone" size="sm" onClose={onClose}>
      <div className={s.steps}>
        {!iosSafari && <p className={s.warn}>التثبيت على iPhone يتم من متصفح Safari فقط. افتح waed.site في Safari أولًا.</p>}
        <ol>
          <li>افتح الموقع في <strong>Safari</strong>.</li>
          <li>اضغط زر المشاركة <Share size={16} aria-label="Share" className={s.inlineIcon} /> في أسفل الشاشة.</li>
          <li>اختر <strong>«إضافة إلى الشاشة الرئيسية»</strong> (Add to Home Screen) <PlusSquare size={16} aria-hidden="true" className={s.inlineIcon} />.</li>
          <li>اضغط <strong>«إضافة»</strong> (Add).</li>
        </ol>
        <p className={s.hint}>بعدها افتح واعد من أيقونته على الشاشة الرئيسية مثل أي تطبيق.</p>
        <button type="button" className={s.primary} onClick={onClose}>تم</button>
      </div>
    </Modal>
  );
}

// زر "ثبّت تطبيق واعد": يظهر فقط حين يكون التثبيت ممكنًا فعلًا (أو تعليمات iPhone)، ولا يظهر داخل التطبيق المثبت
export function InstallAppButton({ variant = 'sidebar' }) {
  const { canInstall, ios, standalone } = usePwa();
  const { toast } = useDialogs();
  const [iosOpen, setIosOpen] = useState(false);
  if (standalone || (!canInstall && !ios)) return null;
  const onClick = async () => {
    if (canInstall) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') toast('تم تثبيت تطبيق واعد');
    } else setIosOpen(true);
  };
  return (
    <>
      <button type="button" className={variant === 'sidebar' ? s.sidebarBtn : s.primary} onClick={onClick} data-tooltip="ثبّت تطبيق واعد">
        <Download size={18} aria-hidden="true" /><span className={s.label}>ثبّت تطبيق واعد</span>
      </button>
      {iosOpen && <IOSInstallDialog onClose={() => setIosOpen(false)} />}
    </>
  );
}

// إشعار التحديث: المستخدم يختار وقت التحديث (لا قطع لعمل جارٍ). النسخة غير المتوافقة تُطلب إلزاميًا.
export function UpdateNotice() {
  const { updateReady, mustUpdate } = usePwa();
  const [later, setLater] = useState(false);
  if (mustUpdate) {
    return (
      <div className={s.mustUpdate} data-print="hide" role="alertdialog" aria-modal="true" aria-labelledby="must-update-title">
        <div className={s.mustBox}>
          <RefreshCw size={28} aria-hidden="true" />
          <h2 id="must-update-title">يلزم تحديث واعد</h2>
          <p>صدر إصدار جديد من واعد ولا يعمل الإصدار الحالي معه. احفظ أي عمل مفتوح ثم اضغط تحديث.</p>
          <button type="button" className={s.primary} onClick={applyUpdate}>تحديث الآن</button>
        </div>
      </div>
    );
  }
  if (!updateReady || later) return null;
  return (
    <div className={s.updateBar} role="status" data-print="hide">
      <span><RefreshCw size={16} aria-hidden="true" />يتوفر إصدار جديد من واعد.</span>
      <div className={s.row}>
        <button type="button" className={s.primarySm} onClick={applyUpdate}>تحديث الآن</button>
        <button type="button" className={s.ghost} onClick={() => setLater(true)}>لاحقًا</button>
      </div>
    </div>
  );
}

// حالة الاتصال. من غير نت: حضور الجلسة ومتابعة الطلاب بس بيتحفظوا على الجهاز (utils/offlineQueue)
// ويتبعتوا تلقائي أول ما النت يرجع. أي تعديل تاني محتاج نت.
export function ConnectionBanner() {
  const { online } = usePwa();
  const { toast } = useDialogs();
  const wasOffline = useRef(false);
  const [pending, setPending] = useState(() => pendingCount(offlineOwner()));
  useEffect(() => onQueueChange(() => setPending(pendingCount(offlineOwner()))), []);
  // محاولة كل دقيقة لو فيه حاجة مستنية (النت ممكن يكون «متصل» من غير ما يوصل للسيرفر)
  useEffect(() => {
    if (!pending) return undefined;
    const timer = setInterval(() => { if (navigator.onLine && hasSession()) flushOfflineQueue().catch(() => {}); }, 60000);
    return () => clearInterval(timer);
  }, [pending]);
  useEffect(() => {
    if (!online) { wasOffline.current = true; return; }
    if (wasOffline.current) { toast('عاد الاتصال بالإنترنت'); wasOffline.current = false; }
    if (!hasSession() || !pendingCount(offlineOwner())) return;
    flushOfflineQueue().then(({ sent, failed }) => {
      if (sent) toast(`اتبعت ${sent} تعديل كان محفوظ على الجهاز`);
      failed.forEach((f) => toast(`${f.label}: ${f.message}`, 'error'));
      if (sent) window.dispatchEvent(new Event('waed:offline-synced'));
    }).catch(() => {});
  }, [online, toast]);
  if (online && !pending) return null;
  return (
    <div className={s.offline} role={online ? 'status' : 'alert'}>
      <WifiOff size={16} aria-hidden="true" />
      {online
        ? `جاري إرسال ${pending} تعديل محفوظ على الجهاز…`
        : `مفيش نت. حضور الجلسة ومتابعة الطلاب بيتحفظوا على الجهاز ويتبعتوا لوحدهم لما النت يرجع${pending ? ` (محفوظ دلوقتي: ${pending})` : ''}. أي تعديل تاني مش هيتحفظ.`}
    </div>
  );
}

// بطاقة "تطبيق واعد" في حسابي: التثبيت وإشعارات الجهاز
export function AppDevicePanel({ className }) {
  const { standalone, canInstall, ios } = usePwa();
  const { toast } = useDialogs();
  const [push, setPush] = useState({ checked: false, on: false, busy: false });
  // معاينة المحتوى: إعداد لكل جهاز، مغلق افتراضيًا (null = غير معروف بعد)
  const [preview, setPreview] = useState({ value: null, busy: false });
  const supported = pushSupported();
  const loadPreview = async () => {
    const sub = await currentSubscription().catch(() => null);
    if (!sub) return setPreview({ value: null, busy: false });
    const data = await pushConfig(sub.endpoint).catch(() => null);
    setPreview({ value: data?.device ? Boolean(data.device.preview) : null, busy: false });
  };
  useEffect(() => {
    if (!supported) return;
    currentSubscription().then((sub) => {
      const on = Boolean(sub) && Notification.permission === 'granted';
      setPush({ checked: true, on, busy: false });
      if (on) loadPreview();
    }).catch(() => setPush({ checked: true, on: false, busy: false }));
  }, [supported]);
  const togglePreview = async () => {
    const sub = await currentSubscription().catch(() => null);
    if (!sub) return;
    const next = !preview.value;
    setPreview((p) => ({ ...p, busy: true }));
    try {
      await pushPreferences(sub.endpoint, next);
      setPreview({ value: next, busy: false });
      toast(next ? 'سيظهر جزء من نص الرسالة في إشعارات هذا الجهاز' : 'أصبحت الإشعارات بنص عام لا يكشف المحتوى');
    } catch (err) {
      setPreview((p) => ({ ...p, busy: false }));
      toast(err.message, 'error');
    }
  };
  const toggle = async () => {
    setPush((p) => ({ ...p, busy: true }));
    try {
      if (push.on) { await disablePush(); setPush({ checked: true, on: false, busy: false }); setPreview({ value: null, busy: false }); toast('تم إيقاف إشعارات هذا الجهاز'); }
      else { await enablePush(); setPush({ checked: true, on: true, busy: false }); loadPreview(); toast('تم تفعيل إشعارات هذا الجهاز'); }
    } catch (err) {
      setPush((p) => ({ ...p, busy: false }));
      toast(err.message, 'error');
    }
  };
  return (
    <Card title={<span className={s.cardTitle}><Smartphone size={18} aria-hidden="true" />تطبيق واعد على جهازك</span>} className={className}>
      <div className={s.panel}>
        {standalone ? <p className={s.ok}>أنت تستخدم تطبيق واعد المثبت على هذا الجهاز.</p> : canInstall || ios ? (
          <>
            <p className={s.hint}>ثبّت واعد على الشاشة الرئيسية ليفتح كتطبيق مستقل بدون متجر تطبيقات.</p>
            <div><InstallAppButton variant="card" /></div>
          </>
        ) : <p className={s.hint}>لتثبيت واعد افتحه من Chrome على Android أو الكمبيوتر، أو من Safari على iPhone.</p>}
        <hr className={s.sep} />
        <div className={s.pushRow}>
          <div>
            <strong>إشعارات الجهاز</strong>
            <p className={s.hint}>تنبيه عند وصول رسالة أو واجب أو طلب، يوضح المرسل ومكان الرسالة دون نصها. الضغط عليه يفتح الصفحة المعنية مباشرة.</p>
            {!supported && <p className={s.warn}>{ios && !standalone ? 'على iPhone تعمل الإشعارات بعد تثبيت واعد على الشاشة الرئيسية (iOS 16.4 أو أحدث).' : 'هذا المتصفح لا يدعم إشعارات الجهاز.'}</p>}
          </div>
          {supported && (
            <button type="button" className={push.on ? s.ghostBtn : s.primary} onClick={toggle} disabled={push.busy || !push.checked}>
              {push.on ? <BellOff size={16} aria-hidden="true" /> : <BellRing size={16} aria-hidden="true" />}
              {push.busy ? 'جاري...' : push.on ? 'إيقاف الإشعارات' : 'تفعيل الإشعارات'}
            </button>
          )}
        </div>
        {push.on && preview.value !== null && (
          <label className={s.previewRow}>
            <input type="checkbox" checked={preview.value} onChange={togglePreview} disabled={preview.busy} />
            <span>
              <strong>إظهار نص الرسالة في الإشعار</strong>
              <span className={s.hint}>عند التفعيل يظهر جزء من نص الرسالة على هذا الجهاز فقط، وقد يراه من يرى شاشة القفل. اتركه مغلقًا إن كان الجهاز مشتركًا.</span>
            </span>
          </label>
        )}
      </div>
    </Card>
  );
}

const PREFERENCE_LABELS = {
  directMessages: 'الرسائل الخاصة', halaqaMessages: 'غرف الحلقات', programMessages: 'غرف البرامج',
  homework: 'الواجبات', requests: 'الطلبات', complaints: 'الشكاوى', announcements: 'الإعلانات الإدارية',
};

export function NotificationPreferencesPanel({ className }) {
  const { toast } = useDialogs();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { getNotificationPreferences().then(setForm).catch((error) => toast(error.message, 'error')); }, [toast]);
  const save = async () => {
    setSaving(true);
    try {
      const saved = await updateNotificationPreferences(form);
      setForm(saved);
      window.dispatchEvent(new CustomEvent('waed:notification-preferences', { detail: saved }));
      toast('تم حفظ تفضيلات الإشعارات');
    } catch (error) { toast(error.message, 'error'); } finally { setSaving(false); }
  };
  if (!form) return <Card title="تفضيلات الإشعارات" className={className}><Loader text="جاري تحميل الإعدادات" /></Card>;
  return (
    <Card title={<span className={s.cardTitle}><BellRing size={18} aria-hidden="true" />تفضيلات الإشعارات</span>} className={className}>
      <div className={s.preferenceGrid}>
        {Object.entries(PREFERENCE_LABELS).map(([key, label]) => (
          <label className={s.preferenceItem} key={key}><input type="checkbox" checked={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.checked })} /><span>{label}</span></label>
        ))}
      </div>
      <div className={s.quietBox}>
        <label className={s.preferenceItem}><input type="checkbox" checked={form.quietHours.enabled} onChange={(event) => setForm({ ...form, quietHours: { ...form.quietHours, enabled: event.target.checked } })} /><span>تفعيل ساعات الهدوء</span></label>
        {form.quietHours.enabled && <div className={s.timeRow}><label>من <input type="time" value={form.quietHours.start} onChange={(event) => setForm({ ...form, quietHours: { ...form.quietHours, start: event.target.value } })} /></label><label>إلى <input type="time" value={form.quietHours.end} onChange={(event) => setForm({ ...form, quietHours: { ...form.quietHours, end: event.target.value } })} /></label></div>}
        <p className={s.hint}>أثناء ساعات الهدوء تبقى الرسائل والعدادات محدثة، لكن لا يظهر Push أو Toast.</p>
      </div>
      <button type="button" className={s.primary} onClick={save} disabled={saving}>{saving ? 'جاري الحفظ...' : 'حفظ التفضيلات'}</button>
    </Card>
  );
}
