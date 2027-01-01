import { useEffect, useLayoutEffect, useRef } from 'react';
import s from './messages.module.css';

const GAP = 8;

// خيارات الرسالة والتفاعلات: تفتح أسفل النقاط، أو فوقها لو لا مكان، وتبقى كاملة داخل مساحة الرسائل
export default function MessageMenu({ onClose, children }) {
  const ref = useRef(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useLayoutEffect(() => {
    const menu = ref.current;
    const button = menu.parentElement.querySelector(`.${s.moreBtn}`);
    const area = menu.closest(`.${s.messages}`);
    const place = () => {
      const { left, right, top: start, bottom: end } = area.getBoundingClientRect();
      const box = { left, right, width: right - left, top: Math.max(0, start), bottom: Math.min(window.innerHeight, end) }; // الظاهر منها فقط
      box.height = box.bottom - box.top;
      const at = button.getBoundingClientRect();
      if (at.bottom < box.top || at.top > box.bottom) { close.current(); return; }
      Object.assign(menu.style, { left: '0px', top: '0px', maxWidth: `${box.width - GAP * 2}px`, maxHeight: `${box.height - GAP * 2}px` });
      const { offsetWidth: w, offsetHeight: h } = menu;
      const zero = menu.getBoundingClientRect(); // موضع الصفر الفعلي للعناصر المثبتة
      const fit = (value, from, to) => Math.max(from, Math.min(value, to));
      const below = at.bottom + 4;
      const top = below + h <= box.bottom - GAP ? below : at.top - 4 - h;
      menu.style.top = `${fit(top, box.top + GAP, box.bottom - GAP - h) - zero.top}px`;
      menu.style.left = `${fit(at.left, box.left + GAP, box.right - GAP - w) - zero.left}px`;
    };
    place();
    area.addEventListener('scroll', place, { passive: true });
    window.addEventListener('scroll', place, { passive: true });
    const watch = new ResizeObserver(place); // لوحة المفاتيح أو لف الهاتف
    watch.observe(area);
    return () => { area.removeEventListener('scroll', place); window.removeEventListener('scroll', place); watch.disconnect(); };
  }, []);
  return <div ref={ref} className={s.menu} role="menu">{children}</div>;
}
