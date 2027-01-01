// تنسيق نصوص التفسير: تقسيم للعرض فقط، وكل كلمة من الكتاب تظهر كما هي وبترتيبها

const LONG = 480; // فقرة أطول من هذا تُقسم عند نهاية جملة
function breathe(text) {
  const out = [];
  let rest = text.trim();
  while (rest.length > LONG * 1.4) {
    const ends = [...rest.slice(0, LONG * 1.4).matchAll(/[.؟!]\s+(?![^﴿{«]*[﴾}»])/g)].map((m) => m.index + 1).filter((i) => i > LONG * 0.45);
    if (!ends.length) break;
    const cut = ends.reduce((best, i) => (Math.abs(i - LONG) < Math.abs(best - LONG) ? i : best));
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return rest ? [...out, rest] : out;
}

/*
 * فقرة من الكتاب ← أجزاء [{ lead, quote, text: [] }]
 *   «وقوله تعالى: ﴿…﴾ أي …» جزء مستقل: الآية أولًا وتحتها شرحها
 */
const SAYING = /(^|[.،؛:؟!﴾}»)]\s*|\s(?=و))((?:و)?(?:قوله|قال)(?: تعالى| سبحانه| عز وجل| جل وعلا)*\s*:?\s*)(﴿[^﴾]{3,}﴾|\{[^}]{3,}\})/g;
export function sections(paragraph) {
  const marks = [...paragraph.matchAll(SAYING)].filter((m) => /قوله|تعالى|سبحانه|عز وجل|جل وعلا/.test(m[2]));
  const out = [];
  const first = marks.length ? marks[0].index + marks[0][1].length : paragraph.length;
  const head = paragraph.slice(0, first).trim();
  if (head) out.push({ text: breathe(head) });
  marks.forEach((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].index + marks[i + 1][1].length : paragraph.length;
    out.push({ lead: m[2].trim(), quote: m[3], text: breathe(paragraph.slice(m.index + m[0].length, end)) });
  });
  return out;
}

// «﴿كلمة﴾: معناها» أو «كلمة: معناها» ← { term, text }
export function termOf(line) {
  const m = /^(﴿[^﴾]+﴾|[^:]{2,70}?)\s*:\s*(.+)$/s.exec(line.trim());
  return m ? { term: m[1].replace(/[﴿﴾]/g, '').trim(), text: m[2].trim() } : null;
}
