import { Children, Fragment, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { normalizeSearch } from '../../utils/search.js';
import styles from './Select.module.css';

/*
 * قائمة اختيار موحدة بهوية واعد، بديل مباشر لـ<select>:
 *   <Select value={v} onChange={(e) => set(e.target.value)} aria-label="..."> <option value="">...</option> ... </Select>
 * - نفس عناصر <option> ونفس onChange(event) ← تحويل الصفحات الحالية بدون تغيير منطق النماذج.
 * - البحث يظهر تلقائيًا للقوائم الطويلة (أكتر من SEARCH_THRESHOLD) أو بـsearchable.
 * - القائمة في portal بموضع ثابت ← لا تُقص داخل الحاويات أو النوافذ.
 * - required يعمل بتحقق المتصفح الأصلي عبر input مخفي.
 */
const SEARCH_THRESHOLD = 10;
const MAX_RENDERED = 300; // القوائم الطويلة جدًا: نعرض أول 300 نتيجة ونطلب تضييق البحث

const textOf = (node) => {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf(node.props.children);
  return '';
};

function readOptions(children, out = []) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === Fragment) { readOptions(child.props.children, out); return; }
    if (child.type === 'option') {
      const label = textOf(child.props.children).replace(/\s+/g, ' ').trim();
      const value = child.props.value === undefined ? label : String(child.props.value);
      // منع التكرار: أول خيار بنفس القيمة هو المعتمد
      if (!out.some((item) => item.value === value)) out.push({ value, label, disabled: Boolean(child.props.disabled) });
    }
  });
  return out;
}

export default function Select({
  value, onChange, children, disabled = false, required = false, name, id, className = '',
  searchable, searchPlaceholder = 'اكتب للبحث...', emptyText = 'لا توجد نتائج مطابقة', clearable,
  'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, 'aria-describedby': ariaDescribedBy,
}) {
  const options = useMemo(() => readOptions(children), [children]);
  const current = String(value ?? '');
  const selected = options.find((item) => item.value === current);
  const withSearch = searchable ?? options.length > SEARCH_THRESHOLD;
  const emptyOption = options.find((item) => item.value === '' && !item.disabled);
  const canClear = (clearable ?? withSearch) && Boolean(emptyOption) && current !== '' && !disabled;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [place, setPlace] = useState(null);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const popRef = useRef(null);
  const searchRef = useRef(null);
  const typeahead = useRef({ text: '', at: 0 });
  const uid = useId();
  const listId = `${uid}-list`;
  const optionId = (index) => `${uid}-opt-${index}`;

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return options;
    return options.filter((item) => normalizeSearch(item.label).includes(q));
  }, [options, query]);
  const shown = filtered.slice(0, MAX_RENDERED);

  const emit = useCallback((next) => {
    if (next === current) return;
    const target = { value: next, name };
    onChange?.({ target, currentTarget: target, type: 'change' });
  }, [current, name, onChange]);

  const close = useCallback((focusTrigger = true) => {
    setOpen(false);
    setQuery('');
    if (focusTrigger) triggerRef.current?.focus();
  }, []);

  const openList = () => {
    if (disabled) return;
    const index = options.findIndex((item) => item.value === current);
    setActive(index >= 0 ? index : options.findIndex((item) => !item.disabled));
    setOpen(true);
  };

  const choose = (item) => {
    if (!item || item.disabled) return;
    emit(item.value);
    close();
  };

  // الموضع: تحت الزر أو فوقه حسب المساحة، ومحاذاة RTL، وضمن حدود الشاشة
  const measure = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const vw = window.innerWidth; const vh = window.innerHeight; const gap = 6; const margin = 8;
    const width = Math.min(Math.max(rect.width, 220), vw - margin * 2);
    const rtl = getComputedStyle(triggerRef.current).direction === 'rtl';
    let left = rtl ? rect.right - width : rect.left;
    left = Math.min(Math.max(left, margin), vw - margin - width);
    const below = vh - rect.bottom - gap - margin;
    const above = rect.top - gap - margin;
    const wanted = Math.min(340, (withSearch ? 56 : 0) + options.length * 42 + 12);
    const up = below < Math.min(wanted, 220) && above > below;
    const maxHeight = Math.max(140, Math.min(340, up ? above : below));
    const dir = rtl ? 'rtl' : 'ltr';
    setPlace(up
      ? { left, width, bottom: vh - rect.top + gap, maxHeight, dir }
      : { left, width, top: rect.bottom + gap, maxHeight, dir });
  }, [options.length, withSearch]);

  useLayoutEffect(() => { if (open) measure(); }, [open, measure]);

  useEffect(() => {
    if (!open) return undefined;
    const onScroll = (event) => { if (!popRef.current?.contains(event.target)) measure(); };
    const onDown = (event) => {
      if (rootRef.current?.contains(event.target) || popRef.current?.contains(event.target)) return;
      close(false);
    };
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', onScroll, true);
    document.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, measure, close]);

  useEffect(() => {
    if (open && withSearch) searchRef.current?.focus({ preventScroll: true });
  }, [open, withSearch]);

  // إبقاء العنصر النشط ظاهرًا أثناء التنقل بالأسهم
  useEffect(() => {
    if (!open || active < 0) return;
    document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' });
  });

  const move = (from, step) => {
    if (!shown.length) return -1;
    let index = from;
    for (let i = 0; i < shown.length; i += 1) {
      index = (index + step + shown.length) % shown.length;
      if (!shown[index].disabled) return index;
    }
    return -1;
  };

  const onKeyDown = (event) => {
    const { key } = event;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) { event.preventDefault(); openList(); }
      return;
    }
    if (key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (key === 'Tab') { close(false); return; }
    if (key === 'ArrowDown') { event.preventDefault(); setActive((a) => move(a, 1)); return; }
    if (key === 'ArrowUp') { event.preventDefault(); setActive((a) => move(a < 0 ? 0 : a, -1)); return; }
    if (key === 'Home') { event.preventDefault(); setActive(move(-1, 1)); return; }
    if (key === 'End') { event.preventDefault(); setActive(move(shown.length, -1)); return; }
    if (key === 'Enter' || (key === ' ' && !withSearch)) { event.preventDefault(); choose(shown[active]); return; }
    // بحث بالحروف في القوائم القصيرة (بدون خانة بحث)
    if (!withSearch && key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      const t = typeahead.current;
      t.text = now - t.at > 700 ? key : t.text + key;
      t.at = now;
      const q = normalizeSearch(t.text);
      const index = shown.findIndex((item) => !item.disabled && normalizeSearch(item.label).startsWith(q));
      if (index >= 0) setActive(index);
    }
  };

  const onSearch = (event) => {
    const next = event.target.value;
    setQuery(next);
    const q = normalizeSearch(next);
    setActive(options.filter((item) => !q || normalizeSearch(item.label).includes(q)).slice(0, MAX_RENDERED).findIndex((item) => !item.disabled));
  };

  const display = selected?.label || '';
  const placeholder = !selected || selected.value === '';

  return (
    <span ref={rootRef} className={`${styles.root} ${disabled ? styles.isDisabled : ''}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`${styles.trigger} ${open ? styles.open : ''} ${className}`}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !withSearch && active >= 0 ? optionId(active) : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
      >
        <span className={`${styles.value} ${placeholder ? styles.placeholder : ''}`}>{display || ' '}</span>
        {canClear && (
          <span
            className={styles.clear}
            role="button"
            tabIndex={-1}
            aria-label="مسح الاختيار"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); emit(''); triggerRef.current?.focus(); }}
          >
            <X size={14} aria-hidden="true" />
          </span>
        )}
        <ChevronDown size={16} className={styles.chevron} aria-hidden="true" />
      </button>
      <input
        className={styles.native}
        tabIndex={-1}
        aria-hidden="true"
        name={name}
        value={current}
        required={required}
        disabled={disabled}
        onChange={() => {}}
        onFocus={() => triggerRef.current?.focus()}
      />
      {open && place && createPortal(
        <div
          ref={popRef}
          className={styles.popover}
          style={{ left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight }}
          dir={place.dir}
        >
          {withSearch && (
            <div className={styles.searchRow}>
              <Search size={15} aria-hidden="true" />
              <input
                ref={searchRef}
                className={styles.search}
                value={query}
                onChange={onSearch}
                onKeyDown={onKeyDown}
                placeholder={searchPlaceholder}
                role="searchbox"
                aria-label={searchPlaceholder}
                aria-controls={listId}
                aria-activedescendant={active >= 0 ? optionId(active) : undefined}
                autoComplete="off"
              />
            </div>
          )}
          <ul ref={listRef} id={listId} role="listbox" className={styles.list} aria-label={ariaLabel} tabIndex={-1}>
            {shown.map((item, index) => {
              const isSelected = item.value === current;
              return (
                <li
                  key={item.value || `empty-${index}`}
                  id={optionId(index)}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={item.disabled || undefined}
                  className={`${styles.option} ${index === active ? styles.active : ''} ${isSelected ? styles.selected : ''} ${item.disabled ? styles.disabled : ''}`}
                  onPointerMove={() => !item.disabled && index !== active && setActive(index)}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => choose(item)}
                >
                  <span className={styles.optionLabel}>{item.label}</span>
                  {isSelected && <Check size={15} aria-hidden="true" className={styles.check} />}
                </li>
              );
            })}
            {!shown.length && <li className={styles.empty} role="presentation">{emptyText}</li>}
            {filtered.length > MAX_RENDERED && <li className={styles.more} role="presentation">يوجد {filtered.length - MAX_RENDERED} نتيجة أخرى، اكتب للتضييق</li>}
          </ul>
        </div>,
        document.body
      )}
    </span>
  );
}
