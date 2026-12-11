import { matchPath } from 'react-router-dom';
import { navItemsFor } from '../config/navigation.js';

// عنوان تاب المتصفح: "واعد | اسم الصفحة" — نفس أسماء القائمة الجانبية لكل دور، والصفحات التفصيلية بأسماء ثابتة
export const APP_NAME = 'واعد';

const HOME_BY_ROLE = {
  admin: 'لوحة الإدارة',
  teacher: 'لوحة المعلم',
  supervisor: 'لوحة المشرف',
  parent: 'بوابة ولي الأمر',
  student: 'بوابة الطالب',
};

const ADMIN_DETAIL = {
  students: 'تفاصيل الطالب',
  teachers: 'تفاصيل المعلم',
  circles: 'تفاصيل الحلقة',
  supervisors: 'تفاصيل المشرف',
  parents: 'تفاصيل ولي الأمر',
};

// الأكثر تحديدًا أولًا
const DETAIL_ROUTES = [
  ['/dashboard/messages/rooms', 'غرف المحادثة'],
  ['/dashboard/messages/:id', 'المحادثة'],
  ['/', 'مركز واعد لتعليم القرآن الكريم'],
  ['/login', 'تسجيل الدخول'],
  ['/dashboard/initiatives/:id', 'المبادرة'],
  ['/dashboard/finance/:section', 'الماليات'],
  ['/dashboard/awards/:section', 'التكريم'],
  ['/dashboard/site/:section', 'الموقع العام'],
  ['/change-password', 'تغيير كلمة المرور'],
  ['/dashboard/requests/new', 'طلب جديد'],
  ['/dashboard/requests/:id', 'تفاصيل الطلب'],
  ['/dashboard/programs/new', 'برنامج جديد'],
  ['/dashboard/programs/:id', 'تفاصيل البرنامج'],
  ['/dashboard/children/:id', 'متابعة الابن'],
  ['/dashboard/halaqas/:id', 'تفاصيل الحلقة'],
  ['/dashboard/students/:id', 'تفاصيل الطالب'],
  ['/dashboard/sessions/:id', 'الجلسة'],
];

export function pageTitle(pathname, role) {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/dashboard') return `${APP_NAME} | ${HOME_BY_ROLE[role] || 'لوحة التحكم'}`;

  const admin = matchPath('/dashboard/admin/:section/:id', path);
  if (admin) return `${APP_NAME} | ${ADMIN_DETAIL[admin.params.section] || 'التفاصيل'}`;

  const nav = navItemsFor(role).find((item) => item.to === path);
  if (nav) return `${APP_NAME} | ${nav.label}`;

  const detail = DETAIL_ROUTES.find(([pattern]) => matchPath(pattern, path));
  if (detail) return `${APP_NAME} | ${detail[1]}`;

  return `${APP_NAME} | لوحة التحكم`;
}
