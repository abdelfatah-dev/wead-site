import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Select from './Select.jsx';
import c from './Calendar.module.css';

/*
 * تقويم واعد (بديل منتقي التاريخ الافتراضي): <Calendar value="2026-01-31" onChange min max counts={{ '2026-01-31': 2 }} />
 * TimePicker: <TimePicker value="17:30" onChange /> — ساعة ودقيقة وص/م.
 * الأيام نصوص YYYY-MM-DD؛ الأسبوع يبدأ السبت.
 */
const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);
const WEEK = [['س', 'السبت'], ['ح', 'الأحد'], ['ن', 'الاثنين'], ['ث', 'الثلاثاء'], ['ر', 'الأربعاء'], ['خ', 'الخميس'], ['ج', 'الجمعة']];
const utc = (day) => new Date(`${day}T12:00:00Z`);
const iso = (date) => date.toISOString().slice(0, 10);
const monthOf = (day) => day.slice(0, 7);
const shiftMonth = (month, n) => { const d = utc(`${month}-01`); d.setUTCMonth(d.getUTCMonth() + n); return monthOf(iso(d)); };
const monthName = new Intl.DateTimeFormat('ar-EG', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const fullName = new Intl.DateTimeFormat('ar-EG', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });

export default function Calendar({ value, onChange, min, max, today, counts = {}, label = 'اختيار التاريخ' }) {
  const [month, setMonth] = useState(() => monthOf(value || today || iso(new Date())));
  const first = utc(`${month}-01`);
  const lead = (first.getUTCDay() + 1) % 7;
  const size = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  return (
    <div className={c.calendar} role="group" aria-label={label}>
      <header>
        <button type="button" aria-label="الشهر السابق" disabled={Boolean(min) && prev < monthOf(min)} onClick={() => setMonth(prev)}><ChevronRight size={20} aria-hidden="true" /></button>
        <strong aria-live="polite">{monthName.format(first)}</strong>
        <button type="button" aria-label="الشهر التالي" disabled={Boolean(max) && next > monthOf(max)} onClick={() => setMonth(next)}><ChevronLeft size={20} aria-hidden="true" /></button>
      </header>
      <div className={c.days}>
        {WEEK.map(([short, long]) => <abbr key={long} title={long}>{short}</abbr>)}
        {Array.from({ length: size }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, '0')}`;
          const count = counts[day] || 0;
          return (
            <button
              key={day} type="button" style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
              disabled={(min && day < min) || (max && day > max)} aria-pressed={day === value} data-today={day === today || undefined}
              aria-label={`${fullName.format(utc(day))}${count ? ` — ${ar(count)} مواعيد` : ''}`} onClick={() => onChange(day)}
            >
              {ar(i + 1)}{count > 0 && <i aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TimePicker({ value, onChange }) {
  const [h, m] = value.split(':').map(Number);
  const pm = h >= 12;
  const set = (hour12, minute, isPm) => onChange(`${String((hour12 % 12) + (isPm ? 12 : 0)).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
  const hour = h % 12 || 12;
  const minutes = [...new Set([...Array.from({ length: 12 }, (_, i) => i * 5), m])].sort((a, b) => a - b);
  return (
    <div className={c.time} role="group" aria-label="الساعة">
      <Select value={String(hour)} onChange={(e) => set(Number(e.target.value), m, pm)} aria-label="الساعة">
        {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={String(i + 1)}>{ar(i + 1)}</option>)}
      </Select>
      <span aria-hidden="true">:</span>
      <Select value={String(m)} onChange={(e) => set(hour, Number(e.target.value), pm)} aria-label="الدقيقة">
        {minutes.map((x) => <option key={x} value={String(x)}>{ar(String(x).padStart(2, '0'))}</option>)}
      </Select>
      <Select value={pm ? 'pm' : 'am'} onChange={(e) => set(hour, m, e.target.value === 'pm')} aria-label="صباحًا أو مساءً">
        <option value="am">صباحًا</option>
        <option value="pm">مساءً</option>
      </Select>
    </div>
  );
}
