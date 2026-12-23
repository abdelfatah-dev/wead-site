import { ar } from '../education/eduUtils.js';
import { formatDay } from '../../../utils/education.js';

export const KIND = { weekly: 'أسبوعي', monthly: 'شهري', custom: 'فترة مخصصة' };
export const STATUS = { draft: ['مسودة', 'warning'], published: ['منشور', 'success'] };
export const periodText = (r) => (r?.from ? `${formatDay(r.from, { weekday: false })} – ${formatDay(r.to, { weekday: false, year: true })}` : '');
// النسبة غير المتاحة (لا حضور قابل للاحتساب) ليست صفرًا
export const rateText = (v) => (v === null || v === undefined ? 'لا توجد بيانات' : `${ar(v)}٪`);
// الفرق عن الفترة السابقة — يُعرض فقط عند وجود قيمتين فعليتين
export function delta(now, before, unit = '') {
  if (now === null || now === undefined || before === null || before === undefined) return null;
  const d = Math.round((now - before) * 10) / 10;
  if (!d) return { text: 'بدون تغيير', tone: 'neutral' };
  return { text: `${d > 0 ? '+' : '−'}${ar(Math.abs(d))}${unit} عن الفترة السابقة`, tone: d > 0 ? 'up' : 'down' };
}
