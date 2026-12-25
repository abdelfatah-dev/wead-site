import s from './Loader.module.css';

/*
 * علامة التحميل الموحدة في واعد: نجمة ثمانية تدور بهدوء حول نقطة ذهبية.
 *   <Loader text="جاري تحميل الطلبات" />      داخل بطاقة أو صفحة
 *   <Loader inline text="…" />                داخل سطر
 *   <Loader page text="…" />                  صفحة كاملة أثناء فتحها
 *   <SkeletonCards count={3} />               هيكل بطاقات بنفس مقاس المحتوى القادم (بلا قفزات)
 */
export function LoaderMark({ size = 40 }) {
  return (
    <svg className={s.mark} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <g className={s.star}>
        <rect x="11" y="11" width="26" height="26" rx="4" />
        <rect x="11" y="11" width="26" height="26" rx="4" transform="rotate(45 24 24)" />
      </g>
      <circle className={s.dot} cx="24" cy="24" r="5" />
    </svg>
  );
}

const clean = (text) => (typeof text === 'string' ? text.replace(/[.…\s]+$/, '') : text);

export default function Loader({ text = 'جاري التحميل', inline, page, className = '' }) {
  return (
    <div className={`${s.loader} ${inline ? s.inline : ''} ${page ? s.page : ''} ${className}`} role="status">
      <LoaderMark size={inline ? 20 : page ? 56 : 40} />
      <span>{clean(text)}</span>
    </div>
  );
}

export function SkeletonCards({ count = 3, height = 220, className = '' }) {
  return <div className={`${s.cards} ${className}`} aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} style={{ height }} />)}</div>;
}
