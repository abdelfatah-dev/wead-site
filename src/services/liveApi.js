import { request, requestRaw, toQuery, withBody } from './api.js';

// WAED Live (Phase 08): كل القرارات على الخادم؛ هذه طبقة نداءات فقط.
const base = '/live/meetings';
export const getLiveOps = () => request('/live/ops');
export const getLiveStatus = () => request('/live/status');
export const listMeetings = async (params = {}) => {
  const r = await requestRaw(`${base}${toQuery(params)}`);
  return { data: r.data || [], pagination: r.pagination || null, meta: r.meta || {} };
};
export const getMeeting = (id) => request(`${base}/${id}`);
export const createMeeting = (body) => requestRaw(base, withBody('POST', body));
export const updateMeeting = (id, body) => request(`${base}/${id}`, withBody('PATCH', body));
export const cancelMeeting = (id) => request(`${base}/${id}/cancel`, { method: 'POST' });
export const startMeeting = (id) => request(`${base}/${id}/start`, { method: 'POST' });
export const endMeeting = (id) => request(`${base}/${id}/end`, { method: 'POST' });
export const joinMeeting = (id) => requestRaw(`${base}/${id}/join`, { method: 'POST' });
export const admission = (id, wait = 25) => request(`${base}/${id}/admission${toQuery({ wait })}`);
export const getLiveState = (id) => request(`${base}/${id}/state`);
export const raiseHand = (id, raised) => request(`${base}/${id}/hand`, withBody('POST', { raised }));
export const sendChat = (id, text) => request(`${base}/${id}/chat`, withBody('POST', { text }));
export const moderate = (id, body) => request(`${base}/${id}/moderate`, withBody('POST', body));
export const getLiveAttendance = (id) => request(`${base}/${id}/attendance`);
export const markAttendanceReviewed = (id) => request(`${base}/${id}/attendance-reviewed`, { method: 'POST' });
export const startForSession = (sessionId) => request(`/live/sessions/${sessionId}/start`, { method: 'POST' });
export const searchInvitees = (q) => request(`/live/invitees${toQuery({ q })}`);
