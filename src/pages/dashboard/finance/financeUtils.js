import { formatDate, formatNumber } from '../../../utils/format.js';

export const money = (value) => `${formatNumber(Number(value || 0))} ج.م`;
const pad = (n) => String(n).padStart(2, '0');
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const monthStart = () => `${monthKey()}-01`;
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const monthLabel = (key) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;

export const CHARGE_STATUS = {
  paid: ['مدفوع', 'success'], partial: ['مدفوع جزئيًا', 'warning'], open: ['مستحق', 'info'],
  overdue: ['متأخر', 'danger'], partial_overdue: ['متأخر (جزئي)', 'danger'],
};
export const BALANCE_STATUS = { overdue: ['متأخر', 'danger'], due: ['مستحق', 'warning'], credit: ['رصيد مقدم', 'success'], clear: ['لا مستحقات', 'info'] };


export function receiptModel(r) {
  return {
    title: `إيصال دفع${r.receiptNo ? ` رقم ${r.receiptNo}` : ''}`,
    fileName: `إيصال-${r.receiptNo || 'دفعة'}`,
    subtitle: `${r.center} — ${formatDate(r.day)}`,
    info: [['الطالب', r.student], ['التاريخ', formatDate(r.day)], ['طريقة الدفع', r.method || '—'], ...(r.recordedBy ? [['المستلم', r.recordedBy]] : [])],
    stats: [['المبلغ المدفوع', money(r.amount)], ['المستحق بعد الدفعة', money(r.balanceAfter.due)], ['رصيد مقدم', money(r.balanceAfter.credit)]],
    tables: [],
    footer: `${r.center}${r.status === 'voided' ? ' — هذا الإيصال ملغى' : ''}`,
  };
}

