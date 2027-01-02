// قوالب شهادات التكريم — رسم على canvas بخطوط المتصفح (عربي RTL سليم) بلا خدمات أو مكتبات خارجية.
// المقاس 2400×1700 (أفقي) ← PNG عالي الجودة للطباعة والمشاركة.
import logoUrl from '../../assets/logo.png';
import { halaqaLabel } from '../../utils/names.js';

export const SIZE = { w: 2400, h: 1700 };
const FONT = '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif';

export const TEMPLATES = [
  { id: 'classic', label: 'كلاسيكي' },
  { id: 'modern', label: 'عصري' },
  { id: 'crescent', label: 'ليلي مزخرف' },
  { id: 'minimal', label: 'بسيط' },
];

// ألوان مسموحة فقط (هوية واعد)
export const PALETTES = {
  teal: { label: 'أزرق واعد', primary: '#0c4d61', secondary: '#0f7986', accent: '#f5b820', paper: '#fbf8f1' },
  gold: { label: 'ذهبي', primary: '#6f5212', secondary: '#a9790c', accent: '#0c4d61', paper: '#fffaf0' },
  night: { label: 'كحلي', primary: '#14213d', secondary: '#0c4d61', accent: '#f5b820', paper: '#f7f7fb' },
  emerald: { label: 'زمردي', primary: '#0b5e47', secondary: '#13896a', accent: '#f5b820', paper: '#f4fbf7' },
};

export const TYPE_LABELS = { halaqa_knight: 'فارس الحلقة', month_knight: 'فارس الشهر', first_attendee: 'أول الحاضرين', custom: 'تكريم' };

const dayText = (day) => new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${day}T12:00:00Z`));
const monthText = (day) => new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(new Date(`${day}T12:00:00Z`));

export function periodText(award) {
  if (!award?.period) return '';
  if (award.type === 'month_knight') return `شهر ${monthText(award.period.from)}`;
  if (award.period.from === award.period.to) return dayText(award.period.from);
  return `من ${dayText(award.period.from)} إلى ${dayText(award.period.to)}`;
}

// النصوص الافتراضية المقترحة (قابلة للتعديل)
export function defaultTexts(award) {
  const body = {
    halaqa_knight: 'تقديرًا للتميّز في الحضور والحفظ والمراجعة والالتزام بالواجبات',
    month_knight: 'تقديرًا للتميّز والجهد المتواصل في حفظ كتاب الله ومراجعته',
    first_attendee: 'تقديرًا للحرص على التبكير والوصول أولًا إلى حلقة القرآن',
    custom: 'تقديرًا للجهد المتميز والعطاء المستمر',
  }[award?.type] || 'تقديرًا للجهد المتميز';
  return { headline: award?.title || TYPE_LABELS[award?.type] || 'شهادة تكريم', body, footer: 'مركز واعد لتعليم القرآن الكريم' };
}

let logoPromise = null;
export function loadLogo() {
  if (!logoPromise) {
    logoPromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = logoUrl;
    });
  }
  return logoPromise;
}

export async function ensureFonts() {
  try {
    await Promise.all([document.fonts.load(`700 80px ${FONT}`), document.fonts.load(`400 40px ${FONT}`)]);
  } catch { /* الخط الاحتياطي */ }
}

// ===== أدوات رسم =====
function fitFont(ctx, text, weight, size, maxWidth, min = 28) {
  let current = size;
  ctx.font = `${weight} ${current}px ${FONT}`;
  while (current > min && ctx.measureText(text).width > maxWidth) {
    current -= 4;
    ctx.font = `${weight} ${current}px ${FONT}`;
  }
  return current;
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) line = test;
    else { lines.push(line); line = word; }
  });
  if (line) lines.push(line);
  return lines;
}

function textCenter(ctx, text, x, y, { weight = 400, size = 40, color, maxWidth = 1600, min } = {}) {
  fitFont(ctx, text, weight, size, maxWidth, min);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillText(text, x, y);
}

function paragraph(ctx, text, x, y, { size = 44, color, maxWidth = 1500, lineHeight = 1.6, maxLines = 3 } = {}) {
  ctx.font = `400 ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  const lines = wrapLines(ctx, text, maxWidth).slice(0, maxLines);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * size * lineHeight));
  return y + lines.length * size * lineHeight;
}

// نجمة ثمانية (زخرفة إسلامية بسيطة)
function star8(ctx, cx, cy, r, color, fill = false, lineWidth = 4) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 16; i += 1) {
    const radius = i % 2 === 0 ? r : r * 0.62;
    const angle = (Math.PI / 8) * i;
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  if (fill) { ctx.fillStyle = color; ctx.fill(); } else { ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.stroke(); }
  ctx.restore();
}

function drawLogo(ctx, logo, cx, cy, width) {
  if (!logo) return;
  const h = (logo.height / logo.width) * width;
  ctx.drawImage(logo, cx - width / 2, cy - h / 2, width, h);
}

// صورة الطالب (اختيارية) في دائرة، أو وسام بديل
function portrait(ctx, photo, cx, cy, r, palette, { dark = false } = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = dark ? palette.secondary : '#ffffff';
  ctx.fill();
  if (photo) {
    ctx.clip();
    const scale = Math.max((2 * r) / photo.width, (2 * r) / photo.height);
    const w = photo.width * scale; const h = photo.height * scale;
    ctx.drawImage(photo, cx - w / 2, cy - h / 2, w, h);
  } else {
    star8(ctx, cx, cy, r * 0.72, palette.accent, true);
    star8(ctx, cx, cy, r * 0.5, dark ? palette.primary : palette.primary, true);
    ctx.font = `700 ${Math.round(r * 0.42)}px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', cx, cy + 4);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
}

function contentBlock(ctx, data, palette, { cx, top, width, ink, muted, nameColor, metaColor = palette.secondary }) {
  let y = top;
  textCenter(ctx, data.texts.headline, cx, y, { weight: 700, size: 120, color: palette.primary === ink ? palette.primary : ink, maxWidth: width });
  y += 110;
  textCenter(ctx, 'يتشرف مركز واعد بتكريم', cx, y, { size: 46, color: muted, maxWidth: width });
  y += 150;
  textCenter(ctx, data.studentName, cx, y, { weight: 700, size: 136, color: nameColor, maxWidth: width, min: 60 });
  y += 50;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(cx - 220, y, 440, 8);
  y += 120;
  y = paragraph(ctx, data.texts.body, cx, y, { size: 46, color: ink, maxWidth: width - 100, maxLines: 3 });
  const meta = [data.halaqa ? halaqaLabel(data.halaqa) : null, data.period].filter(Boolean).join(' — ');
  if (meta) textCenter(ctx, meta, cx, y + 30, { weight: 600, size: 42, color: metaColor, maxWidth: width });
}

function footer(ctx, data, palette, { cx, y, color }) {
  textCenter(ctx, data.texts.footer, cx, y, { weight: 600, size: 38, color, maxWidth: 1600 });
  if (data.dateText) textCenter(ctx, data.dateText, cx, y + 56, { size: 30, color, maxWidth: 1600 });
}

// ===== القوالب =====
const RENDERERS = {
  classic(ctx, data, p) {
    const { w, h } = SIZE;
    ctx.fillStyle = p.paper; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = p.primary; ctx.lineWidth = 26; ctx.strokeRect(60, 60, w - 120, h - 120);
    ctx.strokeStyle = p.accent; ctx.lineWidth = 6; ctx.strokeRect(108, 108, w - 216, h - 216);
    [[150, 150], [w - 150, 150], [150, h - 150], [w - 150, h - 150]].forEach(([x, y]) => { star8(ctx, x, y, 58, p.primary, true); star8(ctx, x, y, 30, p.accent, true); });
    drawLogo(ctx, data.logo, w / 2, 290, 340);
    if (data.photo) portrait(ctx, data.photo, 430, h / 2 + 40, 190, p);
    const cx = data.photo ? w / 2 + 170 : w / 2;
    contentBlock(ctx, data, p, { cx, top: 560, width: data.photo ? 1500 : 1800, ink: p.primary, muted: '#5d6f74', nameColor: p.secondary });
    footer(ctx, data, p, { cx: w / 2, y: h - 230, color: '#5d6f74' });
  },
  modern(ctx, data, p) {
    const { w, h } = SIZE;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    const band = 720;
    const grad = ctx.createLinearGradient(w - band, 0, w, h);
    grad.addColorStop(0, p.primary); grad.addColorStop(1, p.secondary);
    ctx.fillStyle = grad; ctx.fillRect(w - band, 0, band, h);
    for (let i = 0; i < 6; i += 1) star8(ctx, w - band / 2, 260 + i * 260, 90, 'rgba(255,255,255,0.07)', false, 6);
    ctx.fillStyle = p.accent; ctx.fillRect(w - band - 18, 0, 18, h);
    // شعار على خلفية بيضاء داخل الشريط
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.roundRect(w - band + 110, 140, band - 220, 220, 36); ctx.fill();
    drawLogo(ctx, data.logo, w - band / 2, 250, 330);
    portrait(ctx, data.photo, w - band / 2, h / 2 + 170, 200, p, { dark: true });
    textCenter(ctx, TYPE_LABELS[data.type] || 'تكريم', w - band / 2, h - 170, { weight: 700, size: 58, color: '#ffffff', maxWidth: band - 120 });
    const cx = (w - band) / 2;
    contentBlock(ctx, data, p, { cx, top: 480, width: w - band - 260, ink: p.primary, muted: '#5d6f74', nameColor: p.secondary });
    footer(ctx, data, p, { cx, y: h - 210, color: '#5d6f74' });
  },
  crescent(ctx, data, p) {
    const { w, h } = SIZE;
    const grad = ctx.createRadialGradient(w / 2, h / 2, 200, w / 2, h / 2, w * 0.7);
    grad.addColorStop(0, p.secondary); grad.addColorStop(1, p.primary);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    for (let x = 120; x < w; x += 240) for (let y = 120; y < h; y += 240) star8(ctx, x, y, 46, 'rgba(255,255,255,0.05)', false, 3);
    ctx.strokeStyle = p.accent; ctx.lineWidth = 8; ctx.strokeRect(80, 80, w - 160, h - 160);
    ctx.strokeStyle = 'rgba(245,184,32,0.45)'; ctx.lineWidth = 3; ctx.strokeRect(110, 110, w - 220, h - 220);
    // هلال
    const moon = document.createElement('canvas');
    moon.width = 220; moon.height = 220;
    const m = moon.getContext('2d');
    m.beginPath(); m.arc(110, 110, 92, 0, Math.PI * 2); m.fillStyle = p.accent; m.fill();
    m.globalCompositeOperation = 'destination-out';
    m.beginPath(); m.arc(148, 85, 82, 0, Math.PI * 2); m.fill();
    ctx.drawImage(moon, w / 2 - 110, 140);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath(); ctx.roundRect(140, h - 330, 380, 190, 30); ctx.fill();
    drawLogo(ctx, data.logo, 330, h - 235, 300);
    if (data.photo) portrait(ctx, data.photo, w - 420, h / 2 + 40, 180, p, { dark: true });
    const cx = data.photo ? w / 2 - 150 : w / 2;
    contentBlock(ctx, data, p, { cx, top: 540, width: data.photo ? 1450 : 1800, ink: '#ffffff', muted: 'rgba(255,255,255,0.8)', nameColor: p.accent, metaColor: '#ffe7a3' });
    footer(ctx, data, p, { cx: w / 2, y: h - 230, color: 'rgba(255,255,255,0.85)' });
  },
  minimal(ctx, data, p) {
    const { w, h } = SIZE;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = p.primary; ctx.fillRect(0, 0, w, 36);
    ctx.fillStyle = p.accent; ctx.fillRect(0, 36, w, 10);
    ctx.fillStyle = p.paper; ctx.fillRect(0, h - 200, w, 200);
    drawLogo(ctx, data.logo, w - 300, 190, 300);
    if (data.photo) portrait(ctx, data.photo, 330, 300, 140, p);
    contentBlock(ctx, data, p, { cx: w / 2, top: 560, width: 1800, ink: p.primary, muted: '#6b8187', nameColor: p.primary });
    footer(ctx, data, p, { cx: w / 2, y: h - 120, color: p.secondary });
  },
};

// data: { type, studentName, halaqa, period, texts, photo, logo, dateText }
export function renderCertificate(canvas, { templateId = 'classic', paletteId = 'teal', ...data }) {
  canvas.width = SIZE.w;
  canvas.height = SIZE.h;
  const ctx = canvas.getContext('2d');
  ctx.direction = 'rtl';
  const palette = PALETTES[paletteId] || PALETTES.teal;
  (RENDERERS[templateId] || RENDERERS.classic)(ctx, data, palette);
}

export const canvasToBlob = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('تعذر تجهيز الصورة'))), 'image/png');
});

export function certificateFileName(award) {
  const name = (award.student?.fullName || 'طالب').replace(/\s+/g, '-');
  return `تكريم-${name}-${award.period?.from || ''}.png`;
}

// رسم تكريم محفوظ على canvas (مع تعديلات المعاينة الاختيارية: قالب/ألوان/نصوص/صورة محلية)
export async function drawAward(canvas, award, { templateId, paletteId, texts, photo = null } = {}) {
  await ensureFonts();
  const logo = await loadLogo();
  const saved = Object.fromEntries(Object.entries(award.template?.texts || {}).filter(([, v]) => v));
  const custom = Object.fromEntries(Object.entries(texts || {}).filter(([, v]) => v && String(v).trim()));
  renderCertificate(canvas, {
    templateId: templateId || award.template?.id, paletteId: paletteId || award.template?.palette,
    type: award.type, studentName: award.student?.fullName || '',
    halaqa: typeof award.halaqa === 'string' ? award.halaqa : award.halaqa?.name || '',
    period: periodText(award), texts: { ...defaultTexts(award), ...(texts ? custom : saved) }, photo, logo,
    dateText: award.publishedAt ? `صدر في ${new Intl.DateTimeFormat('ar-EG', { dateStyle: 'long' }).format(new Date(award.publishedAt))}` : '',
  });
  return canvas;
}

// صورة PNG جاهزة لتكريم (للتنزيل من بوابة ولي الأمر والطالب)
export async function certificateBlob(award, options) {
  return canvasToBlob(await drawAward(document.createElement('canvas'), award, options));
}
