import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BellRing, CheckCircle2, Download, MoreVertical, PlusSquare, Share, Smartphone } from 'lucide-react';
import Modal from '../dashboard/Modal.jsx';
import { useDialogs } from '../dashboard/DialogProvider.jsx';
import { usePwa } from '../../pwa/usePwa.js';
import { promptInstall } from '../../pwa/pwa.js';
import { currentSubscription, enablePush, pushSupported } from '../../pwa/push.js';
import { getStoredUser, hasSession, mustChangePassword } from '../../services/api.js';
import s from './pwa.module.css';
import g from './setupGuide.module.css';

// دليل أول دخول: تثبيت واعد كتطبيق على الموبايل + تفعيل الإشعارات.
// بيظهر مرة لكل مستخدم على كل جهاز، و«افتكرني بعدين» بيأجله 3 أيام.
const SNOOZE_DAYS = 3;
const keyFor = (user) => `waed_setup_v1_${user?._id || user?.id || 'anon'}`;

const BENEFITS = {
  parent: 'غياب ابنك أو بنتك، والواجبات، وتقرير الحلقة، ورسايل المعلم، أول بأول.',
  student: 'الواجبات الجديدة، والتكريمات، ورسايل المعلم.',
  teacher: 'رسايل أولياء الأمور، وطلبات تصحيح التقارير، وتنبيهات الحلقة.',
  supervisor: 'تقارير الحلقات المستنية مراجعتك، وتنبيهات الغياب.',
  admin: 'تنبيهات الغياب والطلبات والتقارير المستنية.',
};

function shouldShow(user) {
  const value = localStorage.getItem(keyFor(user));
  if (!value) return true;
  if (value === 'done') return false;
  return Date.now() > Number(value);
}

export default function SetupGuide() {
  const { pathname } = useLocation();
  const { standalone, canInstall, ios } = usePwa();
  const { toast } = useDialogs();
  const [closed, setClosed] = useState(false);
  const [push, setPush] = useState({ checked: false, on: false, busy: false });
  const user = getStoredUser();
  const supported = pushSupported();
  const permission = supported ? Notification.permission : 'unsupported';
  const eligible = pathname.startsWith('/dashboard') && hasSession() && !mustChangePassword() && Boolean(user);

  useEffect(() => {
    if (!eligible) return;
    Promise.resolve(supported ? currentSubscription() : null)
      .then((sub) => setPush({ checked: true, on: Boolean(sub) && Notification.permission === 'granted', busy: false }))
      .catch(() => setPush({ checked: true, on: false, busy: false }));
  }, [eligible, supported]);

  const needsInstall = !standalone;
  // على iPhone الإشعارات بتشتغل بس من التطبيق المثبت
  const needsPush = !push.on && (supported || (ios && !standalone));

  // بيفضل ظاهر لحد ما المستخدم يقفله، حتى لو خلّص الخطوتين (علشان يشوف علامة ✓)
  const [shown, setShown] = useState(false);
  const wanted = eligible && push.checked && (shown || ((needsInstall || needsPush) && shouldShow(user)));
  useEffect(() => { if (wanted && !shown) Promise.resolve().then(() => setShown(true)); }, [wanted, shown]);
  if (closed || !wanted) return null;

  const close = (done) => {
    localStorage.setItem(keyFor(user), done ? 'done' : String(Date.now() + SNOOZE_DAYS * 86400000));
    setClosed(true);
  };

  const install = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') toast('تم تثبيت تطبيق واعد. افتحه من أيقونته على الشاشة.');
  };

  const enable = async () => {
    setPush((p) => ({ ...p, busy: true }));
    try {
      await enablePush();
      setPush({ checked: true, on: true, busy: false });
      toast('تمام، الإشعارات اتفعلت على الجهاز ده');
    } catch (err) {
      setPush((p) => ({ ...p, busy: false }));
      toast(err.message, 'error');
    }
  };

  return (
    <Modal title="أهلًا بيك في واعد 🌿" onClose={() => close(false)}>
      <div className={g.wrap}>
        <p className={g.lead}>خطوتين صغيرين علشان تستخدم واعد زي أي تطبيق ويوصلك كل جديد على موبايلك.</p>

        <section className={g.step}>
          <h3 className={g.stepTitle}><span className={g.num}>١</span><Smartphone size={18} aria-hidden="true" />ثبّت واعد على موبايلك</h3>
          {!needsInstall ? <p className={g.done}><CheckCircle2 size={16} aria-hidden="true" />إنت فاتح واعد كتطبيق متثبت.</p>
            : canInstall ? (
              <>
                <p className={s.hint}>هيتحط أيقونة واعد على الشاشة الرئيسية، ويفتح كتطبيق من غير متجر تطبيقات.</p>
                <button type="button" className={s.primary} onClick={install}><Download size={16} aria-hidden="true" />ثبّت دلوقتي</button>
              </>
            ) : ios ? (
              <ol className={g.list}>
                <li>افتح waed.site من متصفح <strong>Safari</strong>.</li>
                <li>دوس زرار المشاركة <Share size={16} aria-label="مشاركة" className={s.inlineIcon} /> تحت الشاشة.</li>
                <li>اختار <strong>«إضافة إلى الشاشة الرئيسية»</strong> <PlusSquare size={16} aria-hidden="true" className={s.inlineIcon} /> وبعدين <strong>«إضافة»</strong>.</li>
                <li>افتح واعد من الأيقونة الجديدة.</li>
              </ol>
            ) : (
              <ol className={g.list}>
                <li>افتح waed.site من متصفح <strong>Chrome</strong>.</li>
                <li>دوس على التلت نقط <MoreVertical size={16} aria-label="القائمة" className={s.inlineIcon} /> فوق.</li>
                <li>اختار <strong>«تثبيت التطبيق»</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong>.</li>
                <li>افتح واعد من الأيقونة الجديدة.</li>
              </ol>
            )}
        </section>

        <section className={g.step}>
          <h3 className={g.stepTitle}><span className={g.num}>٢</span><BellRing size={18} aria-hidden="true" />فعّل الإشعارات</h3>
          <p className={s.hint}>علشان يوصلك: {BENEFITS[user.role] || BENEFITS.parent}</p>
          {push.on ? <p className={g.done}><CheckCircle2 size={16} aria-hidden="true" />الإشعارات شغالة على الجهاز ده.</p>
            : ios && !standalone ? <p className={s.warn}>على iPhone، الإشعارات بتشتغل بعد ما تثبت واعد (الخطوة ١) وتفتحه من أيقونته. افتحه من الأيقونة وهتلاقي الزرار هنا.</p>
              : permission === 'denied' ? (
                <ol className={g.list}>
                  <li>الإشعارات مقفولة من إعدادات المتصفح.</li>
                  <li>دوس على القفل 🔒 جنب عنوان الموقع (أو من إعدادات التطبيق).</li>
                  <li>اختار <strong>«الأذونات»</strong> ← <strong>«الإشعارات»</strong> ← <strong>«سماح»</strong>، وبعدين ارجع هنا.</li>
                </ol>
              ) : supported ? (
                <>
                  <button type="button" className={s.primary} onClick={enable} disabled={push.busy}>
                    <BellRing size={16} aria-hidden="true" />{push.busy ? 'جاري…' : 'فعّل الإشعارات'}
                  </button>
                  <p className={s.hint}>هيطلع لك سؤال من المتصفح، اختار <strong>«سماح»</strong>.</p>
                </>
              ) : <p className={s.warn}>المتصفح ده مش بيدعم الإشعارات. جرّب Chrome على Android أو Safari على iPhone.</p>}
        </section>

        <p className={s.hint}>الإعدادات دي موجودة دايمًا في <Link to="/dashboard/account" onClick={() => close(false)}>حسابي</Link>.</p>
        <div className={g.actions}>
          <button type="button" className={s.ghostBtn} onClick={() => close(false)}>افتكرني بعدين</button>
          <button type="button" className={s.primary} onClick={() => close(true)}>خلاص، تمام</button>
        </div>
      </div>
    </Modal>
  );
}
