// تُستخدم في بطاقات المواعيد والإعلانات (غير معروضة حاليًا لعدم وجود مصدر بيانات)
export const EVENT_TYPES = { halaqa: 'حلقة', activity: 'نشاط', trip: 'رحلة' };

export const AUDIENCE_LABELS = { general: 'عام', circle: 'للحلقة', child: 'للابن' };

export const ATTENDANCE_LABELS = {
  present: 'حاضر',
  late: 'متأخر',
  absent: 'غائب',
  excused: 'غائب بعذر',
};

export const SUBSCRIPTION_STATUS = {
  active: { label: 'نشط', tone: 'success' },
  due: { label: 'مستحق', tone: 'warning' },
  overdue: { label: 'متأخر', tone: 'danger' },
  suspended: { label: 'معلّق', tone: 'neutral' },
  expired: { label: 'منتهي', tone: 'danger' },
};
// ===== الطلبات والتواصل =====
export const REQUEST_TYPES = [
  { value: 'inquiry', label: 'استفسار', hint: 'سؤال عن أي شيء يخص المركز' },
  { value: 'student_issue', label: 'مشكلة تخص الابن', hint: 'في الحفظ أو الحضور أو الحلقة' },
  { value: 'complaint', label: 'شكوى', hint: 'شيء لم يعجبك ونريد معالجته' },
  { value: 'suggestion', label: 'مقترح', hint: 'فكرة لتحسين المركز' },
  { value: 'contact', label: 'طلب تواصل', hint: 'تريد أن يتصل بك أحد من المركز' },
  { value: 'admin_other', label: 'طلب إداري آخر', hint: 'أي طلب إداري غير ما سبق' },
];
export const REQUEST_TYPE_LABELS = Object.fromEntries(REQUEST_TYPES.map((item) => [item.value, item.label]));

// تسمية الحالة تختلف حسب من يقرأ (ولي الأمر / الموظف)
export const REQUEST_STATUS = {
  new: { label: 'جديد', tone: 'info' },
  in_review: { label: 'قيد المراجعة', tone: 'warning' },
  awaiting_parent: { label: 'بانتظار ردك', staffLabel: 'بانتظار رد ولي الأمر', tone: 'danger' },
  answered: { label: 'تم الرد', tone: 'success' },
  resolved: { label: 'تم الحل', tone: 'success' },
  closed: { label: 'مغلق', tone: 'neutral' },
};
export const requestStatusLabel = (status, staff = false) => (staff && REQUEST_STATUS[status]?.staffLabel) || REQUEST_STATUS[status]?.label || status;
