import { useDialogs } from '../../../components/dashboard/DialogProvider.jsx';
import { moderate } from '../../../services/liveApi.js';

// إجراء إدارة على الخادم (مع تأكيد اختياري) ثم تحديث الحالة
export function useModerate(meetingId, refresh) {
  const { toast, confirm } = useDialogs();
  return async (body, { ask, done } = {}) => {
    if (ask && !(await confirm(ask))) return false;
    try { await moderate(meetingId, body); if (done) toast(done); refresh(); return true; } catch (e) { toast(e.message, 'error'); return false; }
  };
}
