import { request, requestRaw, toQuery, withBody } from './api.js';

// مفتاح منع التكرار: واحد لكل فتح نموذج دفع/مصروف (إعادة الإرسال بنفس المفتاح لا تُسجل مرتين)
export const newIdempotencyKey = () => (crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '');

export const getFinanceOverview = () => request('/finance/overview');
export const getFinanceReport = (params) => request(`/finance/reports${toQuery(params)}`);
export const getFinanceSettings = () => request('/finance/settings');
export const saveFinanceSettings = (body) => request('/finance/settings', withBody('PUT', body));
export const listFeePlans = () => request('/finance/fee-plans');
export const createFeePlan = (body) => request('/finance/fee-plans', withBody('POST', body));
export const updateFeePlan = (id, body) => request(`/finance/fee-plans/${id}`, withBody('PATCH', body));
export const listBalances = (params) => requestRaw(`/finance/students${toQuery(params)}`);
export const getStatement = (id) => request(`/finance/students/${id}/statement`);
export const generateCharges = (body) => request('/finance/charges/generate', withBody('POST', body));
export const createCharge = (body) => request('/finance/charges', withBody('POST', body));
export const voidCharge = (id, reason) => request(`/finance/charges/${id}/void`, withBody('POST', { reason }));
export const createPayment = (body) => requestRaw('/finance/payments', withBody('POST', body));
export const listPayments = (params) => requestRaw(`/finance/payments${toQuery(params)}`);
export const voidPayment = (id, reason) => request(`/finance/payments/${id}/void`, withBody('POST', { reason }));
export const correctPayment = (id, body) => request(`/finance/payments/${id}/correct`, withBody('POST', body));
export const getReceipt = (id) => request(`/finance/payments/${id}/receipt`);
export const listExpenses = (params) => requestRaw(`/finance/expenses${toQuery(params)}`);
export const createExpense = (body) => requestRaw('/finance/expenses', withBody('POST', body));
export const voidExpense = (id, reason) => request(`/finance/expenses/${id}/void`, withBody('POST', { reason }));
export const correctExpense = (id, body) => request(`/finance/expenses/${id}/correct`, withBody('POST', body));
export const listStaff = () => request('/finance/staff');
export const createStaffRule = (body) => request('/finance/staff/rules', withBody('POST', body));
export const setStaffRuleActive = (id, active) => request(`/finance/staff/rules/${id}`, withBody('PATCH', { active }));
export const listPayouts = (params) => request(`/finance/payouts${toQuery(params)}`);
export const computePayouts = (periodKey) => request('/finance/payouts/compute', withBody('POST', { periodKey }));
export const adjustPayout = (id, adjustments) => request(`/finance/payouts/${id}`, withBody('PATCH', { adjustments }));
export const approvePayout = (id) => request(`/finance/payouts/${id}/approve`, { method: 'POST' });
export const payPayout = (id, body) => request(`/finance/payouts/${id}/pay`, withBody('POST', body));
export const voidPayout = (id, reason) => request(`/finance/payouts/${id}/void`, withBody('POST', { reason }));
export const getTreasury = (params) => request(`/finance/treasury${toQuery(params)}`);
export const createTreasuryEntry = (body) => request('/finance/treasury/entries', withBody('POST', body));
export const voidTreasuryEntry = (id, reason) => request(`/finance/treasury/entries/${id}/void`, withBody('POST', { reason }));
