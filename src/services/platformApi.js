import { request, requestRaw, toQuery, withBody } from './api.js';

// Phase 07: مراجعة التقارير، الدرجات، التقارير الدورية، الإنجازات، التحليلات، محرك الأتمتة
const paged = async (path, params) => { const r = await requestRaw(`${path}${toQuery(params)}`); return { data: r.data || [], pagination: r.pagination || null }; };

export const addReviewNote = (sessionId, body) => request(`/reports/${sessionId}/review-notes`, withBody('POST', body));
export const resolveCorrection = (sessionId, response) => request(`/reports/${sessionId}/resolve-correction`, withBody('POST', { response }));
// قائمة الجلسات تعيد total/page/pages بدل كائن pagination
export const listReviewQueue = async (params = {}) => {
  const r = await requestRaw(`/sessions${toQuery(params)}`);
  return { data: r.data || [], pagination: { total: r.total ?? 0, page: r.page ?? 1, pages: r.pages ?? 1 } };
};
export const getScoring = () => request('/reports/scoring');
export const saveScoring = (body) => request('/reports/scoring', withBody('PUT', body));

export const listPeriodReports = (params = {}) => paged('/period-reports', params);
export const getPeriodReport = (id) => request(`/period-reports/${id}`);
export const generatePeriodReports = (body) => request('/period-reports/generate', withBody('POST', body));
export const updatePeriodReport = (id, body) => request(`/period-reports/${id}`, withBody('PATCH', body));

export const getAchievements = (studentId) => request(`/achievements/${studentId}`);
export const getAnalytics = (params = {}) => request(`/analytics/overview${toQuery(params)}`);

export const getAutomationCatalog = () => request('/education-v2/automation/catalog');
export const listAutomationRuns = (params = {}) => paged('/education-v2/automation/runs', params);
export const retryAutomationRun = (id) => request(`/education-v2/automation/runs/${id}/retry`, { method: 'POST' });
export const simulateAutomationRule = (id) => request(`/education-v2/automation/rules/${id}/simulate`, { method: 'POST' });

// مراجعة تقرير الجلسة قبل نشره في غرفة الحلقة
export const listRoomReportQueue = () => request('/sessions/report-review');
export const saveRoomReportReview = (enabled) => request('/sessions/report-review/settings', withBody('PUT', { enabled }));
export const publishRoomReport = (sessionId) => requestRaw(`/sessions/${sessionId}/publish-report`, { method: 'POST' });

// يوم الهمة
export const listHemma = (halaqa) => request(`/hemma${toQuery({ halaqa })}`);
export const createHemma = (body) => requestRaw('/hemma', withBody('POST', body));
export const updateHemma = (id, body) => requestRaw(`/hemma/${id}`, withBody('PATCH', body));
export const publishHemma = (id) => requestRaw(`/hemma/${id}/publish`, { method: 'POST' });
export const cancelHemma = (id) => requestRaw(`/hemma/${id}/cancel`, { method: 'POST' });
