// تحويل تصميم الكارت (SVG) لصورة PNG 1080×1080.
// الصورة الناتجة لازم تكون مستقلة: الخطوط والصور (اللوجو وصور الطلاب) بتتضمّن جواها كـdata URLs.
import logoUrl from '../../../assets/logo.png';
import wordUrl from '../../../assets/logo-word.png';
import { fetchStudentPhotoBlob } from '../../../services/api.js';
import { buildSvg, setAssets } from './designs.js';

export const CARD_SIZE = 1080;
const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Amiri:wght@700&family=Aref+Ruqaa:wght@700&family=Cairo:wght@600;700;800;900&family=El+Messiri:wght@600;700&family=IBM+Plex+Sans+Arabic:wght@500;700&family=Lalezar&display=swap';

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

// اللوجو مقصوص على حدوده (بألوانه الأصلية من غير أي تعديل)
let logoPromise = null;
function loadLogo() {
  if (!logoPromise) {
    logoPromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
        let x0 = width, y0 = height, x1 = 0, y1 = 0;
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            if (data[(y * width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
          }
        }
        if (x1 <= x0 || y1 <= y0) { resolve(c.toDataURL('image/png')); return; }
        const out = document.createElement('canvas');
        out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
        out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
        resolve(out.toDataURL('image/png'));
      };
      img.onerror = () => resolve('');
      img.src = logoUrl;
    });
  }
  return logoPromise;
}

// الخطوط مضمّنة (Google Fonts بيسمح بالـCORS). لو فشل التحميل الكارت يترسم بخطوط الجهاز.
let fontPromise = null;
function loadFontCss() {
  if (!fontPromise) {
    fontPromise = (async () => {
      try {
        const css = await (await fetch(FONTS_CSS)).text();
        // نكتفي بالحروف العربية واللاتينية الأساسية
        const blocks = css.split('/*').map((b) => `/*${b}`).filter((b) => /\/\* (arabic|latin) \*\//.test(b));
        const urls = [...new Set(blocks.join('\n').match(/https:\/\/[^)]+\.woff2/g) || [])];
        const map = new Map(await Promise.all(urls.map(async (u) => [u, await blobToDataUrl(await (await fetch(u)).blob())])));
        return blocks.join('\n').replace(/https:\/\/[^)]+\.woff2/g, (u) => map.get(u) || u);
      } catch {
        return '';
      }
    })();
  }
  return fontPromise;
}

// صورة الطالب من المنصة (لو ليه صورة) مصغّرة ومقصوصة مربع
const photoCache = new Map();
export function studentPhotoDataUrl(id, version) {
  if (!id || !version) return Promise.resolve(null);
  const key = `${id}:${version}`;
  if (!photoCache.has(key)) {
    photoCache.set(key, fetchStudentPhotoBlob(id, version).then(fileToSquareDataUrl).catch(() => null));
  }
  return photoCache.get(key);
}

// صورة من الجهاز أو من المنصة → مربع 600px (الكارت مش محتاج أكبر)
export function fileToSquareDataUrl(blob) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height), size = Math.min(600, side);
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      // القص من فوق شوية عشان الوش يفضل في النص
      const sx = (img.width - side) / 2, sy = Math.max(0, (img.height - side) * 0.3);
      c.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

// SVG كامل جاهز للعرض أو التحويل
let wordPromise = null;
const loadWord = () => {
  wordPromise ||= fetch(wordUrl).then((res) => res.blob()).then(blobToDataUrl).catch(() => '');
  return wordPromise;
};

export async function cardSvg(designId, model) {
  const [logo, word, fontCss] = await Promise.all([loadLogo(), loadWord(), loadFontCss()]);
  setAssets({ logo, word });
  return buildSvg(designId, model, fontCss);
}

// PNG
export async function cardBlob(designId, model) {
  const svg = await cardSvg(designId, model);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('تعذر رسم الكارت'));
      i.src = url;
    });
    const height = Number(svg.match(/<svg[^>]* height="(\d+)"/)?.[1]) || CARD_SIZE;
    const canvas = document.createElement('canvas');
    canvas.width = CARD_SIZE; canvas.height = height;
    canvas.getContext('2d').drawImage(img, 0, 0, CARD_SIZE, height);
    return await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('تعذر حفظ الصورة'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

// أدوات تجهيز البيانات
const latn = 'ar-EG-u-nu-latn';
export const dayLabel = (day) => (day ? new Intl.DateTimeFormat(latn, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`)) : '');
export const monthLabel = (day) => (day ? new Intl.DateTimeFormat(latn, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`)) : '');
export const halaqaLabel = (name) => (!name ? '' : (/^حلقة\s/.test(name) ? name : `حلقة ${name}`));
// الاسم المختصر: أول اسمين (أو 3)، والاسم المركب (عبد الله، أبو بكر، نور الدين) بيتحسب اسم واحد
export function shortName(full, count = 3) {
  const words = String(full || '').trim().split(/\s+/);
  const out = [];
  for (let i = 0, n = 0; i < words.length && n < count; n += 1) {
    while (i < words.length - 1 && /^(عبد|أبو|ابو|أبي|ابي|أم|ام|آل|ابن|بن|بنت)$/.test(words[i])) out.push(words[i++]);
    out.push(words[i++]);
    if (/^(الدين|الله|الإسلام|الاسلام)$/.test(words[i] || '')) out.push(words[i++]);
  }
  return out.join(' ');
}
// أسماء ثنائية لقايمة طلاب؛ لو اسمين اتشابهوا بيبقوا ثلاثي
export function shortNames(list) {
  const two = list.map((name) => shortName(name, 2));
  return two.map((name, i) => (two.indexOf(name) !== two.lastIndexOf(name) ? shortName(list[i], 3) : name));
}
