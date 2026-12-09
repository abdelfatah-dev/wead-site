import { useEffect, useRef, useState } from 'react';
import { Mic, Send, Square, Trash2, X } from 'lucide-react';
import AudioPlayer from './AudioPlayer.jsx';
import { formatDuration, VOICE_MAX_SECONDS } from './chatUtils.js';
import s from './messages.module.css';

// أفضل صيغة يدعمها المتصفح (Chrome/Firefox: webm/opus، Safari: mp4/aac)
function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const type of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']) {
    if (MediaRecorder.isTypeSupported?.(type)) return type;
  }
  return '';
}

const supported = () => Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';

function micError(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
    return 'لم يُسمح باستخدام الميكروفون. اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح ثم حاول مرة أخرى.';
  }
  if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') return 'لم يتم العثور على ميكروفون في هذا الجهاز.';
  if (error?.name === 'NotReadableError') return 'الميكروفون مستخدم في تطبيق آخر. أغلقه ثم حاول مرة أخرى.';
  return 'تعذر بدء التسجيل. حاول مرة أخرى.';
}

// يمر بالمراحل: تسجيل ← معاينة ← إرسال. لا يُعتبر التسجيل جاهزًا إلا بعد اكتمال onstop وتوفر الملف.
export default function VoiceRecorder({ onSend, onClose, onError }) {
  const [phase, setPhase] = useState('starting');
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState(null);
  const recorder = useRef(null);
  const stream = useRef(null);
  const chunks = useRef([]);
  const startedAt = useRef(0);
  const discard = useRef(false);

  useEffect(() => {
    if (!supported()) {
      onError('متصفحك لا يدعم تسجيل الرسائل الصوتية. جرّب متصفح Chrome أو Safari بإصدار حديث.');
      onClose();
      return undefined;
    }
    let cancelled = false;
    discard.current = false; // StrictMode يعيد تشغيل الـeffect: نبدأ دائمًا بحالة نظيفة
    chunks.current = [];
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then((media) => {
        if (cancelled) { media.getTracks().forEach((t) => t.stop()); return; }
        stream.current = media;
        const mimeType = pickMime();
        const rec = new MediaRecorder(media, mimeType ? { mimeType } : undefined);
        recorder.current = rec;
        rec.ondataavailable = (e) => e.data?.size && chunks.current.push(e.data);
        rec.onstop = () => {
          media.getTracks().forEach((t) => t.stop());
          if (discard.current) return;
          const duration = (Date.now() - startedAt.current) / 1000;
          const type = rec.mimeType || mimeType || 'audio/webm';
          const blob = new Blob(chunks.current, { type });
          if (!blob.size || duration < 0.5) {
            onError('التسجيل قصير جدًا. اضغط مطولًا وتحدث ثم أوقف التسجيل.');
            onClose();
            return;
          }
          const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
          setResult({ blob, url: URL.createObjectURL(blob), duration, name: `رسالة-صوتية.${ext}` });
          setPhase('preview');
        };
        startedAt.current = Date.now();
        rec.start(250);
        setPhase('recording');
      })
      .catch((error) => {
        if (cancelled) return;
        onError(micError(error));
        onClose();
      });
    return () => {
      cancelled = true;
      discard.current = true;
      if (recorder.current?.state === 'recording') recorder.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'recording') return undefined;
    const timer = setInterval(() => {
      const seconds = (Date.now() - startedAt.current) / 1000;
      setElapsed(seconds);
      if (seconds >= VOICE_MAX_SECONDS && recorder.current?.state === 'recording') recorder.current.stop();
    }, 200);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => () => result?.url && URL.revokeObjectURL(result.url), [result]);

  const stop = () => { if (recorder.current?.state === 'recording') { setPhase('processing'); recorder.current.stop(); } };
  const cancel = () => { discard.current = true; if (recorder.current?.state === 'recording') recorder.current.stop(); onClose(); };

  if (phase === 'starting' || phase === 'processing') {
    return <div className={s.recorder} role="status"><span className={s.spinner} aria-hidden="true" />{phase === 'starting' ? 'جاري تجهيز الميكروفون...' : 'جاري تجهيز التسجيل...'}</div>;
  }
  if (phase === 'recording') {
    return (
      <div className={s.recorder}>
        <button type="button" className={s.iconBtn} onClick={cancel} aria-label="إلغاء التسجيل"><X size={20} aria-hidden="true" /></button>
        <span className={s.recDot} aria-hidden="true" />
        <span className={s.recTime} role="timer" aria-live="off">{formatDuration(elapsed)}</span>
        <span className={s.recHint}>جاري التسجيل... (الحد {VOICE_MAX_SECONDS / 60} دقائق)</span>
        <button type="button" className={s.recStop} onClick={stop} aria-label="إيقاف التسجيل"><Square size={16} aria-hidden="true" />إيقاف</button>
      </div>
    );
  }
  return (
    <div className={s.recorder}>
      <button type="button" className={s.iconBtn} onClick={cancel} aria-label="حذف التسجيل"><Trash2 size={19} aria-hidden="true" /></button>
      <div className={s.recPreview}><AudioPlayer src={result.url} duration={result.duration} voice tone="out" /></div>
      <button type="button" className={s.sendBtn} onClick={() => { onSend(result); onClose(); }} aria-label="إرسال الرسالة الصوتية"><Send size={19} aria-hidden="true" /></button>
    </div>
  );
}

export function MicButton({ onClick, disabled }) {
  return (
    <button type="button" className={s.sendBtn} onClick={onClick} disabled={disabled} aria-label="تسجيل رسالة صوتية">
      <Mic size={20} aria-hidden="true" />
    </button>
  );
}
