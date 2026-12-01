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