// تطبيع نص للبحث بالعربي والإنجليزي: التشكيل والتطويل، أشكال الألف، التاء المربوطة، الياء، المسافات الزائدة، حالة الأحرف
// «عبدالباسط» تطابق «عبد الباسط» والعكس
export function matchesSearch(text, query) {
  const source = normalizeSearch(text), q = normalizeSearch(query);
  return source.includes(q) || source.replaceAll(' ', '').includes(q.replaceAll(' ', ''));
}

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
