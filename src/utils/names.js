// الاسم المركب (عبد الله، أبو بكر، نور الدين) بيتحسب اسم واحد
const PREFIX = /^(عبد|أبو|ابو|أبي|ابي|أم|ام|آل|ابن|بن|بنت)$/;
const SUFFIX = /^(الدين|الله|الإسلام|الاسلام)$/;

// الاسم المختصر: أول count أسماء
export function shortName(full, count = 3) {
  const words = String(full || '').trim().split(/\s+/);
  const out = [];
  for (let i = 0, n = 0; i < words.length && n < count; n += 1) {
    while (i < words.length - 1 && PREFIX.test(words[i])) out.push(words[i++]);
    out.push(words[i++]);
    if (SUFFIX.test(words[i] || '')) out.push(words[i++]);
  }
  return out.join(' ');
}
export const firstName = (full) => shortName(full, 1);

// «حلقة كذا» من غير تكرار الكلمة لو اسم الحلقة نفسه بيبدأ بيها
export const halaqaLabel = (name) => (!name ? '' : (/^حلقة\s/.test(name) ? name : `حلقة ${name}`));
