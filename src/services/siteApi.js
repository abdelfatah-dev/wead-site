import { API_URL, request, requestRaw, toQuery, withBody } from './api.js';

// ===== الموقع العام (بدون تسجيل دخول) =====
export const getPublicSite = () => request('/site/public');
export const submitJoinRequest = (body) => requestRaw('/site/join-requests', withBody('POST', body));
export const trackJoinRequest = (body) => request('/site/join-requests/track', withBody('POST', body));
export const sendContactMessage = (body) => requestRaw('/site/contact-messages', withBody('POST', body));
// المبادرات المفتوحة للجميع: رمز المشاركة محفوظ على جهاز الزائر فقط
const guestKey = (id) => `waed:initiative:${id}`;
export const guestToken = (id) => { try { return localStorage.getItem(guestKey(id)) || ''; } catch { return ''; } };
export const saveGuestToken = (id, token) => { try { if (token) localStorage.setItem(guestKey(id), token); else localStorage.removeItem(guestKey(id)); } catch { /* تصفح خاص */ } };
const guestHeaders = (id) => ({ 'Content-Type': 'application/json', ...(guestToken(id) ? { 'X-Participant-Token': guestToken(id) } : {}) });
export const getOpenInitiative = (id) => request(`/site/initiatives/${id}`, { headers: guestHeaders(id) });
export const joinOpenInitiative = (id, body) => request(`/site/initiatives/${id}/join`, { ...withBody('POST', body), headers: guestHeaders(id) });
export const checkinOpenInitiative = (id) => request(`/site/initiatives/${id}/checkin`, { ...withBody('POST', {}), headers: guestHeaders(id) });
// مسار الصورة من الخادم (/site/media/:id) → رابط كامل
export const siteMediaUrl = (path) => (path ? `${API_URL}${path}` : null);

// ===== إدارة المحتوى (الإدارة أو صلاحية site_content) =====
export const getSiteContent = () => request('/site/content');
export const saveSiteContent = (body) => requestRaw('/site/content', withBody('PUT', body));
export const uploadSiteImage = (file) => request('/site/media', { method: 'POST', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream' } });
export const listJoinRequests = (params) => requestRaw(`/site/join-requests${toQuery(params)}`);
export const updateJoinRequest = (id, body) => requestRaw(`/site/join-requests/${id}`, withBody('PATCH', body));
export const getJoinPlacement = (id) => request(`/site/join-requests/${id}/placement`);
export const enrollJoinRequest = (id, body) => requestRaw(`/site/join-requests/${id}/enroll`, withBody('POST', body));
export const listContactMessages = (params) => requestRaw(`/site/contact-messages${toQuery(params)}`);
export const updateContactMessage = (id, status) => requestRaw(`/site/contact-messages/${id}`, withBody('PATCH', { status }));

// معاينة صورة مرفوعة (قبل النشر) — تحتاج توكن، فتُحمَّل كـblob
export async function fetchSiteImagePreview(id) {
  const token = localStorage.getItem('waed_token');
  const response = await fetch(`${API_URL}/site/media/${id}/preview`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!response.ok) return null;
  return URL.createObjectURL(await response.blob());
}
