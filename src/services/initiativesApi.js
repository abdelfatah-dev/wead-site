import { API_URL, request, requestRaw, toQuery, withBody } from './api.js';

// المبادرات التربوية (رجال الفجر). الحماية الفعلية والوقت من الخادم.
export const listInitiatives = () => request('/initiatives');
export const getInitiative = (id) => request(`/initiatives/${id}`);
export const createInitiative = (body) => request('/initiatives', withBody('POST', body));
export const updateInitiative = (id, body) => request(`/initiatives/${id}`, withBody('PATCH', body));
export const setInitiativeConsent = (id, body) => request(`/initiatives/${id}/consent`, withBody('POST', body));
export const startInitiativeAttempt = (id, student) => request(`/initiatives/${id}/attempts`, withBody('POST', student ? { student } : {}));
export const submitInitiativeEntry = (id, body) => requestRaw(`/initiatives/${id}/entries`, withBody('POST', body));
export const getInitiativeMine = (id, student) => request(`/initiatives/${id}/me${toQuery({ student })}`);
export const getInitiativeLeaderboard = (id, range) => request(`/initiatives/${id}/leaderboard${toQuery({ range })}`);
export const postInitiativeBoard = (id, range) => request(`/initiatives/${id}/board`, withBody('POST', { range }));
export const draftInitiativeAwards = (id, body) => request(`/initiatives/${id}/awards`, withBody('POST', body));
export const listInitiativeEntries = (id, params) => request(`/initiatives/${id}/entries${toQuery(params)}`);
export const listInitiativeGuests = (id, page) => requestRaw(`/initiatives/${id}/guests${toQuery({ page })}`);
export const removeInitiativeGuest = (id, guest) => request(`/initiatives/${id}/guests/${guest}`, { method: 'DELETE' });
export const reviewInitiativeEntry = (id, entryId, body) => request(`/initiatives/${id}/entries/${entryId}`, withBody('PATCH', body));

const NETWORK_ERROR = 'تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت ثم حاول مرة أخرى.';

// طلب ثنائي بالتوكن؛ عند انتهاء التوكن نجدد الجلسة عبر طلب عادي ثم نعيد المحاولة مرة واحدة
async function authorizedFetch(path, options = {}) {
  const run = () => fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...(options.headers || {}), Authorization: `Bearer ${localStorage.getItem('waed_token')}` },
  });
  let response;
  try { response = await run(); } catch { throw new Error(NETWORK_ERROR); }
  if (response.status === 401) {
    await request('/auth/me').catch(() => null);
    try { response = await run(); } catch { throw new Error(NETWORK_ERROR); }
  }
  return response;
}

// رفع صورة الكاميرا أو التسجيل الصوتي لمحاولة المشاركة الحالية
export async function uploadInitiativeProof(id, attempt, blob, aHash) {
  const response = await authorizedFetch(`/initiatives/${id}/attempts/${attempt.attemptId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', 'X-Attempt-Nonce': attempt.nonce, ...(aHash ? { 'X-Image-Hash': aHash } : {}) },
    body: blob,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.message || NETWORK_ERROR);
    error.status = response.status;
    error.code = result.code;
    throw error;
  }
  return result.data;
}

// ملف الإثبات للمراجع فقط (لا روابط عامة)
export async function fetchInitiativeProof(id, mediaId) {
  const response = await authorizedFetch(`/initiatives/${id}/media/${mediaId}`);
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.message || 'تعذر تحميل الملف');
  }
  return response.blob();
}
