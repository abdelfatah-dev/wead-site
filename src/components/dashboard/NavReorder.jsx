import { useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
import styles from './Sidebar.module.css';

const STEP = 50; // ارتفاع الصف 46 + المسافة 4 (نفس .list)
const EDGE = 48;
const clamp = (n, max) => Math.max(0, Math.min(max, n));

/**
 * قائمة قابلة للترتيب بالسحب (ماوس: من أي مكان في الصف، لمس: من المقبض حتى يظل التمرير متاحًا)
 * أو من الكيبورد بالأسهم. لا تحفظ شيئًا بنفسها: onChange يستقبل الترتيب الجديد.
 */
export default function NavReorder({ items, onChange }) {
  const list = useRef(null);
  const pointer = useRef(null);
  const focusKey = useRef(null);
  const [drag, setDrag] = useState(null); // { key, from, y }
  const [said, setSaid] = useState('');
  const last = items.length - 1;
  const to = drag ? clamp(Math.round(drag.y / STEP), last) : -1;

  const move = (from, target) => {
    if (from === target) return;
    const next = [...items];
    next.splice(target, 0, ...next.splice(from, 1));
    setSaid(`${items[from].label}: الموضع ${target + 1} من ${items.length}`);
    onChange(next);
  };

  // نقل عنصر في الصفحة يفقده التركيز؛ نعيده حتى تستمر الأسهم
  useEffect(() => {
    if (!focusKey.current) return;
    list.current?.querySelector(`[data-key="${focusKey.current}"] button`)?.focus();
    focusKey.current = null;
  }, [items]);

  const place = () => {
    const p = pointer.current;
    if (!p) return;
    const y = clamp(p.clientY - list.current.getBoundingClientRect().top - p.grab, last * STEP);
    setDrag({ key: p.key, from: p.from, y });
  };

  // تمرير القائمة تلقائيًا عند الاقتراب من أولها أو آخرها أثناء السحب
  const dragging = Boolean(drag);
  useEffect(() => {
    if (!dragging) return undefined;
    const scroller = list.current.closest('nav');
    let frame = requestAnimationFrame(function tick() {
      const box = scroller.getBoundingClientRect();
      const y = pointer.current?.clientY ?? 0;
      const speed = y < box.top + EDGE ? -7 : y > box.bottom - EDGE ? 7 : 0;
      const before = scroller.scrollTop;
      if (speed) scroller.scrollTop += speed;
      if (scroller.scrollTop !== before) place();
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- الحلقة تقرأ من ref وتعمل طوال السحب فقط
  }, [dragging]);

  const start = (event, index) => {
    if (event.button !== 0 || pointer.current) return;
    if (event.pointerType !== 'mouse' && !event.target.closest('button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const top = event.currentTarget.getBoundingClientRect().top;
    pointer.current = { id: event.pointerId, key: items[index].key, from: index, grab: event.clientY - top, clientY: event.clientY };
    place();
  };
  const track = (event) => {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current.clientY = event.clientY;
    place();
  };
  const finish = (event, commit) => {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current = null;
    if (commit && drag) move(drag.from, to);
    setDrag(null);
  };

  const offset = (index) => {
    if (!drag) return undefined;
    if (index === drag.from) return drag.y - index * STEP;
    if (index > drag.from && index <= to) return -STEP;
    if (index < drag.from && index >= to) return STEP;
    return 0;
  };

  return (
    <>
      <ul ref={list} className={`${styles.list} ${styles.reorder} ${drag ? styles.sorting : ''}`}>
        {items.map(({ key, label, icon: Icon }, index) => (
          <li
            key={key}
            data-key={key}
            className={`${styles.row} ${drag?.key === key ? styles.dragged : ''}`}
            style={drag ? { transform: `translateY(${offset(index)}px)` } : undefined}
            onPointerDown={(e) => start(e, index)}
            onPointerMove={track}
            onPointerUp={(e) => finish(e, true)}
            onPointerCancel={(e) => finish(e, false)}
          >
            <Icon size={20} className={styles.icon} aria-hidden="true" />
            <span className={styles.label}>{label}</span>
            <button
              type="button"
              className={styles.handle}
              aria-label={`نقل ${label}، استخدم السهم لأعلى أو لأسفل`}
              onKeyDown={(e) => {
                const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
                if (!step) return;
                e.preventDefault();
                focusKey.current = key;
                move(index, clamp(index + step, last));
              }}
            >
              <GripVertical size={20} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <span className={styles.srOnly} role="status">{said}</span>
    </>
  );
}
