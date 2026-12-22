import { useCallback, useState } from 'react';
import { read, write } from './serviceData.js';

/*
 * ردود فعل العدادات (الأذكار والمسبحة): اهتزاز وصوت بتفضيلين مستقلين محفوظين على الجهاز
 * (نفس تخزين الخدمات العامة waed:guest:*). لا شيء يعمل إلا بعد لمسة المستخدم، فلا مشكلة مع قيود التشغيل التلقائي.
 * الصوت نغمة قصيرة عبر Web Audio بمستوى منخفض — مستقل عن عنصر تلاوة القرآن ولا يكتم أي صوت آخر.
 */
const KEYS = { haptics: 'feedback-haptics', sound: 'feedback-sound' };

export const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

let ctx = null;
function audioContext() {
  const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, start, duration, level) {
  const c = audioContext();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  const t = c.currentTime + start;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(level, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + duration + 0.03);
}

// kind: 'tap' (لمسة عادية خفيفة) | 'complete' (بلوغ الهدف)
export function feedback(kind, { haptics, sound }) {
  if (haptics && canVibrate()) {
    try { navigator.vibrate(kind === 'complete' ? [16, 70, 16, 70, 44] : 8); } catch { /* غير مدعوم */ }
  }
  if (sound) {
    try {
      if (kind === 'complete') { tone(660, 0, 0.22, 0.05); tone(990, 0.13, 0.34, 0.045); } else tone(1150, 0, 0.045, 0.02);
    } catch { /* Web Audio غير متاح */ }
  }
}

export function useFeedbackPrefs() {
  const [haptics, setHapticsState] = useState(() => read(KEYS.haptics, true) !== false);
  const [sound, setSoundState] = useState(() => read(KEYS.sound, false) === true);
  const setHaptics = useCallback((v) => { setHapticsState(v); write(KEYS.haptics, v); }, []);
  const setSound = useCallback((v) => {
    setSoundState(v);
    write(KEYS.sound, v);
    if (v) feedback('tap', { haptics: false, sound: true }); // معاينة النغمة بعد التفعيل (لمسة المستخدم)
  }, []);
  return { haptics, sound, setHaptics, setSound };
}
