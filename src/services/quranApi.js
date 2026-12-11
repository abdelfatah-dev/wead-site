import { request, withBody } from './api.js';

// موضع القراءة في المصحف (لكل مستخدم)
export const getQuranPosition = () => request('/quran/position');
export const saveQuranPosition = (body) => request('/quran/position', withBody('PUT', body));
