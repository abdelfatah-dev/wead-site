// وجهة داخلية آمنة (من إشعار جهاز أو رابط بعد تسجيل الدخول): مسارات /dashboard فقط بمعرفات بسيطة
const SAFE_NEXT = /^\/dashboard(\/[A-Za-z0-9_-]+)*\/?(\?[A-Za-z0-9_=&-]{0,80})?$/;

export const safeNext = (value) => (typeof value === 'string' && SAFE_NEXT.test(value) ? value : null);

// رابط صفحة الدخول مع العودة للوجهة الأصلية
export const loginWithNext = (location) => {
  const next = safeNext(location.pathname + location.search);
  return next && next !== '/dashboard' ? `/?next=${encodeURIComponent(next)}` : '/';
};
