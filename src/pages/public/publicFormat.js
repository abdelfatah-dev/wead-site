export const SOCIALS = { facebook: 'فيسبوك', instagram: 'إنستجرام', youtube: 'يوتيوب', telegram: 'تيليجرام' };
export const dayText = (day, year) => (day ? new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}) }).format(new Date(`${day}T12:00:00Z`)) : '');
export const digits = (value) => String(value || '').replace(/[^\d+]/g, '');
export const waLink = (value, text) => {
  let n = digits(value).replace(/^\+/, '');
  if (n.startsWith('0')) n = `2${n}`;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
};
export const ageText = (n) => `${n} ${Number(n) >= 3 && Number(n) <= 10 ? 'سنوات' : 'سنة'}`;
