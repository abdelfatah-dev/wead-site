import { createElement } from 'react';
import { CheckSquare } from 'lucide-react';
import { FIELD_TYPES } from './eduUtils.js';
import s from './EducationV2Page.module.css';

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className={s.empty}>
      <span><Icon size={26} aria-hidden="true" /></span>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ rows = 3 }) {
  return <div className={s.skeleton} aria-hidden="true">{Array.from({ length: rows }, (_, i) => <i key={i} />)}</div>;
}

export function TypeIcon({ type, size = 16 }) {
  return createElement(FIELD_TYPES[type]?.icon || CheckSquare, { size, 'aria-hidden': true });
}
