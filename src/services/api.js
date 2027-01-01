import { clearAppBadge } from '../pwa/badge.js';
import { enqueue, flush as flushQueue, isNetworkFailure } from '../utils/offlineQueue.js';

// في الإنتاج لو VITE_API_URL مش متحدد بنستخدم دومين الـAPI الحقيقي بدل localhost
export const API_URL = import.meta.env.VITE_API_URL
  || (import.meta.env.PROD ? 'https://api.waed.site/api' : 'http://localhost:3000/api');

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('waed_user'));
  } catch {
    return null;
  }
}

export const hasSession = () => Boolean(localStorage.getItem('waed_token'));

// لازم يغيّر كلمة المرور المؤقتة قبل استخدام النظام (الـbackend بيفرض ده كمان)
export const mustChangePassword = () => Boolean(getStoredUser()?.passwordChangeRequired);

export function saveSession(data) {
  if (data.token) localStorage.setItem('waed_token', data.token);
  if (data.refreshToken) localStorage.setItem('waed_refresh_token', data.refreshToken);
  if (data.user) localStorage.setItem('waed_user', JSON.stringify(data.user));
}

export function clearSession() {
  localStorage.removeItem('waed_token');
  localStorage.removeItem('waed_refresh_token');
  localStorage.removeItem('waed_user');
  localStorage.removeItem('waed:selectedChild');
  // مسودات المحادثات وأي بيانات جلسة مؤقتة لا تبقى للحساب التالي على نفس الجهاز
  try { sessionStorage.clear(); } catch { /* غير متاح */ }
  clearAppBadge();
  window.dispatchEvent(new Event('waed:session-cleared'));
}

export const getUserRole = () => getStoredUser()?.role ?? null;

// أحداث بيسمعها App: انتهاء الجلسة → صفحة الدخول، كلمة مؤقتة → صفحة تغيير كلمة المرور
export const SESSION_EXPIRED_EVENT = 'waed:session-expired';
export const PASSWORD_CHANGE_EVENT = 'waed:password-change-required';

const NETWORK_ERROR = 'تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت ثم حاول مرة أخرى.';
const SESSION_EXPIRED = 'انتهت الجلسة، سجّل الدخول مرة أخرى.';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// طلبات القراءة بتتعاد مرتين لو الخادم مش متاح لحظيًا (مثلاً أثناء إعادة التشغيل بعد النشر)
async function send(path, options, attempt = 0) {
  const token = localStorage.getItem('waed_token');
  try {
    return await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    const isRead = !options.method || options.method === 'GET';
    if (isRead && attempt < 2) {
      await wait(1500 * (attempt + 1));
      return send(path, options, attempt + 1);
    }
    throw new Error(NETWORK_ERROR);
  }
}

// تجديد الجلسة: طلب واحد فقط في نفس الوقت حتى لو فشلت عدة طلبات معًا بـ401
let refreshing = null;
function refreshSession() {
  if (!refreshing) {
    refreshing = (async () => {
      const refreshToken = localStorage.getItem('waed_refresh_token');
      if (!refreshToken) return false;
      try {
        const response = await fetch(`${API_URL}/auth/refresh-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!response.ok) return false;
        const result = await response.json();
        saveSession(result.data);
        return true;
      } catch {
        return false;
      }
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

// quiet: طلب في الخلفية من صفحة عامة؛ الزائر يكمل كزائر ولا يُنقل لصفحة الدخول
function expireSession(quiet) {
  clearSession();
  if (!quiet) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

const AUTH_ENTRY = ['/auth/login', '/auth/refresh-token'];

async function requestRaw(path, { quietExpiry = false, ...options } = {}) {
  const tokenAtStart = localStorage.getItem('waed_token');
  let response = await send(path, options);

  // 401 لطلب بتوكن: نحاول نجدد الجلسة مرة واحدة ثم نعيد الطلب.
  // لو تاب تاني جدد التوكن بالفعل (اتغير في localStorage) نعيد الطلب مباشرة.
  if (response.status === 401 && tokenAtStart && !AUTH_ENTRY.includes(path)) {
    const tokenChanged = localStorage.getItem('waed_token') !== tokenAtStart;
    if (tokenChanged || (await refreshSession())) {
      response = await send(path, options);
    }
    if (response.status === 401) {
      expireSession(quietExpiry);
      throw new Error(SESSION_EXPIRED);
    }
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 403 && result.code === 'PASSWORD_CHANGE_REQUIRED') {
      window.dispatchEvent(new Event(PASSWORD_CHANGE_EVENT));
    }
    if (response.status >= 500 && !result.message) { const serverError = new Error(NETWORK_ERROR); serverError.status = response.status; throw serverError; }
    const error = new Error(result.message || NETWORK_ERROR);
    error.status = response.status;
    error.code = result.code;
    throw error;
  }
  return result;
}

async function request(path, options = {}) {
  return (await requestRaw(path, options)).data;
}

const toQuery = (params = {}) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== 'all'),
  ).toString();
  return query ? `?${query}` : '';
};

const withBody = (method, body) => ({ method, body: JSON.stringify(body ?? {}) });

// للخدمات الخاصة بكل ميزة (src/services/*Api.js) — نفس التجديد والأخطاء الموحدة
export { request, requestRaw, toQuery, withBody };

// صلاحية محددة للمستخدم الحالي (الإدارة تملك الكل) — للعرض فقط؛ الحماية في الـbackend
export const hasPermission = (permission, user = getStoredUser()) => user?.role === 'admin'
  || (['teacher', 'supervisor'].includes(user?.role) && (user?.permissions || []).includes(permission));

// تحديث بيانات المستخدم المخزنة (الدور والصلاحيات) من الخادم — يرجع true لو تغيّرت
export async function refreshStoredUser() {
  const user = await request('/auth/me');
  const before = getStoredUser();
  if (!user) return false;
  const changed = before?.role !== user.role || JSON.stringify(before?.permissions || []) !== JSON.stringify(user.permissions || []) || before?.name !== user.name
    || JSON.stringify(before?.navOrder || []) !== JSON.stringify(user.navOrder || []);
  saveSession({ user });
  return changed;
}

// ترتيب القائمة الجانبية يُحفظ على الحساب نفسه (قائمة فارغة = الترتيب الأساسي)
export async function saveNavOrder(order) {
  const user = await request('/auth/me/nav-order', { method: 'PUT', body: JSON.stringify({ order }) });
  saveSession({ user });
  return user;
}

export const login = (phone, password) => request('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ phone, password }),
});

export async function logout() {
  try {
    if (hasSession()) {
      // إشعارات هذا الجهاز لا تصل للحساب بعد خروجه (ولا لحساب آخر يدخل بعده)
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().catch(() => null) : null;
      const subscription = reg?.pushManager ? await reg.pushManager.getSubscription().catch(() => null) : null;
      if (subscription) {
        await send('/push/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: subscription.endpoint }) }).catch(() => {});
        await subscription.unsubscribe().catch(() => {});
      }
      await send('/auth/logout', { method: 'POST' });
    }
  } catch {
    // نمسح الجلسة محليًا حتى لو تعذر الوصول للخادم.
  } finally {
    clearSession();
  }
}

// استعادة كلمة المرور من شاشة الدخول: بلا جلسة، والدخول بعدها بالكلمة الجديدة
export const checkResetCode = (phone, code) => request('/auth/reset-password/check', { method: 'POST', body: JSON.stringify({ phone, code }) });
export const resetPassword = (phone, code, newPassword) => request('/auth/reset-password', {
  method: 'POST',
  body: JSON.stringify({ phone, code, newPassword }),
});

export async function changePassword(currentPassword, newPassword) {
  const data = await request('/auth/change-password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  saveSession(data);
  return data;
}

export const getParentDashboard = () => request('/parent/dashboard');

// ===== الإدارة =====
export const getAdminOverview = () => request('/admin/overview');
export const getSystemStatus = () => request('/admin/system');

// قياس زمن الاستجابة من المتصفح لـ /health (من غير توكن ومن غير إعادة محاولة)
export async function pingApi() {
  const started = performance.now();
  try {
    const response = await fetch(`${API_URL}/health`, { cache: 'no-store' });
    const ms = Math.round(performance.now() - started);
    return { ok: response.ok, status: response.status, ms };
  } catch {
    return { ok: false, status: null, ms: null };
  }
}
export const listSubscriptions = (params) => request(`/admin/subscriptions${toQuery(params)}`);

// الطلاب — createStudent بيرجع { data, parentCredentials }
export const listStudents = (params) => request(`/students${toQuery(params)}`);
export const getStudent = (id) => request(`/students/${id}`);
export const createStudent = (body) => requestRaw('/students', withBody('POST', body));
export const updateStudent = (id, body) => request(`/students/${id}`, withBody('PATCH', body));
export const updateStudentProgress = (id, body) => request(`/students/${id}/progress`, withBody('PATCH', body));

// الاشتراكات
export const getStudentSubscription = (id) => request(`/students/${id}/subscription`);
export const saveStudentSubscription = (id, body) => request(`/students/${id}/subscription`, withBody('PUT', body));
export const recordPayment = (id, body) => request(`/students/${id}/subscription/payments`, withBody('POST', body));
export const deletePayment = (id, paymentId, reason) => request(`/students/${id}/subscription/payments/${paymentId}`, withBody('DELETE', { reason }));

// المستخدمون — createUser بيرجع { data, credentials }
export const listUsers = (params) => request(`/users${toQuery(params)}`);
export const getUser = (id) => request(`/users/${id}`);
export const createUser = (body) => requestRaw('/users', withBody('POST', body));
export const updateUser = (id, body) => request(`/users/${id}`, withBody('PATCH', body));
export const resetUserPassword = (id) => request(`/users/${id}/reset-password`, { method: 'PATCH' });

// الحلقات
export const listHalaqas = (params) => request(`/halaqas${toQuery(params)}`);
export const getHalaqa = (id) => request(`/halaqas/${id}`);
export const createHalaqa = (body) => request('/halaqas', withBody('POST', body));
export const updateHalaqa = (id, body) => request(`/halaqas/${id}`, withBody('PATCH', body));

// ===== التعليم (المعلم والمشرف) =====
export const getTeacherOverview = () => request('/teacher/overview');
export const listSessions = (params) => requestRaw(`/sessions${toQuery(params)}`);
export const openSession = (halaqa, date) => requestRaw('/sessions', withBody('POST', { halaqa, ...(date ? { date } : {}) }));
export const getSession = (id) => request(`/sessions/${id}`);
export const sendFirstAttendees = (id, body) => request(`/sessions/${id}/first-attendees`, withBody('POST', body));
export const decideKnight = (id, body) => request(`/sessions/${id}/knight`, withBody('PUT', body));
export const updateSession = (id, body) => request(`/sessions/${id}`, withBody('PATCH', body));
// الحضور ومتابعة الطالب: لو النت فاصل بيتحفظوا على الجهاز ويتبعتوا بعدين (utils/offlineQueue)
const ownerId = () => String(getStoredUser()?.id || getStoredUser()?._id || '');
const queueable = async (path, body, label) => {
  try { return await request(path, withBody('PUT', body)); } catch (error) {
    if (isNetworkFailure(error) && ownerId()) throw enqueue({ path, body, label, owner: ownerId() });
    throw error;
  }
};
export const offlineOwner = ownerId;
export const flushOfflineQueue = () => flushQueue((path, options) => request(path, options), ownerId());
export const saveAttendance = (id, records) => queueable(`/sessions/${id}/attendance`, { records }, 'حضور الجلسة');
export const recordArrival = (id, student, attendance) => request(`/sessions/${id}/arrivals`, withBody('POST', { student, ...(attendance ? { attendance } : {}) }));
export const saveStudentRecord = (id, studentId, body, label = 'متابعة طالب') => queueable(`/sessions/${id}/students/${studentId}`, body, label);
export const assignBulkHomework = (id, body) => requestRaw(`/sessions/${id}/homework`, withBody('POST', body));
export const checkHomework = (id, body) => request(`/homework/${id}`, withBody('PATCH', body));
export const getStudentEducation = (id, params) => request(`/students/${id}/education${toQuery(params)}`);
export const getStudentFollowUps = (id, params) => requestRaw(`/students/${id}/follow-ups${toQuery(params)}`);
export const getMemorizationMap = (id) => request(`/students/${id}/memorization-map`);
export const getStudentPlan = (id) => request(`/students/${id}/plan`);
export const updateStudentPlan = (id, body) => request(`/students/${id}/plan`, withBody('PUT', body));
export const addJuzTest = (id, body) => request(`/students/${id}/plan/tests`, withBody('POST', body));
export const removeJuzTest = (id, testId) => request(`/students/${id}/plan/tests/${testId}`, { method: 'DELETE' });
export const getHalaqaReport = (id, params) => request(`/analytics/halaqas/${id}${toQuery(params)}`);
export const getStudentReport = (id, params) => request(`/analytics/students/${id}${toQuery(params)}`);

// ===== الإدارة (Phase 02) =====
// نسخ مقسمة لصفحات ترجع { data, total, page, pages }
export const listStudentsPage = (params) => requestRaw(`/students${toQuery({ page: 1, ...params })}`);
export const listStudentIds = (params) => request(`/students${toQuery({ ...params, idsOnly: 'true' })}`);
export const listUsersPage = (params) => requestRaw(`/users${toQuery({ page: 1, ...params })}`);
export const updateStudentRaw = (id, body) => requestRaw(`/students/${id}`, withBody('PATCH', body));
export const bulkStudents = (body) => requestRaw('/students/bulk', withBody('POST', body));
// استيراد من ملف: preview true → معاينة بس. بيرجّع { summary, data, parentCredentials }
export const importStudents = (body) => requestRaw('/students/import', withBody('POST', body));
export const transferHalaqas = (teacherId, body) => requestRaw(`/users/${teacherId}/transfer-halaqas`, withBody('POST', body));
export const setSupervisedHalaqas = (supervisorId, body) => requestRaw(`/users/${supervisorId}/halaqas`, withBody('PUT', body));
export const getAdminReport = (params) => request(`/admin/reports${toQuery(params)}`);
export const getAuditLog = (params) => requestRaw(`/admin/audit${toQuery(params)}`);

// ===== Phase 03: الأسرة والتواصل والإشعارات والطالب =====
export const updateMe = async (body) => {
  const user = await request('/auth/me', withBody('PATCH', body));
  saveSession({ user: { ...getStoredUser(), ...user } });
  return user;
};

// ولي الأمر — كل مسار يتحقق من ملكية الابن في الـbackend
export const getChildAttendance = (id, params) => request(`/parent/children/${id}/attendance${toQuery(params)}`);
export const getChildHomework = (id, params) => request(`/parent/children/${id}/homework${toQuery(params)}`);
export const getChildReport = (id, params) => request(`/parent/children/${id}/report${toQuery(params)}`);
export const getChildProgress = (id) => request(`/parent/children/${id}/progress`);
export const markHomeworkDone = (id, done, asStudent = false) => requestRaw(`/${asStudent ? 'student' : 'parent'}/homework/${id}/done`, withBody('POST', { done }));

// الطالب — ملفه فقط (يُحدد من الحساب)
export const getStudentHome = () => request('/student/home');
export const getMyHomework = (params) => request(`/student/homework${toQuery(params)}`);
export const getMyProgress = () => request('/student/progress');
export const getMyAttendance = (params) => request(`/student/attendance${toQuery(params)}`);

// الطلبات والتواصل
export const listRequests = (params) => requestRaw(`/requests${toQuery(params)}`);
export const createRequest = (body) => requestRaw('/requests', withBody('POST', body));
export const getRequest = (id) => request(`/requests/${id}`);
export const getRequestMessages = (id, before) => request(`/requests/${id}/messages${toQuery({ before })}`);
export const sendRequestMessage = (id, body) => requestRaw(`/requests/${id}/messages`, withBody('POST', body));
export const updateRequest = (id, body) => requestRaw(`/requests/${id}`, withBody('PATCH', body));
export const closeRequest = (id) => requestRaw(`/requests/${id}/close`, { method: 'POST' });
export const reopenRequest = (id) => requestRaw(`/requests/${id}/reopen`, { method: 'POST' });
export const listAssignees = () => request('/requests/assignees');

// الإشعارات
export const listNotifications = (params) => requestRaw(`/notifications${toQuery(params)}`);
export const getUnreadCount = () => request('/notifications/unread-count');
export const markNotificationRead = (id) => request(`/notifications/${id}/read`, { method: 'PATCH' });
export const markAllNotificationsRead = () => request('/notifications/read-all', { method: 'POST' });
export const sendAnnouncement = (body) => requestRaw('/notifications/announce', withBody('POST', body));

// حساب الطالب (الإدارة)
export const getStudentAccount = (id) => request(`/students/${id}/account`);
export const issueStudentAccount = (id) => requestRaw(`/students/${id}/account`, { method: 'POST' });
// ===== Phase 04: البرامج =====
export const listProgramTypes = (params) => request(`/programs/types${toQuery(params)}`);
export const createProgramType = (body) => request('/programs/types', withBody('POST', body));
export const updateProgramType = (id, body) => request(`/programs/types/${id}`, withBody('PATCH', body));
export const getProgramsOverview = () => request('/programs/overview');
export const getProgramsReport = (params) => request(`/programs/report${toQuery(params)}`);
export const listPrograms = (params) => request(`/programs${toQuery(params)}`);
export const getProgram = (id) => request(`/programs/${id}`);
export const createProgram = (body) => request('/programs', withBody('POST', body));
export const updateProgram = (id, body) => request(`/programs/${id}`, withBody('PATCH', body));
export const markProgramUnit = (id, unitId, done) => request(`/programs/${id}/plan/units/${unitId}`, withBody('PATCH', { done }));
export const createProgramGroup = (id, body) => request(`/programs/${id}/groups`, withBody('POST', body));
export const updateProgramGroup = (id, groupId, body) => request(`/programs/${id}/groups/${groupId}`, withBody('PATCH', body));
export const addEnrollments = (id, body) => request(`/programs/${id}/enrollments`, withBody('POST', body));
export const getMyTraining = () => request('/programs/my-training');
export const addProgramParticipants = (id, users) => requestRaw(`/programs/${id}/participants`, withBody('POST', { users }));
export const updateProgramParticipant = (id, memberId, body) => request(`/programs/${id}/participants/${memberId}`, withBody('PATCH', body));
export const bulkEnrollments = (id, body) => request(`/programs/${id}/enrollments/bulk`, withBody('POST', body));
export const getParentPrograms = () => request('/parent/programs');
export const requestProgram = (id, body) => requestRaw(`/parent/programs/${id}/requests`, withBody('POST', body));
export const replyEnrollment = (id, note) => requestRaw(`/parent/enrollments/${id}`, withBody('PATCH', { note }));
export const cancelEnrollment = (id) => requestRaw(`/parent/enrollments/${id}/cancel`, { method: 'POST' });
export const getMyPrograms = () => request('/student/programs');

export const setStudentAccountStatus = (id, active) => requestRaw(`/students/${id}/account`, withBody('PATCH', { active }));

// ===== المحادثات (Phase 05) =====
export const listConversations = () => requestRaw('/chat/conversations');
export const getChatUnread = () => request('/chat/unread');
export const listChatContacts = () => request('/chat/contacts');
export const openDirectChat = (userId) => request('/chat/direct', withBody('POST', { userId }));
export const getConversation = (id) => request(`/chat/conversations/${id}`);
export const listMessages = (id, params) => requestRaw(`/chat/conversations/${id}/messages${toQuery(params)}`);
export const searchMessages = (id, q) => request(`/chat/conversations/${id}/search${toQuery({ q })}`);
export const sendChatMessage = (id, body) => request(`/chat/conversations/${id}/messages`, withBody('POST', body));
export const markConversationRead = (id) => request(`/chat/conversations/${id}/read`, { method: 'POST' });
// علامات ✓✓: وصول الرسائل لهذا الجهاز، وحدود القراءة، ومن شاف رسالة أرسلتها
export const markChatDelivered = () => request('/chat/delivered', { method: 'POST' });
export const getChatReceipts = (id) => request(`/chat/conversations/${id}/receipts`);
export const getMessageReceipts = (id) => request(`/chat/messages/${id}/receipts`);
export const muteConversation = (id, duration) => request(`/chat/conversations/${id}/mute`, withBody('PATCH', { duration }));
export const deleteChatMessage = (id) => request(`/chat/messages/${id}`, { method: 'DELETE' });
export const reactToChatMessage = (id, emoji) => request(`/chat/messages/${id}/reaction`, withBody('PUT', { emoji }));
export const listChatRooms = (params) => request(`/chat/admin/rooms${toQuery(params)}`);
export const listCustomGroupCandidates = (q) => request(`/chat/admin/candidates${toQuery({ q })}`);
export const createChatRoom = (body) => request('/chat/admin/rooms', withBody('POST', body));
export const getChatRoom = (id) => request(`/chat/admin/rooms/${id}`);
export const updateChatRoom = (id, body) => request(`/chat/admin/rooms/${id}`, withBody('PATCH', body));
export const listRoomCandidates = (id, q) => request(`/chat/admin/rooms/${id}/candidates${toQuery({ q })}`);
export const addRoomMember = (id, userId) => request(`/chat/admin/rooms/${id}/members`, withBody('POST', { userId }));
export const addRoomMembers = (id, userIds) => request(`/chat/admin/rooms/${id}/members/batch`, withBody('POST', { userIds }));
export const removeRoomMember = (id, userId) => request(`/chat/admin/rooms/${id}/members/${userId}`, { method: 'DELETE' });

// تنزيل مرفق كـBlob بالتوكن (المرفقات ليست روابط عامة أبدًا)
export async function fetchAttachmentBlob(id) {
  const tokenAtStart = localStorage.getItem('waed_token');
  let response = await fetch(`${API_URL}/chat/attachments/${id}`, { headers: { Authorization: `Bearer ${tokenAtStart}` } });
  if (response.status === 401 && (await refreshSession())) {
    response = await fetch(`${API_URL}/chat/attachments/${id}`, { headers: { Authorization: `Bearer ${localStorage.getItem('waed_token')}` } });
  }
  if (!response.ok) throw new Error(response.status === 404 ? 'المرفق غير متاح' : 'تعذر تحميل المرفق');
  return response.blob();
}

// صورة الطالب (بالتوكن) — للطاقم ولأولياء أمور نفس الحلقة
export async function fetchStudentPhotoBlob(id, version) {
  const url = `${API_URL}/students/${id}/photo?v=${version || 0}`;
  let response = await fetch(url, { headers: { Authorization: `Bearer ${localStorage.getItem('waed_token')}` } });
  if (response.status === 401 && (await refreshSession())) {
    response = await fetch(url, { headers: { Authorization: `Bearer ${localStorage.getItem('waed_token')}` } });
  }
  if (!response.ok) throw new Error('لا توجد صورة');
  return response.blob();
}

// رفع صورة الطالب (الإدارة) — الجسم هو الصورة نفسها
export async function uploadStudentPhoto(id, file) {
  const send = () => fetch(`${API_URL}/students/${id}/photo`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${localStorage.getItem('waed_token')}`, 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });
  let response = await send();
  if (response.status === 401 && (await refreshSession())) response = await send();
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || 'تعذر رفع الصورة');
  return result.data;
}
export const deleteStudentPhoto = (id) => request(`/students/${id}/photo`, { method: 'DELETE' });
export const getStudentCard = (id) => request(`/students/${id}/card`);
export const addStudentIncident = (id, body) => request(`/students/${id}/incidents`, withBody('POST', body));
export const updateStudentIncident = (id, incidentId, body) => request(`/students/${id}/incidents/${incidentId}`, withBody('PATCH', body));
export const deleteStudentIncident = (id, incidentId) => request(`/students/${id}/incidents/${incidentId}`, { method: 'DELETE' });

// رفع مرفق بجسم خام مع نسبة التقدم (XHR لأن fetch لا يعطي تقدم الرفع)
export function uploadChatAttachment(conversationId, file, { voice = false, duration, onProgress, signal } = {}) {
  const run = (token) => new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/chat/conversations/${conversationId}/attachments`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name || (voice ? 'تسجيل-صوتي.webm' : 'ملف')));
    if (voice) xhr.setRequestHeader('X-Voice', '1');
    if (duration) xhr.setRequestHeader('X-Duration', String(Math.round(duration * 10) / 10));
    xhr.upload.onprogress = (event) => event.lengthComputable && onProgress?.(event.loaded / event.total);
    xhr.onload = () => {
      let result;
      try { result = JSON.parse(xhr.responseText); } catch { result = {}; }
      if (xhr.status >= 200 && xhr.status < 300) resolve(result.data);
      else {
        const error = new Error(result.message || NETWORK_ERROR);
        error.status = xhr.status;
        reject(error);
      }
    };
    xhr.onerror = () => reject(new Error(NETWORK_ERROR));
    xhr.onabort = () => reject(Object.assign(new Error('تم إلغاء الرفع'), { aborted: true }));
    signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(file);
  });
  return run(localStorage.getItem('waed_token')).catch(async (error) => {
    if (error.status === 401 && (await refreshSession())) return run(localStorage.getItem('waed_token'));
    throw error;
  });
}

// في تطبيق الآيفون يمر fetch عبر وسيط ينتظر اكتمال الرد، والبث لا يكتمل: نستخدم fetch الأصلي للشاشة
const streamFetch = (...args) => (window.CapacitorWebFetch || window.fetch).apply(window, args);
const STREAM_SILENCE = 45000; // الخادم يرسل نبضة كل 25 ثانية: الصمت أطول من هذا يعني اتصالًا ميتًا

// اتصال التحديث الفوري (SSE عبر fetch علشان نرسل التوكن في الهيدر). يرجع دالة إغلاق.
// يعيد الاتصال بتأخير متزايد، وفورًا عند رجوع الشبكة أو فتح التطبيق بعد نوم. reconnected = راجع ما فاتك.
export function openChatStream({ onEvent, onStatus }) {
  let stopped = false;
  let controller = null;
  let timer = null;
  let attempt = 0;
  let opened = false;
  let heardAt = 0;
  const open = (signal) => streamFetch(`${API_URL}/chat/stream`, { headers: { Authorization: `Bearer ${localStorage.getItem('waed_token')}`, Accept: 'text/event-stream' }, signal, cache: 'no-store' });
  const connect = async () => {
    clearTimeout(timer);
    controller?.abort();
    const current = new AbortController();
    controller = current;
    heardAt = Date.now();
    try {
      let response = await open(current.signal);
      if (response.status === 401 && (await refreshSession())) response = await open(current.signal);
      if (current !== controller) return;
      if (response.status === 401 || response.status === 403) { onStatus?.('unavailable'); return; }
      if (!response.ok || !response.body) throw new Error('stream failed');
      onStatus?.(opened ? 'reconnected' : 'connected');
      opened = true;
      attempt = 0;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (current !== controller) return;
        heardAt = Date.now();
        buffer += decoder.decode(value, { stream: true });
        let index;
        while ((index = buffer.indexOf('\n\n')) >= 0) {
          const chunk = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          const event = /^event: (.+)$/m.exec(chunk)?.[1];
          const data = /^data: (.+)$/m.exec(chunk)?.[1];
          if (event && data) {
            try { onEvent(event, JSON.parse(data)); } catch { /* حدث غير صالح */ }
          }
        }
      }
      throw new Error('stream closed');
    } catch {
      if (stopped || current !== controller) return;
      onStatus?.('offline');
      opened = true; // ما فات أثناء الانقطاع يُراجع عند أول اتصال ناجح
      attempt += 1;
      timer = setTimeout(connect, Math.min(30000, 1500 * 2 ** Math.min(attempt, 5)));
    }
  };
  connect();
  const wake = () => { if (document.visibilityState === 'visible' && Date.now() - heardAt > 30000) connect(); };
  const watch = setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - heardAt > STREAM_SILENCE) connect(); }, 10000);
  window.addEventListener('online', connect);
  document.addEventListener('visibilitychange', wake);
  return () => {
    stopped = true;
    clearTimeout(timer);
    clearInterval(watch);
    window.removeEventListener('online', connect);
    document.removeEventListener('visibilitychange', wake);
    const last = controller;
    controller = null;
    last?.abort();
  };
}

// ===== تصدير التقارير =====
export const getStudentReportExport = (id, params) => request(`/exports/students/${id}/report${toQuery(params)}`);

// ===== المهام التشغيلية (الإدارة) =====
export const getReminderSettings = () => request('/admin/ops/reminders');
export const updateReminderSettings = (body) => request('/admin/ops/reminders', withBody('PUT', body));
export const getAutoReminders = () => request('/admin/ops/auto-reminders');
export const updateAutoReminder = (kind, body) => request(`/admin/ops/auto-reminders/${kind}`, withBody('PUT', body));
export const getJobsStatus = () => request('/admin/ops/jobs');

// ===== إشعارات الجهاز (Web Push) =====
export const pushConfig = (endpoint) => request(`/push/config${endpoint ? `?endpoint=${encodeURIComponent(endpoint)}` : ''}`);
// إعداد هذا الجهاز فقط: إظهار نص الرسالة في الإشعار (مغلق افتراضيًا)
export const pushPreferences = (endpoint, preview) => request('/push/preferences', withBody('POST', { endpoint, preview }));
export const pushSubscribe = (subscription) => request('/push/subscribe', withBody('POST', { subscription }));
export const pushUnsubscribe = (endpoint) => request('/push/unsubscribe', withBody('POST', { endpoint }));
export const getNotificationPreferences = () => request('/notifications/preferences');
export const updateNotificationPreferences = (body) => request('/notifications/preferences', withBody('PATCH', body));
// عدّاد الإشعارات: طلب واحد بس لو اتطلب من أكتر من مكان في نفس اللحظة
let badgeInflight = null; let badgeCache = null;
export const getBadgeCount = () => {
  if (badgeInflight) return badgeInflight;
  if (badgeCache && Date.now() - badgeCache.at < 2000) return Promise.resolve(badgeCache.data);
  badgeInflight = request('/notifications/badge-count')
    .then((data) => { badgeCache = { at: Date.now(), data }; return data; })
    .finally(() => { badgeInflight = null; });
  return badgeInflight;
};
