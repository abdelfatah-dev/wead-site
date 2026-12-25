import { useEffect, useState } from 'react';
import { ArrowDown, BellRing, CheckCircle2, Copy, Globe, Download, MoreVertical, PlusSquare, Share, Smartphone } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import Modal from '../dashboard/Modal.jsx';
import { useDialogs } from '../dashboard/DialogProvider.jsx';
import { usePwa } from '../../pwa/usePwa.js';
import { promptInstall, serviceWorkerRegistration } from '../../pwa/pwa.js';
import { currentSubscription, enablePush, pushSupported } from '../../pwa/push.js';
import { getStoredUser, hasSession, mustChangePassword } from '../../services/api.js';
import s from './pwa.module.css';
import g from './setupGuide.module.css';

// دليل أول دخول خطوة بخطوة: كل خطوة فيها زرار واحد بيعمل الحاجة بنفسه (يثبّت، يفتح Chrome، يفعّل الإشعارات).
// بيظهر مرة لكل مستخدم على كل جهاز، و«فكّرني بعدين» بيأجله 3 أيام.
const SNOOZE_DAYS = 3;
const keyFor = (user) => `waed_setup_v1_${user?._id || user?.id || 'anon'}`;

const BENEFITS = {
  parent: 'غياب ابنك أو بنتك، والواجبات، وتقرير الحلقة، ورسايل المعلم',
  student: 'الواجبات الجديدة، والتكريمات، ورسايل المعلم',
  teacher: 'رسايل أولياء الأمور، وطلبات تصحيح التقارير، وتنبيهات الحلقة',
  supervisor: 'التقارير المستنية مراجعتك، وتنبيهات الغياب',
  admin: 'تنبيهات الغياب والطلبات والتقارير المستنية',
};

const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent || '');
const isAndroid = () => /Android/i.test(ua());
// متصفحات جوه التطبيقات (فيسبوك، إنستجرام، ماسنجر، WebView) مش بتعرف تثبّت
const inAppBrowser = () => /FBAN|FBAV|Instagram|Messenger|Line\/|; wv\)/i.test(ua());
// يفتح نفس الصفحة في Chrome على Android مباشرة
const chromeIntent = () => {
  const { host, pathname, search } = window.location;
  return `intent://${host}${pathname}${search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(window.location.href)};end`;
};

function shouldShow(user) {
  const value = localStorage.getItem(keyFor(user));
  if (!value) return true;
  if (value === 'done') return false;
  return Date.now() > Number(value);
}

export default function SetupGuide() {
  const { pathname } = useLocation();
  const { standalone, canInstall, ios, iosSafari } = usePwa();
  const { toast } = useDialogs();
  const [closed, setClosed] = useState(false);
  const [push, setPush] = useState({ checked: false, on: false, busy: false });
  const [step, setStep] = useState(null);
  const [shown, setShown] = useState(false);
  const [shareHint, setShareHint] = useState(false);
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
  const needsPush = !push.on && (supported || (ios && !standalone));
  const wanted = eligible && push.checked && (shown || ((needsInstall || needsPush) && shouldShow(user)));
  useEffect(() => { if (wanted && !shown) Promise.resolve().then(() => setShown(true)); }, [wanted, shown]);
  if (closed || !wanted) return null;

  // الخطوة الحالية: التثبيت الأول، وبعده الإشعارات، وبعدهم «خلاص»
  const current = step || (needsInstall ? 'install' : needsPush ? 'push' : 'done');
  const steps = [needsInstall || step === 'install' ? 'install' : null, 'push'].filter(Boolean);
  const index = Math.max(0, steps.indexOf(current));

  const close = (done) => {
    localStorage.setItem(keyFor(user), done ? 'done' : String(Date.now() + SNOOZE_DAYS * 86400000));
    setClosed(true);
  };
  const next = () => setStep(current === 'install' ? (push.on ? 'done' : 'push') : 'done');

  const install = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') { toast('تم تثبيت واعد. هتلاقي أيقونته على الشاشة'); next(); }
  };
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}/dashboard`); toast('اتنسخ الرابط. افتح Safari والصقه فوق'); } catch { toast('انسخ الرابط waed.site وافتحه في Safari', 'error'); }
  };
  const enable = async () => {
    setPush((p) => ({ ...p, busy: true }));
    try {
      await enablePush();
      setPush({ checked: true, on: true, busy: false });
      // إشعار تجربة علشان يشوف بعينه إن الإشعارات شغالة
      const reg = await serviceWorkerRegistration().catch(() => null);
      reg?.showNotification?.('واعد', { body: 'تمام! الإشعارات شغالة، وهيوصلك كل جديد هنا 🌿', icon: '/icons/icon-192.png', lang: 'ar', dir: 'rtl' }).catch(() => {});
      setStep('done');
    } catch (err) {
      setPush((p) => ({ ...p, busy: false }));
      toast(err.message, 'error');
    }
  };

  let body;
  if (current === 'install') {
    let action;
    if (canInstall) {
      action = (
        <>
          <button type="button" className={`${s.primary} ${g.big}`} onClick={install}><Download size={20} aria-hidden="true" />ثبّت واعد دلوقتي</button>
          <p className={s.hint}>هيطلع لك سؤال صغير، دوس <strong>«تثبيت»</strong>.</p>
        </>
      );
    } else if (isAndroid() && inAppBrowser()) {
      action = (
        <>
          <p className={s.hint}>إنت فاتح واعد من جوه تطبيق تاني، ومن هنا مش هينفع يتثبت.</p>
          <a className={`${s.primary} ${g.big}`} href={chromeIntent()}><Globe size={20} aria-hidden="true" />افتح واعد في Chrome</a>
          <p className={s.hint}>هيفتح لك Chrome على نفس الصفحة، وهتلاقي زرار التثبيت هناك.</p>
        </>
      );
    } else if (ios && !iosSafari) {
      action = (
        <>
          <p className={s.hint}>على iPhone التثبيت بيتعمل من <strong>Safari</strong>.</p>
          <button type="button" className={`${s.primary} ${g.big}`} onClick={copyLink}><Copy size={20} aria-hidden="true" />انسخ رابط واعد</button>
          <p className={s.hint}>افتح Safari، والصق الرابط فوق، وهتلاقي الدليل ده مستنيك.</p>
        </>
      );
    } else if (ios) {
      action = (
        <>
          <button type="button" className={`${s.primary} ${g.big}`} onClick={() => setShareHint(true)}><Share size={20} aria-hidden="true" />ورّيني أدوس فين</button>
          <ol className={g.list}>
            <li>دوس زرار المشاركة <Share size={16} aria-label="مشاركة" className={s.inlineIcon} /> تحت الشاشة.</li>
            <li>انزل شوية واختار <strong>«إضافة إلى الشاشة الرئيسية»</strong> <PlusSquare size={16} aria-hidden="true" className={s.inlineIcon} />.</li>
            <li>دوس <strong>«إضافة»</strong>، وافتح واعد من الأيقونة الجديدة.</li>
          </ol>
        </>
      );
    } else {
      action = (
        <ol className={g.list}>
          <li>دوس على التلت نقط <MoreVertical size={16} aria-label="القائمة" className={s.inlineIcon} /> فوق في Chrome.</li>
          <li>اختار <strong>«تثبيت التطبيق»</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong>.</li>
          <li>افتح واعد من الأيقونة الجديدة.</li>
        </ol>
      );
    }
    body = (
      <>
        <div className={g.hero}><Smartphone size={40} aria-hidden="true" /></div>
        <h3 className={g.heading}>ثبّت واعد على موبايلك</h3>
        <p className={g.lead}>هيبقى ليه أيقونة على الشاشة ويفتح زي أي تطبيق، من غير متجر.</p>
        {action}
        <button type="button" className={g.skip} onClick={next}>{ios && !iosSafari ? 'هكمّل من هنا دلوقتي' : 'بعدين، كمّل للإشعارات'}</button>
      </>
    );
  } else if (current === 'push') {
    let action;
    if (push.on) action = <p className={g.done}><CheckCircle2 size={18} aria-hidden="true" />الإشعارات شغالة على الجهاز ده.</p>;
    else if (ios && !standalone) {
      action = <p className={s.warn}>على iPhone الإشعارات بتشتغل من التطبيق المتثبت بس. ثبّت واعد الأول وافتحه من أيقونته، وهتلاقي الزرار ده مستنيك.</p>;
    } else if (permission === 'denied') {
      action = (
        <>
          <p className={s.warn}>الإشعارات مقفولة للموقع ده من إعدادات الموبايل.</p>
          <ol className={g.list}>
            <li>دوس على القفل 🔒 جنب عنوان الموقع فوق (أو اضغط مطوّل على أيقونة واعد ← «معلومات التطبيق»).</li>
            <li>اختار <strong>«الإشعارات»</strong> وخليها <strong>«مسموح»</strong>.</li>
            <li>ارجع هنا ودوس الزرار.</li>
          </ol>
          <button type="button" className={`${s.primary} ${g.big}`} onClick={enable} disabled={push.busy}><BellRing size={20} aria-hidden="true" />جرّب تاني</button>
        </>
      );
    } else if (supported) {
      action = (
        <>
          <button type="button" className={`${s.primary} ${g.big}`} onClick={enable} disabled={push.busy}>
            <BellRing size={20} aria-hidden="true" />{push.busy ? 'جاري التفعيل…' : 'فعّل الإشعارات'}
          </button>
          <p className={s.hint}>هيطلع لك سؤال، دوس <strong>«سماح»</strong>. وهيوصلك إشعار تجربة علشان تتأكد.</p>
        </>
      );
    } else action = <p className={s.warn}>المتصفح ده مش بيدعم الإشعارات. افتح واعد من Chrome على Android أو من التطبيق المتثبت على iPhone.</p>;
    body = (
      <>
        <div className={g.hero}><BellRing size={40} aria-hidden="true" /></div>
        <h3 className={g.heading}>فعّل الإشعارات</h3>
        <p className={g.lead}>علشان يوصلك على الموبايل: {BENEFITS[user.role] || BENEFITS.parent}.</p>
        {action}
      </>
    );
  } else {
    body = (
      <>
        <div className={`${g.hero} ${g.heroOk}`}><CheckCircle2 size={40} aria-hidden="true" /></div>
        <h3 className={g.heading}>كده تمام 🌿</h3>
        <p className={g.lead}>{push.on ? 'الإشعارات شغالة، وهيوصلك كل جديد أول بأول.' : 'لو حبيت تفعّل الإشعارات بعدين، هتلاقيها في «حسابي».'}</p>
        <button type="button" className={`${s.primary} ${g.big}`} onClick={() => close(true)}>يلا نبدأ</button>
      </>
    );
  }

  return (
    <>
      <Modal title="أهلًا بيك في واعد" size="sm" onClose={() => close(false)}>
        <div className={g.wrap}>
          {current !== 'done' && steps.length > 1 && (
            <div className={g.dots} aria-label={`خطوة ${index + 1} من ${steps.length}`}>
              {steps.map((name, i) => <span key={name} className={i <= index ? g.dotOn : g.dot} />)}
            </div>
          )}
          {body}
          {current !== 'done' && <button type="button" className={g.later} onClick={() => close(false)}>فكّرني بعدين</button>}
        </div>
      </Modal>
      {shareHint && (
        <button type="button" className={g.shareHint} onClick={() => setShareHint(false)} aria-label="إخفاء">
          <span>دوس زرار المشاركة <Share size={16} aria-hidden="true" /> اللي تحت</span>
          <ArrowDown size={34} aria-hidden="true" className={g.bounce} />
        </button>
      )}
    </>
  );
}
