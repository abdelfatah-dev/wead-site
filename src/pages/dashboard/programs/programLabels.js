// تسميات البرامج والتسجيل (Phase 04)
export const PROGRAM_STATUS = {
  draft: { label: 'مسودة', tone: 'neutral' },
  open: { label: 'مفتوح للتسجيل', tone: 'success' },
  closed: { label: 'التسجيل مغلق', tone: 'info' },
  running: { label: 'جارٍ', tone: 'info' },
  completed: { label: 'مكتمل', tone: 'neutral' },
  paused: { label: 'متوقف', tone: 'warning' },
};
export const DELIVERY = { in_person: 'حضوري', online: 'أونلاين', hybrid: 'مختلط' };
export const ENROLLMENT_STATUS = {
  requested: { label: 'طلب جديد', tone: 'warning' },
  under_review: { label: 'قيد المراجعة', tone: 'warning' },
  awaiting_group: { label: 'في انتظار التوزيع', tone: 'info' },
  enrolled: { label: 'ملتحق', tone: 'success' },
  suspended: { label: 'موقوف', tone: 'danger' },
  completed: { label: 'مكتمل', tone: 'neutral' },
  withdrawn: { label: 'منسحب', tone: 'neutral' },
  rejected: { label: 'مرفوض', tone: 'danger' },
};
// العمليات الجماعية على التسجيلات
export const BULK_ACTIONS = [
  { value: 'accept', label: 'قبول الطلبات', group: 'optional' },
  { value: 'request_info', label: 'طلب معلومات إضافية', message: true },
  { value: 'reject', label: 'رفض', message: 'optional' },
  { value: 'assign', label: 'توزيع على مجموعة', group: 'required' },
  { value: 'transfer', label: 'نقل إلى مجموعة أخرى', group: 'required' },
  { value: 'suspend', label: 'إيقاف' },
  { value: 'reactivate', label: 'إعادة تفعيل' },
  { value: 'complete', label: 'إكمال البرنامج' },
  { value: 'withdraw', label: 'انسحاب' },
];
export const HISTORY_ACTIONS = {
  add: 'تسجيل من الإدارة', request: 'طلب ولي الأمر', parent_reply: 'رد ولي الأمر', cancel: 'سحب الطلب',
  accept: 'قبول', request_info: 'طلب معلومات', reject: 'رفض', assign: 'توزيع', transfer: 'نقل',
  suspend: 'إيقاف', reactivate: 'إعادة تفعيل', complete: 'إكمال', withdraw: 'انسحاب',
};
export const statusLabel = (status) => ENROLLMENT_STATUS[status]?.label ?? status;
export const programStatusLabel = (status) => PROGRAM_STATUS[status]?.label ?? status;
export const datesText = (program) => {
  if (!program.startDate && !program.endDate) return 'بدون تواريخ محددة';
  if (!program.endDate) return `يبدأ ${program.startDate} (بدون تاريخ نهاية)`;
  if (!program.startDate) return `ينتهي ${program.endDate}`;
  return `من ${program.startDate} إلى ${program.endDate}`;
};
