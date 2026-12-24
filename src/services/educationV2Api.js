import { request, requestRaw, toQuery, withBody } from './api.js';

// القوائم المقسمة صفحات تعيد { data, pagination } (Phase 07a)
const paged = async (path, params) => { const r = await requestRaw(`${path}${toQuery(params)}`); return { data: r.data || [], pagination: r.pagination || null }; };
export const getReciters = () => request('/education-v2/audio/reciters?catalog=2');
export const getAyahTimings = (edition, surah) => request(`/education-v2/audio/timings?edition=${encodeURIComponent(edition)}&surah=${surah}`);
export const listListening = (params = {}) => paged('/education-v2/listening', params);
export const getListening = (id) => request(`/education-v2/listening/${id}`);
export const createListening = (body) => request('/education-v2/listening', withBody('POST', body));
export const updateListening = (id, body) => request(`/education-v2/listening/${id}`, withBody('PATCH', body));
export const saveListeningProgress = (id, body) => requestRaw(`/education-v2/listening/${id}/progress`, withBody('PATCH', body));
export const getForms = () => request('/education-v2/forms');
export const createForm = (body) => request('/education-v2/forms', withBody('POST', body));
export const updateForm = (id, body) => request(`/education-v2/forms/${id}`, withBody('PATCH', body));
export const submitFormResponse = (id, body) => request(`/education-v2/forms/${id}/responses`, withBody('POST', body));
export const getSupervision = (params = {}) => paged('/education-v2/supervision', params);
export const createSupervision = (body) => request('/education-v2/supervision', withBody('POST', body));
export const getAutomationRules = () => request('/education-v2/automation/rules');
export const createAutomationRule = (body) => request('/education-v2/automation/rules', withBody('POST', body));
export const getAutomationFollowUp = () => request('/education-v2/automation/follow-up');
export const updateAutomationRule = (id, body) => request(`/education-v2/automation/rules/${id}`, withBody('PATCH', body));
export const listResponses = (params = {}) => paged('/education-v2/responses', params);
export const getResponse = (id) => request(`/education-v2/responses/${id}`);
export const getVisit = (id) => request(`/education-v2/supervision/${id}`);
export const updateImprovement = (visitId, actionId, body) => request(`/education-v2/supervision/${visitId}/improvement/${actionId}`, withBody('PATCH', body));
