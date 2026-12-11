import { useEffect, useRef, useState } from 'react';
import { Camera, Mic, RotateCcw, Square } from 'lucide-react';
import admin from '../AdminDirectoryPage.module.css';
import s from './initiatives.module.css';
import { timeText } from './labels.js';

const MAX_EDGE = 1280;
const AUDIO_MAX_SECONDS = 60;

function mediaError(error, what) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return `لم يُسمح باستخدام ${what}. اسمح للموقع من إعدادات المتصفح، أو اختر التأكيد الكتابي.`;
  if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') return `لا يوجد ${what} في هذا الجهاز. يمكنك اختيار التأكيد الكتابي.`;
  if (error?.name === 'NotReadableError') return `${what} مستخدمة في تطبيق آخر. أغلقه ثم حاول مرة أخرى.`;
  return `تعذر تشغيل ${what}. يمكنك اختيار التأكيد الكتابي.`;
}

// بصمة تقريبية 8×8 (aHash) — تُرسل كتلميح للمراجعة فقط، والخادم لا يعتبرها موثوقة
function averageHash(canvas) {
  const small = document.createElement('canvas');
  small.width = 8;
  small.height = 8;
  const ctx = small.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, 8, 8);
  const { data } = ctx.getImageData(0, 0, 8, 8);
  const gray = [];
  for (let i = 0; i < data.length; i += 4) gray.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  const avg = gray.reduce((a, b) => a + b, 0) / gray.length;
  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    const nibble = gray.slice(i, i + 4).reduce((value, g, j) => value | ((g >= avg ? 1 : 0) << (3 - j)), 0);
    hex += nibble.toString(16);
  }
  return hex;
}

// التقاط صورة مباشرة من الكاميرا داخل التطبيق (لا يوجد اختيار من المعرض).
// يُكتب على الصورة رمز المحاولة ووقت الخادم.
export function CameraCapture({ code, serverOffset, timeZone, onReady, disabled }) {
  const video = useRef(null);
  const stream = useRef(null);
  const [phase, setPhase] = useState('starting');
  const [error, setError] = useState('');
  const [shot, setShot] = useState(null);
  const [restart, setRestart] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      Promise.resolve().then(() => { setError('متصفحك لا يدعم الكاميرا داخل التطبيق. اختر التأكيد الكتابي.'); setPhase('error'); });
      return undefined;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      .then((media) => {
        if (cancelled) { media.getTracks().forEach((t) => t.stop()); return; }
        stream.current = media;
        if (video.current) {
          video.current.srcObject = media;
          video.current.play().catch(() => {});
        }
        setPhase('live');
      })
      .catch((err) => { if (!cancelled) { setError(mediaError(err, 'الكاميرا')); setPhase('error'); } });
    return () => {
      cancelled = true;
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
    };
  }, [restart]);

  useEffect(() => () => { if (shot?.url) URL.revokeObjectURL(shot.url); }, [shot]);

  const capture = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const scale = Math.min(1, MAX_EDGE / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const hash = averageHash(canvas);
    const band = Math.max(44, Math.round(canvas.height * 0.08));
    ctx.fillStyle = 'rgba(12, 77, 97, 0.82)';
    ctx.fillRect(0, canvas.height - band, canvas.width, band);
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.round(band * 0.42)}px "IBM Plex Sans Arabic", Tahoma, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    const serverNow = new Date(Date.now() + serverOffset).toISOString();
    ctx.fillText(`واعد · ${code} · ${timeText(serverNow, timeZone)}`, canvas.width / 2, canvas.height - band / 2);
    canvas.toBlob((blob) => {
      if (!blob) { setError('تعذر حفظ الصورة. حاول مرة أخرى.'); return; }
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      setShot({ blob, url: URL.createObjectURL(blob), hash });
      setPhase('preview');
      onReady({ blob, hash });
    }, 'image/jpeg', 0.85);
  };

  const retake = () => {
    setShot(null);
    onReady(null);
    setPhase('starting');
    setRestart((n) => n + 1);
  };

  if (phase === 'error') return <p className={admin.formError} role="alert">{error}</p>;
  return (
    <div className={s.stack}>
      <div className={s.capture}>
        {phase === 'preview' && shot
          ? <img src={shot.url} alt="معاينة الصورة الملتقطة" />
          : <video ref={video} className={s.captureMirror} playsInline muted autoPlay aria-label="معاينة الكاميرا" />}
        {phase !== 'preview' && <div className={s.captureBand}>الرمز {code} سيُكتب على الصورة</div>}
      </div>
      <div className={s.actions}>
        {phase === 'preview'
          ? <button type="button" className={admin.secondaryButton} onClick={retake} disabled={disabled}><RotateCcw size={16} aria-hidden="true" />إعادة الالتقاط</button>
          : <button type="button" className={admin.primaryButton} onClick={capture} disabled={phase !== 'live' || disabled}><Camera size={16} aria-hidden="true" />{phase === 'live' ? 'التقط الصورة' : 'جاري تشغيل الكاميرا…'}</button>}
      </div>
    </div>
  );
}

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const type of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']) {
    if (MediaRecorder.isTypeSupported?.(type)) return type;
  }
  return '';
}

// تسجيل صوتي مباشر من الميكروفون (حد أقصى دقيقة) مع قراءة رمز المحاولة
export function AudioCapture({ code, onReady, disabled }) {
  const [phase, setPhase] = useState('idle');
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [clip, setClip] = useState(null);
  const recorder = useRef(null);
  const chunks = useRef([]);
  const startedAt = useRef(0);
  const timer = useRef(null);

  useEffect(() => () => {
    clearInterval(timer.current);
    if (recorder.current?.state === 'recording') recorder.current.stop();
  }, []);
  useEffect(() => () => { if (clip?.url) URL.revokeObjectURL(clip.url); }, [clip]);

  const stop = () => {
    clearInterval(timer.current);
    if (recorder.current?.state === 'recording') recorder.current.stop();
  };

  const start = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('متصفحك لا يدعم التسجيل الصوتي. اختر التأكيد الكتابي.');
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mimeType = pickMime();
      const rec = new MediaRecorder(media, mimeType ? { mimeType } : undefined);
      recorder.current = rec;
      chunks.current = [];
      rec.ondataavailable = (e) => e.data?.size && chunks.current.push(e.data);
      rec.onstop = () => {
        media.getTracks().forEach((t) => t.stop());
        const duration = (Date.now() - startedAt.current) / 1000;
        const blob = new Blob(chunks.current, { type: rec.mimeType || mimeType || 'audio/webm' });
        if (!blob.size || duration < 1) {
          setError('التسجيل قصير جدًا. سجّل مرة أخرى واقرأ الرمز.');
          setPhase('idle');
          return;
        }
        setClip({ blob, url: URL.createObjectURL(blob) });
        setPhase('preview');
        onReady({ blob });
      };
      startedAt.current = Date.now();
      rec.start(250);
      setElapsed(0);
      setPhase('recording');
      timer.current = setInterval(() => {
        const seconds = Math.floor((Date.now() - startedAt.current) / 1000);
        setElapsed(seconds);
        if (seconds >= AUDIO_MAX_SECONDS) stop();
      }, 250);
    } catch (err) {
      setError(mediaError(err, 'الميكروفون'));
    }
  };

  const redo = () => { setClip(null); onReady(null); setPhase('idle'); };

  return (
    <div className={s.recorder}>
      <p>اقرأ الرمز بصوت واضح في التسجيل: <span className={s.code}>{code}</span></p>
      {phase === 'recording' && <div className={s.row}><span className={s.recDot} aria-hidden="true" /><span className={s.timer}>{elapsed} ث</span></div>}
      {phase === 'preview' && clip && <audio src={clip.url} controls aria-label="معاينة التسجيل" />}
      <div className={s.actions}>
        {phase === 'idle' && <button type="button" className={admin.primaryButton} onClick={start} disabled={disabled}><Mic size={16} aria-hidden="true" />ابدأ التسجيل</button>}
        {phase === 'recording' && <button type="button" className={admin.primaryButton} onClick={stop}><Square size={16} aria-hidden="true" />إيقاف</button>}
        {phase === 'preview' && <button type="button" className={admin.secondaryButton} onClick={redo} disabled={disabled}><RotateCcw size={16} aria-hidden="true" />إعادة التسجيل</button>}
      </div>
      {error && <p className={admin.formError} role="alert">{error}</p>}
    </div>
  );
}
