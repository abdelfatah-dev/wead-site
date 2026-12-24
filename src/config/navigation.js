import {
  Headphones,
  MessagesSquare,
  LayoutDashboard, Users, BookOpenCheck,
  CreditCard, MessageCircle, GraduationCap, Activity, BarChart3, ShieldCheck, UserRound, History,
  Bell, ClipboardList, TrendingUp, Layers, BookOpen, Wallet, Award, Sunrise, Globe,
  Workflow, FileBarChart, PieChart, Radio,
} from 'lucide-react';
import { getStoredUser } from '../services/api.js';
import { isLiveEnabled } from '../services/liveStatus.js';

/**
 * مصدر واحد للقائمة الجانبية وعناوين الصفحات.
 * roles = الأدوار اللي تشوف العنصر (بدونها = الكل).
 * ready = الصفحة مكتملة ومربوطة ببيانات حقيقية. العناصر غير الجاهزة لا تظهر في القائمة
 * ولا لها مسار (مبدأ: لا وظائف غير مكتملة في التشغيل الفعلي). phase = المرحلة المخططة لها.
 */
export const PARENT = ['parent'];
export const ADMIN = ['admin'];
export const EDUCATORS = ['teacher', 'supervisor'];
export const STUDENT = ['student'];

export const NAV_ITEMS = [
  // اليومي: ما يُفتح كل يوم
  { key: 'home', label: 'الرئيسية', to: '/dashboard', icon: LayoutDashboard, end: true, ready: true },
  { key: 'children', label: 'أبنائي', to: '/dashboard/children', icon: Users, ready: true, roles: PARENT },
  { key: 'live', label: 'WAED Live', to: '/dashboard/live', icon: Radio, ready: true, feature: 'live' },
  { key: 'edu-halaqas', label: 'حلقاتي', labels: { supervisor: 'الحلقات' }, to: '/dashboard/halaqas', icon: BookOpenCheck, ready: true, roles: EDUCATORS },
  { key: 'edu-students', label: 'طلابي', labels: { supervisor: 'الطلاب' }, to: '/dashboard/students', icon: Users, ready: true, roles: EDUCATORS },
  // إدارة المركز: الطلاب والحلقات ثم الأشخاص
  { key: 'admin-students', label: 'إدارة الطلاب', to: '/dashboard/admin/students', icon: Users, roles: ADMIN, ready: true },
  { key: 'admin-circles', label: 'إدارة الحلقات', to: '/dashboard/admin/circles', icon: BookOpenCheck, roles: ADMIN, ready: true },
  { key: 'admin-teachers', label: 'إدارة المعلمين', to: '/dashboard/admin/teachers', icon: GraduationCap, roles: ADMIN, ready: true },
  { key: 'admin-supervisors', label: 'إدارة المشرفين', to: '/dashboard/admin/supervisors', icon: ShieldCheck, roles: ADMIN, ready: true },
  { key: 'admin-parents', label: 'أولياء الأمور', to: '/dashboard/admin/parents', icon: UserRound, roles: ADMIN, ready: true },
  // التواصل
  { key: 'messages', label: 'الرسائل', to: '/dashboard/messages', icon: MessagesSquare, ready: true, roles: ['admin', 'teacher', 'supervisor', 'parent'], badge: 'chat' },
  { key: 'requests', label: 'التواصل مع المركز', labels: { admin: 'طلبات أولياء الأمور', supervisor: 'طلبات أولياء الأمور' }, to: '/dashboard/requests', icon: MessageCircle, ready: true, roles: [...PARENT, 'admin', 'supervisor'] },
  // التعلّم والأنشطة (التوسع التعليمي والمبادرات والتكريم بعد البرامج)
  { key: 'my-homework', label: 'واجباتي', to: '/dashboard/homework', icon: ClipboardList, ready: true, roles: STUDENT },
  { key: 'my-progress', label: 'حفظي وتقدمي', to: '/dashboard/progress', icon: TrendingUp, ready: true, roles: STUDENT },
  { key: 'my-listening', label: 'واجبات الاستماع', to: '/dashboard/listening', icon: Headphones, ready: true, roles: ['student', 'parent'] },
  { key: 'quran', label: 'المصحف', to: '/dashboard/quran', icon: BookOpen, ready: true },
  { key: 'programs', label: 'البرامج', labels: { teacher: 'برامجي', student: 'برامجي' }, to: '/dashboard/programs', icon: Layers, ready: true },
  { key: 'education-v2', label: 'التوسع التعليمي', to: '/dashboard/education', icon: Workflow, ready: true, roles: ['admin','teacher','supervisor'] },
  { key: 'initiatives', label: 'المبادرات', to: '/dashboard/initiatives', icon: Sunrise, ready: true },
  { key: 'awards', label: 'التكريم', to: '/dashboard/awards', icon: Award, ready: true, permission: 'student_affairs' },
  // المتابعة والتقارير
  { key: 'edu-reports', label: 'التقارير', to: '/dashboard/reports', icon: BarChart3, ready: true, roles: [...EDUCATORS, 'admin'] },
  { key: 'staff-period-reports', label: 'التقارير الدورية', to: '/dashboard/period-reports', icon: FileBarChart, ready: true, roles: [...EDUCATORS, 'admin'] },
  { key: 'period-reports', label: 'التقارير الدورية', to: '/dashboard/period-reports', icon: FileBarChart, ready: true, roles: ['parent', 'student'] },
  { key: 'analytics', label: 'التحليلات', to: '/dashboard/analytics', icon: PieChart, ready: true, roles: [...EDUCATORS, 'admin'] },
  { key: 'notifications', label: 'الإشعارات', to: '/dashboard/notifications', icon: Bell, ready: true, roles: [...PARENT, ...STUDENT] },
  // الماليات والموقع والنظام
  { key: 'finance', label: 'الماليات', to: '/dashboard/finance', icon: Wallet, ready: true, permission: 'finance' },
  { key: 'my-salary', label: 'مستحقاتي', to: '/dashboard/my-salary', icon: CreditCard, ready: true, roles: EDUCATORS },
  { key: 'site', label: 'الموقع العام', to: '/dashboard/site', icon: Globe, ready: true, permission: 'site_content' },
  { key: 'admin-audit', label: 'سجل العمليات', to: '/dashboard/audit', icon: History, roles: ADMIN, ready: true },
  { key: 'system', label: 'حالة النظام', to: '/dashboard/system', icon: Activity, roles: ADMIN, ready: true },
  // حسابي (للجميع): البيانات الشخصية وكلمة المرور وتطبيق واعد وإشعارات الجهاز
  { key: 'account', label: 'حسابي', to: '/dashboard/account', icon: UserRound, ready: true },
  // غير جاهزة بعد (لا تظهر في القائمة ولا لها مسار)
  { key: 'payments', label: 'الاشتراكات والمدفوعات', to: '/dashboard/payments', icon: CreditCard, phase: 4, roles: PARENT },
];

const allowedBy = (item, role, permissions) => {
  if (!item.permission) return !item.roles || item.roles.includes(role);
  return role === 'admin' || (['teacher', 'supervisor'].includes(role) && permissions.includes(item.permission));
};

// feature: 'live' — يظهر فقط بعد تأكيد الخادم أن WAED Live مفعّل (مخفي عند الخمول أو الحالة غير المعروفة)
export const navItemsFor = (role, permissions = getStoredUser()?.permissions || [], { live = isLiveEnabled() } = {}) => NAV_ITEMS
  .filter((item) => item.ready && allowedBy(item, role, permissions) && (item.feature !== 'live' || live))
  .map((item) => ({ ...item, label: item.labels?.[role] ?? item.label }));

/**
 * ترتيب المستخدم المحفوظ فوق الترتيب الأساسي. أي عنصر لم يكن موجودًا وقت الحفظ
 * (ميزة جديدة أو صلاحية جديدة) يظهر بعد جاره في الترتيب الأساسي، ولا يختفي أبدًا.
 */
export const orderNavItems = (items, order = []) => {
  const byKey = new Map(items.map((item) => [item.key, item]));
  const result = [...new Set(order)].filter((key) => byKey.has(key)).map((key) => byKey.get(key));
  if (!result.length) return items;
  items.forEach((item, i) => {
    if (result.includes(item)) return;
    result.splice(i ? result.indexOf(items[i - 1]) + 1 : 0, 0, item);
  });
  return result;
};

// عناوين الصفحات غير الموجودة في القائمة (للهيدر)
export const PAGE_TITLES = [
  ['/dashboard/messages/rooms', 'غرف المحادثة'],
  ['/dashboard/messages/', 'المحادثة'],
  ['/dashboard/requests/new', 'طلب جديد'],
  ['/dashboard/programs/new', 'برنامج جديد'],
  ['/dashboard/programs/', 'البرنامج'],
  ['/dashboard/requests/', 'تفاصيل الطلب'],
  ['/dashboard/notifications', 'الإشعارات'],
  ['/dashboard/account', 'حسابي'],
  ['/dashboard/sessions/', 'الجلسة'],
  ['/dashboard/initiatives/', 'المبادرة'],
  ['/dashboard/finance/', 'الماليات'],
  ['/dashboard/awards/', 'التكريم'],
  ['/dashboard/site/', 'الموقع العام'],
  ['/dashboard/students/', 'الملف التعليمي'],
  ['/dashboard/halaqas/', 'الحلقة'],
  ['/dashboard/period-reports/', 'التقرير الدوري'],
  ['/dashboard/live/', 'WAED Live'],
];

export const ROLE_LABELS = {
  admin: 'إدارة المركز',
  supervisor: 'مشرف',
  teacher: 'معلم',
  parent: 'ولي أمر',
  student: 'طالب',
};
