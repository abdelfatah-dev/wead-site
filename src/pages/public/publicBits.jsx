import { useEffect, useRef, useState } from 'react';
import s from './PublicHome.module.css';

// أجزاء مشتركة بين الصفحة الرئيسية وصفحة المبادرة
// ظهور تدريجي خفيف عند التمرير (يُلغى مع تقليل الحركة من CSS)
export function Reveal({ as: Tag = 'section', className = '', children, ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(() => !('IntersectionObserver' in window));
  useEffect(() => {
    const node = ref.current;
    if (!node || shown) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); observer.disconnect(); }
    }, { rootMargin: '0px 0px -8% 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [shown]);
  return <Tag ref={ref} className={`${className} ${s.reveal} ${shown ? s.shown : ''}`} {...rest}>{children}</Tag>;
}

export function SectionHead({ eyebrow, title, text, start }) {
  return (
    <header className={`${s.sectionHead} ${start ? s.headStart : ''}`}>
      {eyebrow && <span className={s.eyebrow}>{eyebrow}</span>}
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </header>
  );
}
