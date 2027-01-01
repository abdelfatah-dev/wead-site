import { useCallback, useEffect, useRef, useState } from 'react';
import { Track } from 'livekit-client';

const W = 480; const H = 360;

// بلا كاميرا: اسم المتحدث وحرفه على كارت بألوان واعد
function paint(ctx, name, title) {
  const back = ctx.createLinearGradient(0, 0, 0, H);
  back.addColorStop(0, '#12505f'); back.addColorStop(1, '#08232b');
  ctx.fillStyle = back; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
  ctx.fillStyle = '#0f7986'; ctx.beginPath(); ctx.arc(W / 2, 140, 66, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 60px "IBM Plex Sans Arabic", sans-serif'; ctx.fillText(name.trim()[0] || '؟', W / 2, 146);
  ctx.font = '700 30px "IBM Plex Sans Arabic", sans-serif'; ctx.fillText(name, W / 2, 250, W - 40);
  ctx.fillStyle = '#ffc42e'; ctx.font = '500 22px "IBM Plex Sans Arabic", sans-serif'; ctx.fillText(title, W / 2, 300, W - 40);
}

/*
 * نافذة عائمة فوق البرامج الأخرى (صورة داخل صورة). الفيديو مخفي وجاهز طوال الاجتماع،
 * لأن المتصفح لا يفتحها إلا بضغطة وفيديو محمّل. متصفحات الكمبيوتر الحديثة تفتحها وحدها عند ترك التبويب.
 */
export function useFloatWindow({ active, focus, title, onMic, onLeave, micOn }) {
  const supported = typeof document !== 'undefined' && document.pictureInPictureEnabled === true;
  const ready = active && supported;
  const ref = useRef(null);
  const draw = useRef(null);
  const [open, setOpen] = useState(false);
  const shown = [Track.Source.ScreenShare, Track.Source.Camera].map((x) => focus?.getTrackPublication(x)).find((x) => x?.track && !x.isMuted);
  const track = shown?.track || null;
  const name = focus?.name || title;

  useEffect(() => {
    if (!ready) return undefined;
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true });
    video.style.cssText = 'position:fixed;inset-inline-start:0;bottom:0;width:2px;height:2px;opacity:0;pointer-events:none';
    video.setAttribute('aria-hidden', 'true');
    document.body.appendChild(video);
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    draw.current = canvas.getContext('2d');
    video.waedCard = canvas.captureStream(2);
    ref.current = video;
    const on = () => setOpen(true); const off = () => setOpen(false);
    video.addEventListener('enterpictureinpicture', on);
    video.addEventListener('leavepictureinpicture', off);
    return () => {
      if (document.pictureInPictureElement === video) document.exitPictureInPicture().catch(() => {});
      video.waedCard.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      video.remove();
      ref.current = null;
      setOpen(false);
    };
  }, [ready]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return undefined;
    if (track) { track.attach(video); return () => track.detach(video); }
    video.srcObject = video.waedCard;
    video.play().catch(() => {});
    const tick = () => draw.current && paint(draw.current, name, title);
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [ready, track, name, title]);

  const toggle = useCallback(async () => {
    if (document.pictureInPictureElement) return document.exitPictureInPicture();
    return ref.current?.requestPictureInPicture();
  }, []);

  // أزرار النظام وشاشة القفل، والفتح التلقائي عند ترك التبويب حيث يدعمه المتصفح
  const cbs = useRef({});
  useEffect(() => { cbs.current = { onMic, onLeave, toggle }; });
  useEffect(() => {
    const media = navigator.mediaSession;
    if (!active || !media) return undefined;
    const actions = { enterpictureinpicture: () => !document.pictureInPictureElement && cbs.current.toggle()?.catch(() => {}), togglemicrophone: () => cbs.current.onMic(), hangup: () => cbs.current.onLeave() };
    const each = (f) => Object.keys(actions).forEach((k) => { try { media.setActionHandler(k, f(k)); } catch { /* لا يدعمه هذا المتصفح */ } });
    each((k) => actions[k]);
    return () => each(() => null);
  }, [active]);
  // محاولة عند الخروج من التطبيق: بعض الهواتف تسمح بها بلا ضغطة
  useEffect(() => {
    if (!ready) return undefined;
    const leave = () => document.visibilityState === 'hidden' && !document.pictureInPictureElement && ref.current?.requestPictureInPicture().catch(() => {});
    document.addEventListener('visibilitychange', leave);
    return () => document.removeEventListener('visibilitychange', leave);
  }, [ready]);
  useEffect(() => { try { navigator.mediaSession?.setMicrophoneActive?.(Boolean(micOn)); } catch { /* اختياري */ } }, [micOn]);

  return { supported, open, toggle };
}

// الشاشة لا تنطفئ أثناء الاجتماع
export function useAwake(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return undefined;
    let lock = null; let off = false;
    const take = () => document.visibilityState === 'visible' && navigator.wakeLock.request('screen').then((x) => { if (off) x.release(); else lock = x; }, () => {});
    take();
    document.addEventListener('visibilitychange', take);
    return () => { off = true; document.removeEventListener('visibilitychange', take); lock?.release().catch(() => {}); };
  }, [active]);
}
