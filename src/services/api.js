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

export function saveSession(data) {
  localStorage.setItem('waed_token', data.token);
  localStorage.setItem('waed_refresh_token', data.refreshToken);
  localStorage.setItem('waed_user', JSON.stringify(data.user));
}

export function clearSession() {
  localStorage.removeItem('waed_token');
  localStorage.removeItem('waed_refresh_token');
  localStorage.removeItem('waed_user');
  localStorage.removeItem('waed:selectedChild');
}

export const getUserRole = () => getStoredUser()?.role ?? null;

const NETWORK_ERROR = 'تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت ثم حاول مرة أخرى.';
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

async function requestRaw(path, options = {}) {
  const response = await send(path, options);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) clearSession();
    if (response.status >= 500 && !result.message) throw new Error(NETWORK_ERROR);
    throw new Error(result.message || NETWORK_ERROR);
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

export const login = (phone, password) => request('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ phone, password }),
});

export async function logout() {
  try {
    await request('/auth/logout', { method: 'POST' });
  } catch {
    // نمسح الجلسة محليًا حتى لو انتهت صلاحية التوكن على الخادم.
  } finally {
    clearSession();
  }
}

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
export const deletePayment = (id, paymentId) => request(`/students/${id}/subscription/payments/${paymentId}`, { method: 'DELETE' });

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
