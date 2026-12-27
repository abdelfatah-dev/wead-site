// أدوات عرض المحادثات (وقت، تاريخ، حجم، مدة) + حدود المرفقات (نفس حدود الخادم لرسالة خطأ مبكرة)
const time = new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' });
const dayMonth = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short' });
const fullDay = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export const formatTime = (iso) => (iso ? time.format(new Date(iso)) : '');

// وقت مختصر لقائمة المحادثات: اليوم → الساعة، أمس، أو التاريخ
export function formatListTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  const diff = (startOfDay(new Date()) - startOfDay(date)) / 86400000;
  if (diff === 0) return time.format(date);
  if (diff === 1) return 'أمس';
  return dayMonth.format(date);
}

export function dayLabel(iso) {
  const date = new Date(iso);
  const diff = (startOfDay(new Date()) - startOfDay(date)) / 86400000;
  if (diff === 0) return 'اليوم';
  if (diff === 1) return 'أمس';
  return fullDay.format(date);
}

export const sameDay = (a, b) => a && b && startOfDay(new Date(a)) === startOfDay(new Date(b));

export function formatSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// نفس قائمة الخادم (utils/reactions.js) وبنفس الترتيب
export const REACTIONS = [['👍', 'أعجبني'], ['❤️', 'أحببته'], ['🤲', 'دعاء'], ['🌟', 'ممتاز'], ['😊', 'أسعدني'], ['👏', 'أحسنت']];

export const ROLE_LABELS = { admin: 'الإدارة', teacher: 'معلم', supervisor: 'مشرف', parent: 'ولي أمر' };

const MB = 1024 * 1024;
export const ACCEPT = 'image/jpeg,image/png,image/gif,image/webp,application/pdf,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/webm,audio/aac,.m4a,.docx,.xlsx,.pptx';
export const VOICE_MAX_SECONDS = 5 * 60;

// تصنيف مبدئي من المتصفح (الخادم يتحقق من المحتوى الحقيقي ويرفض ما لا يطابق)
export function precheckFile(file) {
  const type = file.type || '';
  const name = file.name || '';
  let kind = 'document';
  let max = 15 * MB;
  if (type.startsWith('image/')) { kind = 'image'; max = 8 * MB; }
  else if (type === 'application/pdf' || /\.pdf$/i.test(name)) { kind = 'pdf'; max = 15 * MB; }
  else if (type.startsWith('video/')) { kind = 'video'; max = 30 * MB; }
  else if (type.startsWith('audio/') || /\.(m4a|mp3|ogg|wav|aac)$/i.test(name)) { kind = 'audio'; max = 10 * MB; }
  else if (!/\.(docx|xlsx|pptx)$/i.test(name)) return { error: 'نوع الملف غير مسموح. المسموح: الصور، PDF، الفيديو، الصوت، ومستندات Word/Excel/PowerPoint.' };
  if (file.size > max) return { error: `حجم الملف أكبر من المسموح (${Math.round(max / MB)} ميجابايت).` };
  if (!file.size) return { error: 'الملف فارغ.' };
  return { kind };
}

// مدة فيديو/صوت من المتصفح قبل الرفع (للصيغ التي لا يقرأ الخادم مدتها)
export function mediaDuration(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement(file.type.startsWith('video/') ? 'video' : 'audio');
    el.preload = 'metadata';
    const done = (value) => { URL.revokeObjectURL(url); resolve(value); };
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? el.duration : null);
    el.onerror = () => done(null);
    setTimeout(() => done(null), 5000);
    el.src = url;
  });
}

export const newClientKey = () => `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
