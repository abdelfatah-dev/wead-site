const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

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

async function requestRaw(path, options = {}) {
  const token = localStorage.getItem('waed_token');
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) clearSession();
    throw new Error(result.message || 'تعذر الاتصال بالخادم. حاول مرة أخرى.');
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

const send = (method, body) => ({ method, body: JSON.stringify(body ?? {}) });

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
export const listSubscriptions = (params) => request(`/admin/subscriptions${toQuery(params)}`);

// الطلاب — createStudent بيرجع { data, parentCredentials }
export const listStudents = (params) => request(`/students${toQuery(params)}`);
export const getStudent = (id) => request(`/students/${id}`);
export const createStudent = (body) => requestRaw('/students', send('POST', body));
export const updateStudent = (id, body) => request(`/students/${id}`, send('PATCH', body));
export const updateStudentProgress = (id, body) => request(`/students/${id}/progress`, send('PATCH', body));

// الاشتراكات
export const getStudentSubscription = (id) => request(`/students/${id}/subscription`);
export const saveStudentSubscription = (id, body) => request(`/students/${id}/subscription`, send('PUT', body));
export const recordPayment = (id, body) => request(`/students/${id}/subscription/payments`, send('POST', body));
export const deletePayment = (id, paymentId) => request(`/students/${id}/subscription/payments/${paymentId}`, { method: 'DELETE' });

// المستخدمون — createUser بيرجع { data, credentials }
export const listUsers = (params) => request(`/users${toQuery(params)}`);
export const getUser = (id) => request(`/users/${id}`);
export const createUser = (body) => requestRaw('/users', send('POST', body));
export const updateUser = (id, body) => request(`/users/${id}`, send('PATCH', body));
export const resetUserPassword = (id) => request(`/users/${id}/reset-password`, { method: 'PATCH' });

// الحلقات
export const listHalaqas = (params) => request(`/halaqas${toQuery(params)}`);
export const getHalaqa = (id) => request(`/halaqas/${id}`);
export const createHalaqa = (body) => request('/halaqas', send('POST', body));
export const updateHalaqa = (id, body) => request(`/halaqas/${id}`, send('PATCH', body));
