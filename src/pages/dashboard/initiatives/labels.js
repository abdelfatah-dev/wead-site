// تسميات وحسابات عرض مشتركة لصفحات المبادرات
export const METHOD_LABELS = { photo: 'صورة من الكاميرا', audio: 'تسجيل صوتي', declaration: 'تأكيد كتابي' };
export const ENTRY_STATUS = {
  approved: ['معتمدة', 'success'],
  pending: ['قيد المراجعة', 'warning'],
  flagged: ['تحتاج مراجعة', 'warning'],
  rejected: ['غير معتمدة', 'danger'],
};
export const INITIATIVE_STATUS = { draft: ['مسودة', 'neutral'], active: ['مفعلة', 'success'], ended: ['منتهية', 'neutral'] };
export const FLAG_LABELS = {
  duplicate_file: 'ملف مكرر سبق رفعه',
  similar_image: 'صورة مشابهة لصورة سابقة',
  scan_not_clean: 'لم يكتمل فحص الأمان',
  infected: 'ملف غير آمن',
};
export const HONEST_NOTE = 'الصورة أو التسجيل وسيلة تشجيع ومتابعة، وليست إثباتًا قطعيًا لأداء الصلاة. لا نستخدم التعرف على الوجه ولا تحديد الموقع، والوسائط يراها المراجعون المخولون فقط ثم تُحذف بعد مدة قصيرة.';

export const dayText = (day) => (day ? new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day}T12:00:00Z`)) : '');
export const shortDay = (day) => (day ? new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${day}T12:00:00Z`)) : '—');
export const timeText = (iso, timeZone = 'Africa/Cairo') => (iso ? new Intl.DateTimeFormat('ar-EG', { timeZone, hour: 'numeric', minute: '2-digit' }).format(new Date(iso)) : '');
export const hhmmText = (hhmm) => {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, h, m)));
};

export function windowMessage(state) {
  if (!state) return '';
  const close = hhmmText(state.closesAt);
  const open = hhmmText(state.opensAt);
  return {
    open: `التسجيل مفتوح اليوم حتى ${close}`,
    before_window: `التسجيل يبدأ اليوم ${open}`,
    closed_today: `انتهى تسجيل اليوم (حتى ${close}). موعدنا غدًا بإذن الله`,
    not_started: 'المبادرة لم تبدأ بعد',
    ended: 'انتهت المبادرة',
    inactive: 'المبادرة غير مفعلة حاليًا',
  }[state.state] || '';
}

export const countdownText = (ms) => {
  if (ms <= 0) return 'انتهى الوقت';
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
};
