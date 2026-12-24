import { request, requestRaw, toQuery, withBody } from './api.js';

// التكريم (فارس الحلقة / فارس الشهر / مخصص) — الصلاحيات الفعلية في الـbackend
export const getAwardCriteria = () => request('/awards/criteria');
export const saveAwardCriteria = (body) => requestRaw('/awards/criteria', withBody('PUT', body));
export const listAwardHalaqas = () => request('/awards/halaqas');
export const searchAwardStudents = (params) => request(`/awards/students${toQuery(params)}`);
export const getNominations = (body) => request('/awards/nominations', withBody('POST', body));
export const listAwards = (params) => request(`/awards${toQuery(params)}`);
export const createAward = (body) => requestRaw('/awards', withBody('POST', body));
export const updateAward = (id, body) => requestRaw(`/awards/${id}`, withBody('PATCH', body));
export const approveAward = (id) => requestRaw(`/awards/${id}/approve`, { method: 'POST' });
export const publishAward = (id) => requestRaw(`/awards/${id}/publish`, { method: 'POST' });
export const cancelAward = (id, reason) => requestRaw(`/awards/${id}/cancel`, withBody('POST', { reason }));
export const getMyAwards = (params) => request(`/awards/mine${toQuery(params)}`);
export const getAwardTemplates = () => request('/awards/template-settings');
export const saveAwardTemplates = (body) => requestRaw('/awards/template-settings', withBody('PUT', body));

// فرسان/نجمات الشهر من تقييم اليوم + تقرير الإدارة الشهري
export const generateMonthlyKnights = (body) => requestRaw('/awards/monthly', withBody('POST', body));
export const getMonthOverview = (params) => request(`/awards/month-overview${toQuery(params)}`);
