import {
  LayoutDashboard, Users, BookOpenCheck, CalendarCheck, CalendarDays,
  CreditCard, FileText, MessageCircle, Megaphone, Settings, GraduationCap, Activity, BarChart3, ShieldCheck, UserRound, History,
} from 'lucide-react';

/**
 * مصدر واحد للقائمة الجانبية وعناوين الصفحات.
 * roles = الأدوار اللي تشوف العنصر (بدونها = الكل).
 * ready = الصفحة مكتملة ومربوطة ببيانات حقيقية. العناصر غير الجاهزة لا تظهر في القائمة
 * ولا لها مسار (مبدأ: لا وظائف غير مكتملة في التشغيل الفعلي). phase = المرحلة المخططة لها.
 */
export const PARENT = ['parent'];
export const ADMIN = ['admin'];
export const EDUCATORS = ['teacher', 'supervisor'];

export const NAV_ITEMS = [
  { key: 'home', label: 'الرئيسية', to: '/dashboard', icon: LayoutDashboard, end: true, ready: true },
  { key: 'children', label: 'أبنائي', to: '/dashboard/children', icon: Users, ready: true, roles: PARENT },
  // المعلم والمشرف (labels: تسمية مختلفة حسب الدور)
  { key: 'edu-halaqas', label: 'حلقاتي', labels: { supervisor: 'الحلقات' }, to: '/dashboard/halaqas', icon: BookOpenCheck, ready: true, roles: EDUCATORS },
  { key: 'edu-students', label: 'طلابي', labels: { supervisor: 'الطلاب' }, to: '/dashboard/students', icon: Users, ready: true, roles: EDUCATORS },
  { key: 'edu-reports', label: 'التقارير', to: '/dashboard/reports', icon: BarChart3, ready: true, roles: [...EDUCATORS, 'admin'] },
  { key: 'admin-students', label: 'إدارة الطلاب', to: '/dashboard/admin/students', icon: Users, roles: ADMIN, ready: true },
  { key: 'admin-teachers', label: 'إدارة المعلمين', to: '/dashboard/admin/teachers', icon: GraduationCap, roles: ADMIN, ready: true },
  { key: 'admin-circles', label: 'إدارة الحلقات', to: '/dashboard/admin/circles', icon: BookOpenCheck, roles: ADMIN, ready: true },
  { key: 'admin-supervisors', label: 'إدارة المشرفين', to: '/dashboard/admin/supervisors', icon: ShieldCheck, roles: ADMIN, ready: true },
  { key: 'admin-parents', label: 'أولياء الأمور', to: '/dashboard/admin/parents', icon: UserRound, roles: ADMIN, ready: true },
  { key: 'admin-audit', label: 'سجل العمليات', to: '/dashboard/audit', icon: History, roles: ADMIN, ready: true },
  { key: 'system', label: 'حالة النظام', to: '/dashboard/system', icon: Activity, roles: ADMIN, ready: true },
  { key: 'journey', label: 'رحلة الحفظ', to: '/dashboard/memorization', icon: BookOpenCheck, phase: 2, roles: PARENT },
  { key: 'attendance', label: 'الحضور والغياب', to: '/dashboard/attendance', icon: CalendarCheck, phase: 3, roles: PARENT },
  { key: 'schedule', label: 'الجدول والأنشطة', to: '/dashboard/schedule', icon: CalendarDays, phase: 3, roles: PARENT },
  { key: 'payments', label: 'الاشتراكات والمدفوعات', to: '/dashboard/payments', icon: CreditCard, phase: 4, roles: PARENT },
  { key: 'reports', label: 'التقارير', to: '/dashboard/reports', icon: FileText, phase: 2, roles: PARENT },
  { key: 'contact', label: 'التواصل مع المركز', to: '/dashboard/contact', icon: MessageCircle, phase: 4, roles: PARENT },
  { key: 'announcements', label: 'الإعلانات والتنبيهات', to: '/dashboard/announcements', icon: Megaphone, phase: 3, roles: PARENT },
  { key: 'settings', label: 'إعدادات الحساب', to: '/dashboard/settings', icon: Settings, phase: 4 },
];

export const navItemsFor = (role) => NAV_ITEMS
  .filter((item) => item.ready && (!item.roles || item.roles.includes(role)))
  .map((item) => ({ ...item, label: item.labels?.[role] ?? item.label }));

// عناوين الصفحات غير الموجودة في القائمة (للهيدر)
export const PAGE_TITLES = [
  ['/dashboard/sessions/', 'الجلسة'],
  ['/dashboard/students/', 'الملف التعليمي'],
  ['/dashboard/halaqas/', 'الحلقة'],
];

export const ROLE_LABELS = {
  admin: 'إدارة المركز',
  supervisor: 'مشرف',
  teacher: 'معلم',
  parent: 'ولي أمر',
  student: 'طالب',
};
