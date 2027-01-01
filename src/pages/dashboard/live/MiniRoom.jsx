import { useEffect, useRef, useState } from 'react';
import { Maximize2, Mic, MicOff, PhoneOff } from 'lucide-react';
import { ScreenView, Tile } from './RoomStage.jsx';
import { screenOf } from './stage.js';
import l from './live.module.css';

const EDGE = 10;

/*
 * النافذة العائمة: من يتكلم الآن، وأزرار الميكروفون والمغادرة، وضغطة ترجع للغرفة.
 * تُسحب لأي مكان وتلتصق بأقرب جانب. fill: التطبيق كله مصغّر في نافذة النظام، والأزرار أزرار النظام.
 */
export default function MiniRoom({ participants, focus, speakers, title, micOn, canMic, onMic, onLeave, onOpen, fill }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const [pos, setPos] = useState(null); // بلا سحب: أسفل الشاشة
  const screen = screenOf(participants);
  const snap = (x, y) => {
    const { offsetWidth: w, offsetHeight: h } = ref.current;
    return { x: x + w / 2 < window.innerWidth / 2 ? EDGE : window.innerWidth - w - EDGE, y: Math.min(Math.max(y, 56), Math.max(56, window.innerHeight - h - 90)) };
  };
  // دوران الهاتف أو لوحة المفاتيح: تبقى داخل الشاشة
  useEffect(() => {
    const fit = () => setPos((p) => p && snap(p.x, p.y));
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  const down = (e) => {
    if (e.target.closest('[data-act]')) return;
    const box = ref.current.getBoundingClientRect();
    drag.current = { dx: e.clientX - box.left, dy: e.clientY - box.top, x: e.clientX, y: e.clientY, moved: false };
    ref.current.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.moved = true;
    setPos({ x: e.clientX - d.dx, y: e.clientY - d.dy, live: true });
  };
  const up = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) setPos(snap(e.clientX - d.dx, e.clientY - d.dy));
    else if (e.type === 'pointerup') onOpen();
  };
  const view = screen ? <ScreenView screen={screen} small /> : focus && <Tile p={focus} speaking={speakers.includes(focus.identity)} />;
  if (fill) return <div className={l.pip}>{view}</div>;
  return (
    <section ref={ref} className={l.mini} aria-label={`الاجتماع الجاري: ${title}`} data-moving={pos?.live || undefined} style={pos ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : undefined}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className={l.miniView}>{view}</div>
      <div className={l.miniBar} data-act>
        <button type="button" onClick={onMic} disabled={!canMic} data-on={micOn || undefined} aria-label={micOn ? 'كتم الميكروفون' : 'تشغيل الميكروفون'}>{micOn ? <Mic size={19} aria-hidden="true" /> : <MicOff size={19} aria-hidden="true" />}</button>
        <button type="button" onClick={onOpen} aria-label="العودة للاجتماع"><Maximize2 size={18} aria-hidden="true" /></button>
        <button type="button" onClick={onLeave} data-danger aria-label="مغادرة الاجتماع"><PhoneOff size={18} aria-hidden="true" /></button>
      </div>
    </section>
  );
}
