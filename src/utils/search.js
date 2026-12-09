// تطبيع نص للبحث بالعربي والإنجليزي: التشكيل والتطويل، أشكال الألف، التاء المربوطة، الياء، المسافات الزائدة، حالة الأحرف
export function normalizeSearch(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}
