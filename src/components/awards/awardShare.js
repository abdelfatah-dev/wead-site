import { certificateFileName } from './certificateTemplates.js';

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const awardShareText = (award) => `🏅 ${award.title}\n${award.student?.fullName || ''}${award.halaqa ? ` — ${typeof award.halaqa === 'string' ? award.halaqa : award.halaqa.name}` : ''}\nمركز واعد لتعليم القرآن الكريم`;

// مشاركة يدوية: نافذة المشاركة للملف إن دعمها الجهاز، وإلا تنزيل + فتح التطبيق بالرسالة جاهزة
export async function shareAward(blob, award, toast, app = null) {
  const file = new File([blob], certificateFileName(award), { type: 'image/png' });
  if (!app && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: award.title, text: awardShareText(award) });
    } catch (err) {
      if (err?.name !== 'AbortError') throw err;
    }
    return;
  }
  downloadBlob(blob, file.name);
  const text = encodeURIComponent(awardShareText(award));
  const url = app === 'telegram'
    ? `https://t.me/share/url?url=${encodeURIComponent('https://waed.site')}&text=${text}`
    : `https://wa.me/?text=${text}`;
  window.open(url, '_blank', 'noopener,noreferrer');
  toast('تم تنزيل الصورة وفتح التطبيق — أرفق الصورة من التنزيلات واضغط إرسال بنفسك', 'info');
}
