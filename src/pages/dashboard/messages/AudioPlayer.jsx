import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { formatDuration } from './chatUtils.js';
import s from './messages.module.css';

// مشغل صوتي مثل واتساب: تشغيل/إيقاف، شريط موضع قابل للسحب (لمس + لوحة مفاتيح)، المدة، وسرعة التشغيل
export default function AudioPlayer({ src, duration: knownDuration, loading, error, onRequest, voice = false, tone = 'in' }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(knownDuration || 0);
  const [rate, setRate] = useState(1);
  // ضغط تشغيل قبل تحميل الملف: نشغله تلقائيًا أول ما يجهز
  const wantPlay = useRef(false);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !src || !wantPlay.current) return;
    wantPlay.current = false;
    el.play().catch(() => {});
  }, [src]);

  const toggle = () => {
    const el = audioRef.current;
    if (!src) { onRequest?.(); wantPlay.current = true; return; }
    if (el.paused) el.play().catch(() => {}); else el.pause();
  };
  const seek = (value) => {
    const el = audioRef.current;
    if (el && src && Number.isFinite(value)) el.currentTime = value;
    setCurrent(value);
  };
  const total = duration || knownDuration || 0;
  const cycleRate = () => {
    const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  return (
    <div className={`${s.audio} ${tone === 'out' ? s.audioOut : ''}`}>
      <button type="button" className={s.playBtn} onClick={toggle} disabled={loading} aria-label={playing ? 'إيقاف مؤقت' : voice ? 'تشغيل الرسالة الصوتية' : 'تشغيل الملف الصوتي'}>
        {loading ? <span className={s.spinner} aria-hidden="true" /> : playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
      </button>
      <div className={s.audioBody}>
        <input
          type="range"
          className={s.seek}
          min={0}
          max={total || 0}
          step={0.1}
          value={Math.min(current, total || 0)}
          onChange={(e) => seek(Number(e.target.value))}
          disabled={!total}
          aria-label="موضع التشغيل"
          aria-valuetext={`${formatDuration(current)} من ${formatDuration(total)}`}
          style={{ '--progress': total ? `${(Math.min(current, total) / total) * 100}%` : '0%' }}
        />
        <div className={s.audioMeta}>
          <span>{playing || current ? formatDuration(current) : formatDuration(total)}</span>
          {error ? <span className={s.audioError}>{error}</span> : <span>{voice ? 'رسالة صوتية' : 'ملف صوتي'}</span>}
        </div>
      </div>
      <button type="button" className={s.rateBtn} onClick={cycleRate} aria-label={`سرعة التشغيل ${rate}x`}>{rate}x</button>
      {src && (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => { setPlaying(false); setCurrent(0); }}
          onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
            e.currentTarget.playbackRate = rate;
          }}
        />
      )}
    </div>
  );
}
