// كتب التفسير: نص كل آية يُحمّل عند الطلب من مصادر عامة، بلا أي تعديل على الكلام.
// tafsirIndex.json (مولَّد بمقارنة كل كتاب بنسخة مستقلة، آية آية):
//   groups: آيات يفسرها الكتاب معًا — other: مواضع ناقصة في المصدر الأول فتؤخذ من البديل — none: بلا نص سليم.
// ترقيم الآيات في كل الكتب بعدّ حفص.
import index from './tafsirIndex.json';

const CDN = 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@b6d01854b1b2e019e66cdaef6132e25521ee86f2/tafsir';
const cdn = (edition) => (s, a) => ({ url: `${CDN}/${edition}/${s}/${a}.json`, text: (d) => d.text });
const cloud = (edition) => (s, a) => ({ url: `https://api.alquran.cloud/v1/ayah/${s}:${a}/${edition}`, text: (d) => d.data.text });
const quranCom = (id) => (s, a) => ({ url: `https://api.quran.com/api/v4/tafsirs/${id}/by_ayah/${s}:${a}`, text: (d) => plain(d.tafsir.text) });

export const BOOKS = [
  { id: 'muyassar', name: 'الميسر', title: 'التفسير الميسر', author: 'نخبة من العلماء، مجمع الملك فهد', level: 'مختصر وسهل', from: cdn('ar-tafsir-muyassar') },
  { id: 'gharib', name: 'معاني الكلمات', title: 'الميسر في غريب القرآن', author: 'مجمع الملك فهد', level: 'معاني الكلمات', from: cdn('al-muyassar-fi-al-gharib'), empty: 'لا توجد في هذه الآية كلمات يشرحها الكتاب.' },
  { id: 'saadi', name: 'السعدي', title: 'تيسير الكريم الرحمن', author: 'عبد الرحمن السعدي', level: 'واضح ومتوسط', from: cdn('ar-tafsir-as-saadi') },
  { id: 'jalalayn', name: 'الجلالين', title: 'تفسير الجلالين', author: 'جلال الدين المحلي وجلال الدين السيوطي', level: 'مختصر جدًا', from: cloud('ar.jalalayn') },
  { id: 'ibn-kathir', name: 'ابن كثير', title: 'تفسير القرآن العظيم', author: 'إسماعيل بن كثير', level: 'موسّع بالأحاديث والآثار', from: cdn('ar-tafsir-ibn-kathir'), other: quranCom(14) },
  { id: 'baghawi', name: 'البغوي', title: 'معالم التنزيل', author: 'الحسين بن مسعود البغوي', level: 'متوسط بالمأثور', from: cdn('ar-tafsir-al-baghawi'), other: cloud('ar.baghawi') },
  { id: 'qurtubi', name: 'القرطبي', title: 'الجامع لأحكام القرآن', author: 'محمد بن أحمد القرطبي', level: 'موسّع في الأحكام', from: cloud('ar.qurtubi') },
];
export const bookOf = (id) => BOOKS.find((b) => b.id === id) || BOOKS[0];

// نطاق الآيات التي يفسرها الكتاب مع هذه الآية
export function rangeOf(bookId, surah, ayah) {
  for (const part of (index.groups[bookId]?.[surah] || '').split(',')) {
    const [from, to] = part.split('-').map(Number);
    if (ayah >= from && ayah <= to) return [from, to];
  }
  return [ayah, ayah];
}

export function sourceOf(bookId, surah, ayah) {
  const book = bookOf(bookId);
  const key = `${surah}:${ayah}`;
  if (index.none[book.id]?.includes(key)) return null;
  return (index.other[book.id]?.includes(key) ? book.other : book.from)(surah, ayah);
}

// رد فيه HTML ← نص بفقرات (لا يُعرض أي HTML من المصدر)
function plain(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('p,div,h1,h2,h3,h4,li,br').forEach((x) => x.append('\n\n'));
  return doc.body.textContent;
}

// نص الكتاب ← فقرات، وحواشي المحقق [[…]] منفصلة بأرقامها
export function parseTafsir(raw) {
  const notes = [];
  const text = String(raw || '').replace(/\r/g, '').replace(/\[\[([\s\S]*?)\]\]/g, (_, note) => { notes.push(note.replace(/\s+/g, ' ').trim()); return `[[${notes.length}]]`; });
  const paragraphs = text
    .split(/\n\s*\n|\n(?=\s*[•*])/)
    .map((p) => p.replace(/\s+/g, ' ').trim()) // السطر المفرد داخل الفقرة من تقسيم الصفحة المطبوعة
    .filter((p) => p && p !== '—');
  return { paragraphs, notes };
}

const cache = new Map();
export function loadTafsir(bookId, surah, ayah) {
  const [from] = rangeOf(bookId, surah, ayah);
  const key = `${bookId}:${surah}:${from}`;
  if (!cache.has(key)) {
    const source = sourceOf(bookId, surah, from);
    const promise = !source ? Promise.resolve({ paragraphs: [], notes: [], missing: true }) : fetch(source.url, { signal: AbortSignal.timeout?.(20000) }).then(async (response) => {
      if (response.status === 404) return { paragraphs: [], notes: [] };
      if (!response.ok) throw new Error('tafsir');
      return parseTafsir(source.text(await response.json()));
    });
    promise.catch(() => cache.delete(key));
    cache.set(key, promise);
    if (cache.size > 60) cache.delete(cache.keys().next().value);
  }
  return cache.get(key);
}
