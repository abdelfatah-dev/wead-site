export const GENDER_LABELS = { male: 'ذكر', female: 'أنثى' };
export const GENDER_OPTIONS = [['male', 'ذكر'], ['female', 'أنثى']];
export const ACTIVE_OPTIONS = [['true', 'نشط'], ['false', 'متوقف']];

// yyyy-mm-dd بالتوقيت المحلي لحقول <input type="date">
export function toInputDate(value) {
  if (!value) return '';
  const date = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// useLoader انتقل إلى hooks/useLoader.js ليُستخدم في كل الصفحات
export { useLoader } from '../../../hooks/useLoader.js';

// العمليات الجماعية على الطلاب
export const BULK_LABELS = {
  assign: 'توزيع على حلقة',
  unassign: 'إلغاء الإسناد من الحلقة',
  deactivate: 'إيقاف الطلاب',
  activate: 'إعادة تفعيل الطلاب',
};
