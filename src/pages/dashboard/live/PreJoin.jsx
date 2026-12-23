import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, CameraOff, Headphones, Info, Mic, MicOff, Wifi } from 'lucide-react';
import Select from '../../../components/ui/Select.jsx';
import { Btn, Field, Switch } from '../../../components/ui/Controls.jsx';
import l from './live.module.css';

const PERMISSION_HELP = 'رفض المتصفح الوصول. اضغط على رمز القفل بجوار عنوان الموقع ← اسمح بالميكروفون (والكاميرا) ← أعد تحميل الصفحة. يمكنك أيضًا الدخول للاستماع فقط.';

// شاشة ما قبل الدخول: اختيار الأجهزة واختبارها، وحالات رفض الإذن وغياب الأجهزة، والدخول بالصوت فقط أو للاستماع
export default function PreJoin({ meeting, onJoin, busy, videoAllowed }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [devices, setDevices] = useState({ mics: [], cams: [] });
  const [micId, setMicId] = useState('');
  const [camId, setCamId] = useState('');
  const [mic, setMic] = useState(false);
  const [camera, setCamera] = useState(false);
  const [dataSaver, setDataSaver] = useState(() => navigator.connection?.saveData || ['slow-2g', '2g'].includes(navigator.connection?.effectiveType));
  const [problem, setProblem] = useState(() => (navigator.mediaDevices?.getUserMedia ? '' : 'هذا المتصفح لا يدعم الصوت والصورة. استخدم متصفحًا حديثًا (Chrome أو Safari أو Edge).'));
  const [level, setLevel] = useState(0);

  const stop = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; };

  const listDevices = async () => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const mics = all.filter((d) => d.kind === 'audioinput');
      const cams = all.filter((d) => d.kind === 'videoinput');
      setDevices({ mics, cams });
      return { mics, cams };
    } catch { return { mics: [], cams: [] }; }
  };

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) return undefined;
    const first = setTimeout(listDevices, 0); // قائمة الأجهزة بعد أول عرض
    navigator.mediaDevices.addEventListener?.('devicechange', listDevices);
    return () => { clearTimeout(first); navigator.mediaDevices.removeEventListener?.('devicechange', listDevices); stop(); };
  }, []);

  // اختبار: يطلب الإذن فقط عند تفعيل المستخدم للميكروفون أو الكاميرا
  useEffect(() => {
    stop();
    if (!mic && !camera) return undefined;
    let alive = true; let raf = 0; let ctx = null;
    navigator.mediaDevices.getUserMedia({
      audio: mic ? { deviceId: micId ? { exact: micId } : undefined, echoCancellation: true, noiseSuppression: true } : false,
      video: camera ? { deviceId: camId ? { exact: camId } : undefined, width: 640, height: 360 } : false,
    }).then(async (stream) => {
      if (!alive) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      setProblem('');
      const found = await listDevices();
      if (!micId && found.mics[0]) setMicId(stream.getAudioTracks()[0]?.getSettings().deviceId || found.mics[0].deviceId);
      if (!camId && found.cams[0] && camera) setCamId(stream.getVideoTracks()[0]?.getSettings().deviceId || found.cams[0].deviceId);
      if (videoRef.current) videoRef.current.srcObject = camera ? stream : null;
      if (mic && window.AudioContext) {
        ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const loop = () => { analyser.getByteFrequencyData(data); setLevel(Math.min(1, data.reduce((a, b) => a + b, 0) / data.length / 60)); raf = requestAnimationFrame(loop); };
        loop();
      }
    }).catch((e) => {
      if (!alive) return;
      if (e.name === 'NotAllowedError' || e.name === 'SecurityError') setProblem(PERMISSION_HELP);
      else if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') setProblem(camera && !mic ? 'لم نجد كاميرا متصلة. يمكنك الدخول بالصوت فقط.' : 'لم نجد ميكروفونًا متصلًا. يمكنك الدخول للاستماع فقط.');
      else if (e.name === 'NotReadableError') setProblem('الجهاز مستخدم في تطبيق آخر. أغلقه ثم أعد المحاولة.');
      else setProblem('تعذر تشغيل الجهاز. يمكنك الدخول للاستماع فقط.');
      setMic(false); setCamera(false);
    });
    return () => { alive = false; cancelAnimationFrame(raf); ctx?.close(); };
  }, [mic, camera, micId, camId]);

  const join = (opts) => { stop(); onJoin({ mic, camera: camera && videoAllowed, micId, camId, dataSaver, ...opts }); };
  const label = (d, i, kind) => d.label || `${kind} ${i + 1}`;

  return (
    <div className={l.prejoin}>
      <div className={l.preview} data-off={!camera || undefined}>
        {camera ? <video ref={videoRef} autoPlay playsInline muted /> : <span className={l.previewOff}><CameraOff size={34} aria-hidden="true" /><small>الكاميرا مغلقة</small></span>}
        <span className={l.meter} aria-hidden="true"><i style={{ inlineSize: `${Math.round((mic ? level : 0) * 100)}%` }} /></span>
      </div>
      <div className={l.preForm}>
        <h2>{meeting.title}</h2>
        <p className={l.muted}>{meeting.me?.label ? `ستدخل بصفة: ${meeting.me.label}` : 'جاهز للانضمام'}</p>
        <div className={l.deviceToggles}>
          <Btn variant={mic ? 'primary' : 'outline'} icon={mic ? Mic : MicOff} onClick={() => setMic(!mic)} aria-pressed={mic}>{mic ? 'الميكروفون يعمل' : 'تشغيل الميكروفون'}</Btn>
          {videoAllowed && <Btn variant={camera ? 'primary' : 'outline'} icon={camera ? Camera : CameraOff} onClick={() => setCamera(!camera)} aria-pressed={camera}>{camera ? 'الكاميرا تعمل' : 'تشغيل الكاميرا'}</Btn>}
        </div>
        {devices.mics.length > 1 && mic && (
          <Field label="الميكروفون"><Select value={micId} onChange={(e) => setMicId(e.target.value)} aria-label="الميكروفون">{devices.mics.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{label(d, i, 'ميكروفون')}</option>)}</Select></Field>
        )}
        {devices.cams.length > 1 && camera && (
          <Field label="الكاميرا"><Select value={camId} onChange={(e) => setCamId(e.target.value)} aria-label="الكاميرا">{devices.cams.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{label(d, i, 'كاميرا')}</option>)}</Select></Field>
        )}
        <Switch checked={dataSaver} onChange={setDataSaver}><Wifi size={15} aria-hidden="true" /> توفير البيانات: إيقاف فيديو الآخرين والاكتفاء بالصوت</Switch>
        {problem && <p className={l.warn} role="alert"><AlertTriangle size={16} aria-hidden="true" />{problem}</p>}
        {!videoAllowed && <p className={l.muted}><Info size={14} aria-hidden="true" /> هذه الجلسة بالصوت فقط للطلاب.</p>}
        <div className={l.preActions}>
          <Btn large onClick={() => join()} disabled={busy}>{busy ? 'جاري الدخول…' : 'دخول'}</Btn>
          <Btn variant="outline" icon={Headphones} onClick={() => join({ mic: false, camera: false })} disabled={busy}>دخول للاستماع فقط</Btn>
        </div>
        <p className={l.muted}>لن يُفتح الميكروفون أو الكاميرا إلا بضغطك أنت. الجلسة غير مسجلة.</p>
      </div>
    </div>
  );
}
