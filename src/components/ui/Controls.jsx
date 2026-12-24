import { forwardRef, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus, X } from 'lucide-react';
import c from './controls.module.css';

/*
 * عناصر تحكم واعد الموحدة (بديل عناصر المتصفح الافتراضية):
 *   <IconButton label="…" icon={Play} />            زر أيقونة بحجم لمس 44px وتسمية لقارئ الشاشة
 *   <Stepper value onChange min max label />        عداد رقمي بأزرار − / +
 *   <Slider value onChange min max step label />    شريط تمرير بهوية واعد
 *   <Segmented value onChange options label />      اختيار مقسّم (radiogroup)
 *   <Sheet title onClose footer>…</Sheet>           حوار على الكمبيوتر ونافذة سفلية على الموبايل
 *   <Switch checked onChange>…</Switch>             مفتاح تبديل
 */
const join = (...names) => names.filter(Boolean).join(' ');

export function IconButton({ icon: Icon, label, size = 20, variant, small, className, ...props }) {
  return (
    <button type="button" className={join(c.iconBtn, variant && c[variant], small && c.sm, className)} aria-label={label} title={label} {...props}>
      <Icon size={size} aria-hidden="true" />
    </button>
  );
}

export function Btn({ variant = 'primary', icon: Icon, block, large, className, children, as: Tag = 'button', ...props }) {
  const extra = Tag === 'button' ? { type: props.type || 'button' } : {};
  return (
    <Tag className={join(c.btn, c[variant], block && c.block, large && c.lg, className)} {...extra} {...props}>
      {Icon && <Icon size={18} aria-hidden="true" />}
      {children}
    </Tag>
  );
}

export function Field({ label, help, htmlFor, children }) {
  return (
    <div className={c.field}>
      {label && <label className={c.label} htmlFor={htmlFor}>{label}</label>}
      {children}
      {help && <p className={c.help}>{help}</p>}
    </div>
  );
}

export const Input = forwardRef(function Input({ className, invalid, ...props }, ref) {
  return <input ref={ref} className={join(c.input, invalid && c.invalid, className)} aria-invalid={invalid || undefined} {...props} />;
});

export const TextArea = forwardRef(function TextArea({ className, invalid, rows = 3, ...props }, ref) {
  return <textarea ref={ref} rows={rows} className={join(c.input, c.textarea, invalid && c.invalid, className)} aria-invalid={invalid || undefined} {...props} />;
});

// خيارات متعددة كرقائق قابلة للتبديل (بديل مجموعات checkbox الطويلة)
export function ChipToggle({ options, value = [], onChange, label, disabled }) {
  return (
    <div className={c.chipGroup} role="group" aria-label={label}>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button key={o.value} type="button" aria-pressed={on} disabled={disabled} onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 100, step = 1, label, id }) {
  const n = value === '' || !Number.isFinite(Number(value)) ? min : Number(value);
  const set = (v) => onChange(Math.min(max, Math.max(min, Math.round(v === '' || !Number.isFinite(Number(v)) ? min : Number(v)))));
  return (
    <div className={c.stepper} role="group" aria-label={label}>
      <button type="button" onClick={() => set(n + step)} disabled={n >= max} aria-label={`زيادة ${label || ''}`}><Plus size={18} aria-hidden="true" /></button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        onBlur={(e) => set(e.target.value)}
        onFocus={(e) => e.target.select()}
      />
      <button type="button" onClick={() => set(n - step)} disabled={n <= min} aria-label={`إنقاص ${label || ''}`}><Minus size={18} aria-hidden="true" /></button>
    </div>
  );
}

export function Slider({ value, onChange, min = 0, max = 100, step = 1, label, valueText, onDark, className, ...props }) {
  const pct = max > min ? ((Number(value) - min) / (max - min)) * 100 : 0;
  return (
    <input
      type="range"
      className={join(c.slider, onDark && c.onDark, className)}
      style={{ '--fill': `${Math.max(0, Math.min(100, pct))}%` }}
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={label}
      aria-valuetext={valueText}
      onChange={(e) => onChange(Number(e.target.value))}
      {...props}
    />
  );
}

export function Segmented({ value, onChange, options, label, full, role = 'radiogroup' }) {
  const ref = useRef(null);
  const tabs = role === 'tablist';
  // إبقاء الخيار النشط ظاهرًا عند تمرير الشريط أفقيًا على الشاشات الضيقة
  useEffect(() => {
    const box = ref.current;
    const el = box?.querySelector('[aria-checked="true"],[aria-selected="true"]');
    if (!el || box.scrollWidth <= box.clientWidth) return;
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (r.left < b.left || r.right > b.right) box.scrollLeft += r.left - b.left - (b.width - r.width) / 2;
  }, [value]);
  const onKey = (e) => {
    const keys = { ArrowLeft: 1, ArrowRight: -1, Home: 'first', End: 'last' }; // RTL: اليسار = التالي
    if (!(e.key in keys)) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const k = keys[e.key];
    const next = k === 'first' ? 0 : k === 'last' ? options.length - 1 : (i + k + options.length) % options.length;
    onChange(options[next].value);
    ref.current?.children[next]?.focus();
  };
  return (
    <div ref={ref} className={join(c.segmented, full && c.full)} role={role} aria-label={label} onKeyDown={onKey}>
      {options.map((o) => {
        const on = o.value === value;
        const Icon = o.icon;
        return (
          <button
            key={String(o.value)}
            type="button"
            role={tabs ? 'tab' : 'radio'}
            {...(tabs ? { 'aria-selected': on, 'aria-controls': o.controls } : { 'aria-checked': on })}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
          >
            {Icon && <Icon size={16} aria-hidden="true" />}
            {o.label}
            {o.count !== undefined && <span className={c.segCount}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ checked, onChange, children }) {
  return (
    <label className={c.switch}>
      <span>{children}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={c.switchTrack} aria-hidden="true" />
    </label>
  );
}

export function Sheet({ title, subtitle, onClose, footer, wide, children }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  const titleId = useId();
  useEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll('button:not(:disabled),input:not(:disabled),a[href],[tabindex="0"]')].filter((x) => x.offsetParent);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; previous?.focus?.({ preventScroll: true }); };
  }, []);
  return createPortal(
    <div className={c.sheetBackdrop} data-print="hide" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={join(c.sheet, wide && c.wide)} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <span className={c.grabber} aria-hidden="true" />
        <header className={c.sheetHead}>
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <IconButton icon={X} label="إغلاق" variant="ghost" onClick={onClose} />
        </header>
        <div className={c.sheetBody}>{children}</div>
        {footer && <footer className={c.sheetFoot}>{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
