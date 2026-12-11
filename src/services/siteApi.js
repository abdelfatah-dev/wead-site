import { API_URL, request, requestRaw, toQuery, withBody } from './api.js';

// ===== الموقع العام (بدون تسجيل دخول) =====
export const getPublicSite = () => request('/site/public');
export const submitJoinRequest = (body) => requestRaw('/site/join-requests', withBody('POST', body));
// مسار الصورة من الخادم (/site/media/:id) → رابط كامل
export const siteMediaUrl = (path) => (path ? `${API_URL}${path}` : null);

// ===== إدارة المحتوى (الإدارة أو صلاحية site_content) =====
export const getSiteContent = () => request('/site/content');
export const saveSiteContent = (body) => requestRaw('/site/content', withBody('PUT', body));
export const uploadSiteImage = (file) => request('/site/media', { method: 'POST', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream' } });
export const listJoinRequests = (params) => requestRaw(`/site/join-requests${toQuery(params)}`);
export const updateJoinRequest = (id, body) => requestRaw(`/site/join-requests/${id}`, withBody('PATCH', body));
export const enrollJoinRequest = (id, body) => requestRaw(`/site/join-requests/${id}/enroll`, withBody('POST', body));

// معاينة صورة مرفوعة (قبل النشر) — تحتاج توكن، فتُحمَّل كـblob
export async function fetchSiteImagePreview(id) {
  const token = localStorage.getItem('waed_token');
  const response = await fetch(`${API_URL}/site/media/${id}/preview`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!response.ok) return null;
  return URL.createObjectURL(await response.blob());
}
