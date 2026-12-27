import s from './reset.module.css';

const LATIN = /[٠-٩۰-۹]/g;
const clean = (value) => value.replace(LATIN, (d) => String(d.charCodeAt(0) & 15)).replace(/\D/g, '');

// بعد كود خاطئ، أول رقم جديد يبدأ من جديد.
// خانات الكود: حقل واحد حقيقي فوقها، فاللصق والمسح وقارئ الشاشة تعمل كالمعتاد. state: '' | busy | wrong | right
export default function CodeInput({ id, value, length = 4, onChange, state = '', describedBy }) {
  return (
    <div className={`${s.code} ${s[state] || ''}`} dir="ltr">
      <input id={id} value={value} onChange={(e) => { const next = clean(e.target.value); onChange((state === 'wrong' && next.length > length ? next.slice(length) : next).slice(0, length)); }} readOnly={state === 'busy' || state === 'right'} type="text" inputMode="numeric" autoComplete="one-time-code"
        aria-label={`الكود، ${length} أرقام`} aria-invalid={state === 'wrong' || undefined} aria-describedby={describedBy}
        onSelect={(e) => { const end = e.target.value.length; if (e.target.selectionStart !== end) e.target.setSelectionRange(end, end); }} />
      {Array.from({ length }, (_, i) => <span key={i} aria-hidden="true" className={`${s.cell} ${value[i] ? s.full : ''} ${i === value.length ? s.next : ''}`}>{value[i] && <b>{value[i]}</b>}</span>)}
    </div>
  );
}
