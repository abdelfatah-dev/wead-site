// وجهة داخلية آمنة (من إشعار جهاز أو رابط بعد تسجيل الدخول): مسارات /dashboard فقط بمعرفات بسيطة
const SAFE_NEXT = /^\/dashboard(\/[A-Za-z0-9_-]+)*\/?(\?[A-Za-z0-9_=&-]{0,80})?$/;

export const safeNext = (value) => (typeof value === 'string' && SAFE_NEXT.test(value) ? value : null);

// صفحة (الدخول أو تغيير كلمة المرور) مع العودة للوجهة الأصلية بعدها — الوجهة الآمنة فقط
export const withNext = (page, next) => {
  const safe = safeNext(next);
  return safe && safe !== '/dashboard' ? `${page}?next=${encodeURIComponent(safe)}` : page;
};
export const loginWithNext = (location) => withNext('/login', location.pathname + location.search);
// قراءة next من رابط الصفحة الحالية (null لو غير آمن)
export const nextFromSearch = (search) => safeNext(new URLSearchParams(search).get('next'));
