// تصميمات كروت التكريم المربعة (1080×1080) لجروبات الحلقات — SVG يتحول لصورة PNG.
// الولاد: فارس الحلقة / فارس الشهر / أوائل الحاضرين (بالصور). البنات: نجمة الحلقة / نجمة الشهر / أوائل الحاضرات (من غير صور).
// قاعدة ثابتة: لوجو واعد يظهر دايمًا بألوانه الأصلية (على الغامق فوق قاعدة فاتحة).

import { starReportHeight, waedDesigns } from './waedDesigns.js';

// الأصول (اللوجو كـdata URL) بتتحط قبل الرسم من render.js
const ASSETS = { logo: '', word: '' };
export function setAssets(next) { Object.assign(ASSETS, next); }


// ====================== أدوات مشتركة ======================
const W = 1080, C = 540;
const FONT_T = { ruqaa: "'Aref Ruqaa',serif", messiri: "'El Messiri',sans-serif", cairo: "Cairo,sans-serif" };

// تدرجات الدهبي المعدني + ظلال
function defs(p) {
  return `
  <linearGradient id="${p}gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#8a5a14"/><stop offset=".22" stop-color="#d4a046"/><stop offset=".45" stop-color="#fbe7a8"/>
    <stop offset=".62" stop-color="#d8a54a"/><stop offset="1" stop-color="#7d5011"/></linearGradient>
  <linearGradient id="${p}goldV" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fdf0c2"/><stop offset=".35" stop-color="#e6b85a"/><stop offset=".7" stop-color="#b67f22"/><stop offset="1" stop-color="#e9c06a"/></linearGradient>
  <linearGradient id="${p}goldT" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff3c9"/><stop offset=".5" stop-color="#f1c565"/><stop offset=".52" stop-color="#d79b34"/><stop offset="1" stop-color="#f6d27c"/></linearGradient>
  <filter id="${p}sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity=".28"/></filter>
  <filter id="${p}shs" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity=".25"/></filter>
  <filter id="${p}glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>
  <pattern id="${p}geo" width="90" height="90" patternUnits="userSpaceOnUse">${star8(45, 45, 30, 'none', 'currentColor', 1.6)}<circle cx="45" cy="45" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M0 0L15 15M90 0L75 15M0 90L15 75M90 90L75 75" stroke="currentColor" stroke-width="1.6"/></pattern>`;
}

// نجمة ثمانية (ربع الحزب)
function star8pts(cx, cy, R) {
  const r = R * 0.7654, pts = [];
  for (let i = 0; i < 16; i++) { const a = (Math.PI / 8) * i - Math.PI / 2, rr = i % 2 ? r : R; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
  return pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
}
const star8 = (cx, cy, R, fill, stroke, sw = 2) => `<polygon points="${star8pts(cx, cy, R)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const star5 = (x, y, r, fill) => { let p = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * .42 : r; p.push((x + rr * Math.cos(a)).toFixed(1) + ',' + (y + rr * Math.sin(a)).toFixed(1)); } return `<polygon points="${p.join(' ')}" fill="${fill}"/>`; };
const sparkle = (x, y, r, fill, op = 1) => `<path opacity="${op}" fill="${fill}" d="M${x} ${y - r}C${x + r * .12} ${y - r * .12} ${x + r * .12} ${y - r * .12} ${x + r} ${y}C${x + r * .12} ${y + r * .12} ${x + r * .12} ${y + r * .12} ${x} ${y + r}C${x - r * .12} ${y + r * .12} ${x - r * .12} ${y + r * .12} ${x - r} ${y}C${x - r * .12} ${y - r * .12} ${x - r * .12} ${y - r * .12} ${x} ${y - r}Z"/>`;

// غصن غار حقيقي: ساق منحنية وورق مدبب بيصغر للطرف
function laurel(x0, y0, h, side, fill, rib, opt = {}) {
  const n = opt.n || 11, L0 = opt.leaf || 70, bow = opt.bow || 0.36;
  const P0 = [x0, y0], P1 = [x0 + side * h * bow, y0 - h * 0.48], P2 = [x0 + side * h * 0.06, y0 - h];
  const B = t => [(1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0], (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1]];
  const D = t => [2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]), 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1])];
  const leaf = (L) => `M0 0C${L * .28} ${-L * .26} ${L * .72} ${-L * .22} ${L} 0C${L * .72} ${L * .22} ${L * .28} ${L * .26} 0 0Z`;
  let g = `<path d="M${P0}Q${P1} ${P2}" stroke="${fill}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  for (let i = 0; i < n; i++) {
    const t = 0.06 + (i / (n - 1)) * 0.9, [x, y] = B(t), [dx, dy] = D(t), th = Math.atan2(dy, dx) * 180 / Math.PI, L = L0 * (1 - 0.5 * t);
    [[th + side * 42, 1], [th - side * 38, 0.92]].forEach(([a, s]) => {
      g += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})"><path d="${leaf(L * s)}" fill="${fill}"/><path d="M${L * s * .08} 0L${L * s * .82} 0" stroke="${rib}" stroke-width="2" opacity=".55"/></g>`;
    });
  }
  const [tx, ty] = B(0.99), [dx, dy] = D(0.99), th = Math.atan2(dy, dx) * 180 / Math.PI;
  g += `<g transform="translate(${tx} ${ty}) rotate(${th})"><path d="${leaf(L0 * .5)}" fill="${fill}"/></g>`;
  return `<g filter="${opt.filter || ''}">${g}</g>`;
}
const wreath = (cx, cy, h, gap, fill, rib, opt) => laurel(cx - gap, cy, h, -1, fill, rib, opt) + laurel(cx + gap, cy, h, 1, fill, rib, opt);

// صورة: قوس / دايرة / نجمة ثمانية
// صورة الطالب؛ لو مش موجودة يظهر لوجو واعد على خلفية كريمي
const pic = (img, x, y, w, h, clip) => (img
  ? `<image href="${img}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clip})"/>`
  : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f7f1e3" clip-path="url(#${clip})"/><image href="${ASSETS.logo}" x="${x + w * .22}" y="${y + h * .22}" width="${w * .56}" height="${h * .56}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clip})"/>`);
function photoArch(p, x, y, w, h, img, frame, frameW = 14) {
  const r = w / 2, d = `M${x} ${y + h}V${y + r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h}Z`;
  return `<clipPath id="${p}pa"><path d="${d}"/></clipPath>
    <path d="${d}" fill="#000" opacity=".25" transform="translate(0 12)" filter="url(#${p}shs)"/>
    ${pic(img, x, y, w, h, `${p}pa`)}
    <path d="${d}" fill="none" stroke="${frame}" stroke-width="${frameW}"/>
    <path d="M${x - 22} ${y + h}V${y + r}A${r + 22} ${r + 22} 0 0 1 ${x + w + 22} ${y + r}V${y + h}" fill="none" stroke="${frame}" stroke-width="3" opacity=".9"/>`;
}
function photoCircle(p, cx, cy, r, img, ring, k = '') {
  return `<clipPath id="${p}pc${k}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
    <circle cx="${cx}" cy="${cy}" r="${r + 16}" fill="${ring}" filter="url(#${p}sh)"/>
    <circle cx="${cx}" cy="${cy}" r="${r + 5}" fill="#fff"/>
    ${pic(img, cx - r, cy - r, 2 * r, 2 * r, `${p}pc${k}`)}
    <circle cx="${cx}" cy="${cy}" r="${r + 26}" fill="none" stroke="${ring}" stroke-width="2.5" stroke-dasharray="2 9" stroke-linecap="round"/>`;
}
function photoStar(p, cx, cy, R, img, frame) {
  return `<clipPath id="${p}ps"><polygon points="${star8pts(cx, cy, R)}"/></clipPath>
    <polygon points="${star8pts(cx, cy, R + 18)}" fill="${frame}" filter="url(#${p}sh)"/>
    <polygon points="${star8pts(cx, cy, R + 4)}" fill="#fff"/>
    ${pic(img, cx - R, cy - R, 2 * R, 2 * R, `${p}ps`)}
    <polygon points="${star8pts(cx, cy, R + 34)}" fill="none" stroke="${frame}" stroke-width="3"/>`;
}

// خرطوشة (لوحة العنوان) بأطراف مدببة وإطار مزدوج
function cartouche(cx, cy, w, h, fill, stroke, tip = 40, sw = 6) {
  const x = cx - w / 2, y = cy - h / 2;
  const d = (o) => `M${x - o} ${y - o}H${x + w + o}L${x + w + tip + o * 1.4} ${cy}L${x + w + o} ${y + h + o}H${x - o}L${x - tip - o * 1.4} ${cy}Z`;
  return `<path d="${d(0)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/><path d="${d(-12)}" fill="none" stroke="${stroke}" stroke-width="1.6" opacity=".8"/>`;
}
// شريط بطيّات
function ribbon(cx, cy, w, h, front, back, fold) {
  const x = cx - w / 2, y = cy - h / 2, t = 70, dn = 26;
  return `<path d="M${x - t} ${y + dn}H${x + 40}V${y + h + dn}H${x - t}L${x - t + 34} ${y + dn + h / 2}Z" fill="${back}"/>
    <path d="M${x + w + t} ${y + dn}H${x + w - 40}V${y + h + dn}H${x + w + t}L${x + w + t - 34} ${y + dn + h / 2}Z" fill="${back}"/>
    <path d="M${x} ${y + h}L${x + 40} ${y + h + dn}V${y + h}Z" fill="${fold}"/><path d="M${x + w} ${y + h}L${x + w - 40} ${y + h + dn}V${y + h}Z" fill="${fold}"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${front}"/>
    <path d="M${x} ${y + 9}H${x + w}M${x} ${y + h - 9}H${x + w}" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-dasharray="1 7"/>`;
}
// فاصل زخرفي
const divider = (cx, y, w, c) => `<g stroke="${c}" fill="${c}"><path d="M${cx - w / 2} ${y}H${cx - 30}M${cx + 30} ${y}H${cx + w / 2}" stroke-width="2.5"/>
  <rect x="${cx - 9}" y="${y - 9}" width="18" height="18" transform="rotate(45 ${cx} ${y})"/>
  <circle cx="${cx - w / 2}" cy="${y}" r="5"/><circle cx="${cx + w / 2}" cy="${y}" r="5"/><circle cx="${cx - 22}" cy="${y}" r="3.5"/><circle cx="${cx + 22}" cy="${y}" r="3.5"/></g>`;
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// عرض تقريبي للنص العربي؛ لو أطول من المسموح يصغر الخط
const fitSize = (text, size, maxW, font) => {
  const k = font === FONT_T.ruqaa ? 0.46 : 0.5, w = String(text ?? '').length * size * k;
  return w > maxW ? Math.max(18, Math.floor(maxW / (String(text).length * k))) : size;
};
const T = (x, y, size, fill, text, font = FONT_T.cairo, weight = 800, extra = '', maxW = 940) =>
  `<text x="${x}" y="${y}" font-size="${fitSize(text, size, maxW, font)}" fill="${fill}" font-family="${font}" font-weight="${weight}" text-anchor="middle" direction="rtl" ${extra}>${esc(text)}</text>`;
// اللوجو بألوانه الأصلية دايمًا. على الخلفيات الغامقة بيتحط فوق قاعدة فاتحة (من غير تغيير ألوانه)
const logo = (x, y, s, onDark) => {
  const w = s * 261 / 268, pad = s * .14;
  const plate = onDark ? `<rect x="${x - pad}" y="${y - pad}" width="${w + 2 * pad}" height="${s + 2 * pad}" rx="${s * .22}" fill="#000" opacity=".18" transform="translate(0 6)"/><rect x="${x - pad}" y="${y - pad}" width="${w + 2 * pad}" height="${s + 2 * pad}" rx="${s * .22}" fill="#fffdf8" stroke="#d9a441" stroke-width="3"/>` : '';
  return plate + `<image href="${ASSETS.logo}" x="${x}" y="${y}" width="${w}" height="${s}"/>`;
};
// فانوس معلّق أنيق
function lantern(p, x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})" filter="url(#${p}shs)">
    <path d="M60 -400V18" stroke="url(#${p}gold)" stroke-width="3"/>
    <circle cx="60" cy="26" r="9" fill="none" stroke="url(#${p}gold)" stroke-width="4"/>
    <path d="M28 70Q60 18 92 70Z" fill="url(#${p}gold)"/><rect x="22" y="68" width="76" height="12" rx="5" fill="url(#${p}gold)"/>
    <path d="M30 80H90L84 172H36Z" fill="#ffcf6b" opacity=".22"/>
    <path d="M30 80H90L84 172H36Z M60 80V172 M44 80L46 172 M76 80L74 172 M33 126H87" fill="none" stroke="url(#${p}gold)" stroke-width="4"/>
    <ellipse cx="60" cy="130" rx="9" ry="16" fill="#fff1b8"/><circle cx="60" cy="130" r="40" fill="#ffd36b" opacity=".25" filter="url(#${p}glow)"/>
    <rect x="26" y="172" width="68" height="13" rx="5" fill="url(#${p}gold)"/><path d="M38 185H82L66 214H54Z" fill="url(#${p}gold)"/><circle cx="60" cy="222" r="6" fill="url(#${p}gold)"/></g>`;
}
// هلال
const crescent = (cx, cy, r, fill) => `<path d="M${cx} ${cy - r}A${r} ${r} 0 1 0 ${cx + r * .95} ${cy + r * .32}A${r * .82} ${r * .82} 0 1 1 ${cx} ${cy - r}Z" fill="${fill}"/>`;
// سيلويت مسجد
function mosque(y, fill) {
  let s = `<rect x="0" y="${y}" width="1080" height="${1080 - y}" fill="${fill}"/>`;
  const dome = (cx, r, base) => `<path d="M${cx - r} ${base}C${cx - r} ${base - r * 1.25} ${cx - r * .2} ${base - r * 1.35} ${cx} ${base - r * 1.75}C${cx + r * .2} ${base - r * 1.35} ${cx + r} ${base - r * 1.25} ${cx + r} ${base}Z" fill="${fill}"/><rect x="${cx - 2}" y="${base - r * 1.75 - 26}" width="4" height="26" fill="${fill}"/>${crescentTiny(cx, base - r * 1.75 - 32, fill)}`;
  const minaret = (cx, h) => `<rect x="${cx - 13}" y="${y - h}" width="26" height="${h}" fill="${fill}"/><rect x="${cx - 21}" y="${y - h * .62}" width="42" height="9" fill="${fill}"/><rect x="${cx - 19}" y="${y - h + 4}" width="38" height="9" fill="${fill}"/><path d="M${cx - 13} ${y - h}L${cx} ${y - h - 46}L${cx + 13} ${y - h}Z" fill="${fill}"/>`;
  s += `<rect x="330" y="${y - 70}" width="420" height="70" fill="${fill}"/>` + dome(540, 120, y - 60) + dome(400, 55, y - 60) + dome(680, 55, y - 60) + minaret(110, 250) + minaret(970, 250);
  s += `<rect x="0" y="${y - 30}" width="1080" height="30" fill="${fill}"/>`;
  return s;
}
const crescentTiny = (cx, cy, f) => `<path d="M${cx} ${cy - 10}A10 10 0 1 0 ${cx + 9} ${cy + 4}A8 8 0 1 1 ${cx} ${cy - 10}Z" fill="${f}"/>`;
const DUA = 'بارك الله فيه ونفع به، وجعله من أهل القرآن وخاصّته';

// ====================== فارس الحلقة ======================
const knight = {
  // 1) كلاسيكي واعد — نفس روح كروت الجروب، أنضف وأفخم
  classic(p, d) {
    return `
    <rect width="1080" height="1080" fill="#f6f2ea"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#e4d9c3" opacity=".38"/>
    <radialGradient id="${p}bg" cx=".5" cy=".3" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <rect width="1080" height="1080" fill="url(#${p}bg)"/>
    <linearGradient id="${p}navy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#103f5e"/><stop offset="1" stop-color="#071f33"/></linearGradient>
    <path d="M0 600Q540 760 1080 600V1080H0Z" fill="url(#${p}navy)"/>
    <path d="M0 600Q540 760 1080 600V1080H0Z" fill="url(#${p}geo)" style="color:#1d5a80" opacity=".45"/>
    <path d="M0 600Q540 760 1080 600" stroke="url(#${p}gold)" stroke-width="9" fill="none"/>
    <path d="M0 622Q540 782 1080 622" stroke="url(#${p}gold)" stroke-width="2" fill="none" opacity=".8"/>
    ${logo(48, 34, 150)}
    ${lantern(p, 905, -10, .95)}
    ${wreath(C, 610, 470, 245, `url(#${p}gold)`, '#7a4f10', { n: 12, leaf: 74, filter: `url(#${p}shs)` })}
    ${photoArch(p, 330, 110, 420, 500, d.img, `url(#${p}gold)`)}
    <g filter="url(#${p}sh)">${cartouche(C, 690, 560, 118, `url(#${p}navy)`, `url(#${p}gold)`, 46, 7)}</g>
    ${T(C, 718, 76, `url(#${p}goldT)`, 'فارس الحلقة', FONT_T.messiri, 700)}
    <rect x="260" y="772" width="560" height="166" rx="22" fill="#fbf8f1" stroke="url(#${p}gold)" stroke-width="5" filter="url(#${p}sh)"/>
    ${T(C, 846, 62, '#0c3550', d.name, FONT_T.cairo, 900)}
    ${divider(C, 873, 330, '#c4923a')}
    ${T(C, 916, 36, '#5c4518', d.halaqa, FONT_T.cairo, 700)}
    ${T(C, 1022, 30, '#f3d48a', DUA, FONT_T.cairo, 700)}
    ${sparkle(170, 300, 18, '#d7a647', .8)}${sparkle(210, 250, 9, '#d7a647', .8)}${sparkle(880, 420, 14, '#d7a647', .8)}`;
  },

  // 2) تركواز ودهبي — روح بوستر نجمات الشهر، مودرن
  teal(p, d) {
    return `
    <rect width="1080" height="1080" fill="#fbf8f2"/>
    <linearGradient id="${p}t1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fdccd"/><stop offset="1" stop-color="#2fa595"/></linearGradient>
    <linearGradient id="${p}t2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d6b63"/><stop offset="1" stop-color="#084a46"/></linearGradient>
    <path d="M0 0H470C380 70 300 40 210 90S70 190 0 230Z" fill="url(#${p}t1)"/>
    <path d="M0 0H300C240 50 160 40 100 90S30 150 0 160Z" fill="#fff" opacity=".25"/>
    <path d="M1080 0H640C730 90 820 50 900 110S1010 220 1080 250Z" fill="url(#${p}t1)" opacity=".85"/>
    <path d="M0 1080V940Q540 860 1080 940V1080Z" fill="url(#${p}t2)"/>
    <path d="M0 940Q540 860 1080 940" stroke="url(#${p}gold)" stroke-width="6" fill="none"/>
    ${sparkle(150, 330, 26, '#f2b630')}${sparkle(185, 285, 11, '#f2b630')}${sparkle(940, 360, 30, '#f2b630')}${sparkle(905, 410, 12, '#f2b630')}${sparkle(120, 640, 18, '#f2b630')}${sparkle(975, 660, 20, '#f2b630')}
    ${logo(C - 70, 24, 140)}
    ${wreath(C, 560, 390, 215, `url(#${p}gold)`, '#7a4f10', { n: 11, leaf: 64, filter: `url(#${p}shs)` })}
    ${photoCircle(p, C, 395, 178, d.img, `url(#${p}gold)`)}
    <g filter="url(#${p}sh)"><rect x="275" y="610" width="530" height="112" rx="56" fill="url(#${p}t2)"/><rect x="287" y="622" width="506" height="88" rx="44" fill="none" stroke="url(#${p}gold)" stroke-width="3"/></g>
    ${T(C, 688, 66, '#fff', 'فارس الحلقة', FONT_T.cairo, 900)}
    <g filter="url(#${p}shs)">${ribbon(C, 795, 620, 104, `url(#${p}goldV)`, '#c48a22', '#8a5a14')}</g>
    ${T(C, 818, 62, '#3f2a05', d.name, FONT_T.cairo, 900)}
    <rect x="320" y="866" width="440" height="70" rx="35" fill="#fff" filter="url(#${p}shs)"/>
    ${T(C, 913, 38, '#0b4a45', d.halaqa, FONT_T.cairo, 800)}
    ${T(C, 1022, 30, '#f3d48a', DUA, FONT_T.cairo, 700)}`;
  },

  // 3) ليلي — كحلي، هلال ونجوم، خط رقعة
  night(p, d) {
    const stars = [[110, 150, 9], [200, 80, 6], [330, 140, 5], [770, 70, 6], [980, 300, 7], [90, 470, 6], [1000, 520, 5], [150, 780, 7], [940, 780, 6], [260, 260, 4], [820, 250, 4]];
    return `
    <radialGradient id="${p}sky" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#1d557c"/><stop offset=".55" stop-color="#0c2c47"/><stop offset="1" stop-color="#061726"/></radialGradient>
    <rect width="1080" height="1080" fill="url(#${p}sky)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#d9a441" opacity=".07"/>
    <circle cx="${C}" cy="380" r="300" fill="#f5c867" opacity=".10" filter="url(#${p}glow)"/>
    ${stars.map(([x, y, r]) => sparkle(x, y, r * 2.2, '#f8dc94', .9)).join('')}
    <g filter="url(#${p}shs)">${crescent(905, 150, 70, `url(#${p}gold)`)}</g>
    <rect x="32" y="32" width="1016" height="1016" rx="34" fill="none" stroke="url(#${p}gold)" stroke-width="5"/>
    <rect x="48" y="48" width="984" height="984" rx="26" fill="none" stroke="#d9a441" stroke-width="1.5" opacity=".6"/>
    ${[[48, 48], [1032, 48], [48, 1032], [1032, 1032]].map(([x, y]) => star8(x, y, 20, `url(#${p}gold)`, 'none')).join('')}
    ${logo(84, 80, 110, true)}
    ${wreath(C, 600, 430, 225, `url(#${p}gold)`, '#5d3c0b', { n: 12, leaf: 66 })}
    ${photoArch(p, 350, 140, 380, 450, d.img, `url(#${p}gold)`, 12)}
    ${T(C, 718, 112, `url(#${p}goldT)`, 'فارس الحلقة', FONT_T.ruqaa, 700, `filter="url(#${p}shs)"`)}
    ${divider(C, 760, 420, '#d9a441')}
    ${T(C, 840, 66, '#fff', d.name, FONT_T.cairo, 900)}
    ${T(C, 902, 38, '#9fd3e0', d.halaqa, FONT_T.cairo, 700)}
    ${T(C, 985, 30, '#f3d48a', DUA, FONT_T.cairo, 700)}`;
  },

  // 4) دهبي فاخر — شهادة كريمي ببرواز إسلامي ونجمة ثمانية
  gold(p, d) {
    const corner = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})">${star8(0, 0, 34, `url(#${p}gold)`, 'none')}<path d="M44 0H170M0 44V170" stroke="url(#${p}gold)" stroke-width="4"/><circle cx="182" cy="0" r="6" fill="#b8862e"/><circle cx="0" cy="182" r="6" fill="#b8862e"/>${star8(0, 0, 14, '#fbf6ec', 'none')}</g>`;
    return `
    <radialGradient id="${p}paper" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#f1e6cd"/></radialGradient>
    <rect width="1080" height="1080" fill="url(#${p}paper)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#d9c28d" opacity=".16"/>
    <rect x="28" y="28" width="1024" height="1024" fill="none" stroke="url(#${p}gold)" stroke-width="16"/>
    <rect x="56" y="56" width="968" height="968" fill="none" stroke="#b8862e" stroke-width="2.5"/>
    <rect x="66" y="66" width="948" height="948" fill="none" stroke="#b8862e" stroke-width="1" stroke-dasharray="2 8"/>
    ${corner(56, 56, 0)}${corner(1024, 56, 90)}${corner(1024, 1024, 180)}${corner(56, 1024, 270)}
    ${logo(C - 62, 78, 124)}
    ${wreath(C, 560, 380, 200, `url(#${p}gold)`, '#6a430c', { n: 11, leaf: 60, filter: `url(#${p}shs)` })}
    ${photoStar(p, C, 395, 165, d.img, `url(#${p}gold)`)}
    ${T(C, 700, 104, '#0c3550', 'فارس الحلقة', FONT_T.ruqaa, 700)}
    ${divider(C, 742, 460, '#b8862e')}
    ${T(C, 822, 68, '#6a430c', d.name, FONT_T.cairo, 900)}
    ${T(C, 884, 38, '#0c3550', d.halaqa, FONT_T.cairo, 700)}
    ${T(C, 965, 29, '#7a5a26', DUA, FONT_T.cairo, 700)}`;
  },
};

// ====================== أوائل الحاضرين ======================
const MEDAL = ['#f2c14e', '#c9d2d8', '#d38b4f', '#a9dccf', '#a9dccf', '#a9dccf'], MEDAL_D = ['#a8741a', '#7d8a93', '#8a4f22', '#2d6b60', '#2d6b60', '#2d6b60'];
const RANKS = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'];
function badge(p, cx, cy, i) {
  return `<g filter="url(#${p}shs)"><circle cx="${cx}" cy="${cy}" r="36" fill="${MEDAL[i]}" stroke="#fff" stroke-width="5"/><circle cx="${cx}" cy="${cy}" r="27" fill="none" stroke="${MEDAL_D[i]}" stroke-width="2"/></g>${T(cx, cy + 14, 40, MEDAL_D[i], i + 1, FONT_T.cairo, 900)}`;
}
function trio(p, list, cy, r, nameC, timeC, chipBg, namePill) {
  const n = list.length;
  const person = (idx, cx, yy, rr, big) => {
    const s = list[idx], fs = big ? 44 : (rr < 100 ? 36 : 40);
    return `${photoCircle(p, cx, yy, rr, s.img, idx === 0 ? `url(#${p}gold)` : MEDAL[idx], idx)}
      ${badge(p, cx, yy + rr + 10, idx)}
      ${namePill ? `<rect x="${cx - 140}" y="${yy + rr + 50}" width="280" height="${fs * 1.45}" rx="${fs * .72}" fill="${namePill}"/>` : ''}
      ${T(cx, yy + rr + 54 + fs * 1.05, fs, nameC, s.name, FONT_T.cairo, 900, '', 268)}
      ${s.time ? `<rect x="${cx - 66}" y="${yy + rr + 62 + fs * 1.5}" width="132" height="42" rx="21" fill="${chipBg}"/>
      ${T(cx, yy + rr + 93 + fs * 1.5, 28, timeC, s.time, FONT_T.cairo, 800)}` : ''}`;
  };
  if (n <= 3) {
    const order = n === 3 ? [1, 0, 2] : list.map((_, i) => i), gap = n === 1 ? 0 : 318;
    return order.map((idx, pos) => { const big = idx === 0 && n > 1, rr = big ? r * 1.14 : r;
      return person(idx, C - (pos - (n - 1) / 2) * gap, big ? cy - 34 : cy, rr, big); }).join('');
  }
  // صفين: 4 = 2+2، 5 = 3+2، 6 = 3+3 (الترتيب من اليمين للشمال)
  const split = n === 4 ? [2, 2] : [3, n - 3], rr = 84, rowH = 2 * rr + 178;
  let out = '', idx = 0;
  split.forEach((cnt, row) => { const gap = cnt === 3 ? 320 : 360, yy = cy - 40 + row * rowH;
    for (let j = 0; j < cnt; j++, idx++) out += person(idx, C + ((cnt - 1) / 2 - j) * gap, yy, rr, false); });
  return out;
}
const first = {
  // 1) شروق — سما الفجر ومسجد
  dawn(p, d) {
    return `
    <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14365a"/><stop offset=".38" stop-color="#5a5f8a"/><stop offset=".62" stop-color="#f09a6b"/><stop offset=".8" stop-color="#ffd59a"/><stop offset="1" stop-color="#fff2d6"/></linearGradient>
    <rect width="1080" height="1080" fill="url(#${p}sky)"/>
    <circle cx="${C}" cy="905" r="230" fill="#ffe2a3" opacity=".75" filter="url(#${p}glow)"/>
    ${[[120, 90, 7], [260, 150, 5], [880, 100, 7], [980, 210, 5], [60, 260, 4], [720, 60, 4]].map(([x, y, r]) => sparkle(x, y, r * 2.2, '#fff4cf', .9)).join('')}
    ${crescent(930, 130, 44, '#fff1c4')}
    ${logo(58, 52, 104, true)}
    ${T(C, 150, 100, '#fff', 'أوائل الحاضرين', FONT_T.messiri, 700, `filter="url(#${p}shs)"`)}
    ${T(C, 212, 36, '#ffd88a', 'السابقون إلى حلقة القرآن', FONT_T.cairo, 700)}
    <g opacity=".96">${mosque(960, '#0f2c47')}</g>
    ${trio(p, d.list, d.list.length > 3 ? 380 : 420, 112, '#0f2c47', '#0f2c47', 'rgba(255,255,255,.85)', 'rgba(255,255,255,.88)')}
    ${T(C, 1035, 32, '#ffd88a', `${d.halaqa}  •  ${d.date}`, FONT_T.cairo, 700)}`;
  },
  // 2) منصة تتويج
  podium(p, d) {
    const all = d.list, n = Math.min(all.length, 3), extra = all.slice(3), many = extra.length > 0;
    const H = many ? [180, 135, 100] : [270, 210, 170], base = many ? 770 : 1000, gap = n === 1 ? 0 : (many ? 290 : 300), bw = many ? 125 : 140;
    const order = n === 3 ? [1, 0, 2] : all.slice(0, n).map((_, i) => i);
    const blocks = order.map((idx, pos) => { const cx = C - (pos - (n - 1) / 2) * gap, h = H[idx];
      return `<g filter="url(#${p}sh)"><path d="M${cx - bw} ${base - h}H${cx + bw}V${base}H${cx - bw}Z" fill="url(#${p}pod)"/><path d="M${cx - bw} ${base - h}H${cx + bw}L${cx + bw - 20} ${base - h - 20}H${cx - bw + 20}Z" fill="#2a6d93"/></g>
        ${T(cx, base - h + (many ? 62 : 80), many ? 50 : 64, idx === 0 ? `url(#${p}goldT)` : MEDAL[idx], RANKS[idx], FONT_T.ruqaa, 700)}
        ${all[idx].time ? `<rect x="${cx - 62}" y="${base - h + (many ? 78 : 104)}" width="124" height="42" rx="21" fill="rgba(255,255,255,.12)"/>${T(cx, base - h + (many ? 109 : 135), 27, '#fff', all[idx].time, FONT_T.cairo, 800)}` : ''}`; }).join('');
    const people = order.map((idx, pos) => { const cx = C - (pos - (n - 1) / 2) * gap, h = H[idx], r = many ? (idx === 0 ? 86 : 74) : (idx === 0 ? 108 : 94), cy = base - h - 20 - r - (many ? 62 : 70);
      return `${photoCircle(p, cx, cy, r, all[idx].img, idx === 0 ? `url(#${p}gold)` : MEDAL[idx], 'p' + idx)}${T(cx, cy + r + (many ? 54 : 62), idx === 0 ? (many ? 38 : 42) : (many ? 34 : 38), '#fff', all[idx].name, FONT_T.cairo, 900)}${idx === 0 ? `<g transform="translate(${cx - (many ? 42 : 52)} ${cy - r - (many ? 74 : 92)})">${crown(p, many ? 84 : 104)}</g>` : ''}`; }).join('');
    // الرابع والخامس والسادس
    const cw = 300, cg = 22, x0 = C - (extra.length * cw + (extra.length - 1) * cg) / 2;
    const extras = extra.map((s, k) => { const i = k + 3, x = x0 + (extra.length - 1 - k) * (cw + cg), y = 805;
      return `<rect x="${x}" y="${y}" width="${cw}" height="160" rx="26" fill="rgba(255,255,255,.07)" stroke="rgba(245,200,103,.35)" stroke-width="2"/>
        ${photoCircle(p, x + cw - 64, y + 80, 42, s.img, MEDAL[i], 'x' + i)}
        <circle cx="${x + cw - 28}" cy="${y + 124}" r="19" fill="${MEDAL[i]}" stroke="#fff" stroke-width="3"/>${T(x + cw - 28, y + 133, 23, MEDAL_D[i], i + 1, FONT_T.cairo, 900)}
        ${T(x + 97, y + (s.time ? 70 : 92), 30, '#fff', s.name, FONT_T.cairo, 900, '', 168)}
        ${s.time ? `<rect x="${x + 37}" y="${y + 94}" width="120" height="40" rx="20" fill="rgba(255,255,255,.12)"/>${T(x + 97, y + 123, 26, '#f5c867', s.time, FONT_T.cairo, 800)}` : ''}`; }).join('');
    return `
    <radialGradient id="${p}bg" cx=".5" cy=".55" r=".75"><stop offset="0" stop-color="#17507a"/><stop offset="1" stop-color="#071d31"/></radialGradient>
    <linearGradient id="${p}pod" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d5d86"/><stop offset="1" stop-color="#0b3352"/></linearGradient>
    <rect width="1080" height="1080" fill="url(#${p}bg)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#d9a441" opacity=".06"/>
    ${Array.from({ length: 14 }, (_, i) => { const a = -Math.PI / 2 + (i - 6.5) * 0.2; return `<path d="M${C} 560L${C + Math.cos(a - .045) * 1000} ${560 + Math.sin(a - .045) * 1000}L${C + Math.cos(a + .045) * 1000} ${560 + Math.sin(a + .045) * 1000}Z" fill="#f5c867" opacity=".05"/>`; }).join('')}
    ${logo(920, 44, 104, true)}
    ${T(C, 128, 96, `url(#${p}goldT)`, 'أوائل الحاضرين', FONT_T.messiri, 700, `filter="url(#${p}shs)"`)}
    ${T(C, 190, 34, '#cfe3ea', `${d.halaqa}  •  ${d.date}`, FONT_T.cairo, 700)}
    ${blocks}${people}${extras}
    <rect x="0" y="1000" width="1080" height="80" fill="#05182a"/>
    ${T(C, 1050, 30, '#f3d48a', 'بارك الله فيكم وجعلكم من السابقين إلى الخيرات', FONT_T.cairo, 700)}`;
  },
};

// ====================== فارس الشهر ======================
function crown(p, w) {
  return `<svg width="${w}" height="${w * .7}" viewBox="0 0 200 140" overflow="visible"><g filter="url(#${p}shs)">
    <path d="M14 118L2 34L58 76L100 4L142 76L198 34L186 118Z" fill="url(#${p}goldV)" stroke="#8a5a14" stroke-width="3"/>
    <rect x="12" y="112" width="176" height="24" rx="8" fill="url(#${p}gold)"/>
    <circle cx="100" cy="4" r="9" fill="url(#${p}goldV)"/><circle cx="2" cy="34" r="8" fill="url(#${p}goldV)"/><circle cx="198" cy="34" r="8" fill="url(#${p}goldV)"/>
    <path d="M100 52l13 20-13 20-13-20z" fill="#d9434f"/><circle cx="52" cy="96" r="9" fill="#2fb5a3"/><circle cx="148" cy="96" r="9" fill="#2fb5a3"/></g></svg>`;
}
function stats(p, list, y, card, val, lab, line) {
  if (!list || !list.length) return T(C, y + 70, 32, lab, 'بارك الله في الجهود ونفع بها', FONT_T.cairo, 700);
  const w = 250, g = 26, x0 = C - (list.length * w + (list.length - 1) * g) / 2;
  return list.map(([k, v], i) => { const x = x0 + i * (w + g);
    return `<rect x="${x}" y="${y}" width="${w}" height="118" rx="24" fill="${card}" stroke="${line}" stroke-width="2"/>${T(x + w / 2, y + 42, 28, lab, k, FONT_T.cairo, 700)}${T(x + w / 2, y + 96, 46, val, v, FONT_T.cairo, 900)}`; }).join('');
}
function trophy(p, x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})" filter="url(#${p}sh)">
    <path d="M40 20Q-6 18 4 70Q14 110 62 112" stroke="url(#${p}gold)" stroke-width="13" fill="none"/><path d="M200 20Q246 18 236 70Q226 110 178 112" stroke="url(#${p}gold)" stroke-width="13" fill="none"/>
    <path d="M36 0H204V70Q204 160 120 172Q36 160 36 70Z" fill="url(#${p}goldV)"/>
    <path d="M70 18V80Q72 130 110 150" stroke="#fff" stroke-opacity=".45" stroke-width="10" fill="none" stroke-linecap="round"/>
    ${star5(120, 78, 28, '#b67f22')}
    <rect x="104" y="170" width="32" height="44" fill="url(#${p}gold)"/><path d="M70 214H170L184 250H56Z" fill="url(#${p}gold)"/><rect x="44" y="250" width="152" height="30" rx="6" fill="#5a3a12"/></g>`;
}
const month = {
  royal(p, d) {
    return `
    <radialGradient id="${p}bg" cx=".5" cy=".33" r=".8"><stop offset="0" stop-color="#1b5a85"/><stop offset=".5" stop-color="#0b2d4a"/><stop offset="1" stop-color="#051526"/></radialGradient>
    <rect width="1080" height="1080" fill="url(#${p}bg)"/>
    ${Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return `<path d="M${C} 380L${C + Math.cos(a - .05) * 1100} ${380 + Math.sin(a - .05) * 1100}L${C + Math.cos(a + .05) * 1100} ${380 + Math.sin(a + .05) * 1100}Z" fill="#f5c867" opacity=".05"/>`; }).join('')}
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#d9a441" opacity=".05"/>
    <circle cx="${C}" cy="380" r="260" fill="#f5c867" opacity=".14" filter="url(#${p}glow)"/>
    ${[[110, 170, 22], [980, 200, 26], [80, 560, 16], [1000, 600, 18], [230, 90, 12], [860, 90, 12]].map(([x, y, r]) => sparkle(x, y, r, '#f8dc94', .9)).join('')}
    ${logo(58, 52, 104, true)}
    <g transform="translate(${C - 85} 58)">${crown(p, 170)}</g>
    ${wreath(C, 580, 400, 222, `url(#${p}gold)`, '#5d3c0b', { n: 12, leaf: 66 })}
    ${photoCircle(p, C, 385, 168, d.img, `url(#${p}gold)`)}
    <g filter="url(#${p}sh)">${ribbon(C, 640, 600, 112, `url(#${p}goldV)`, '#b67f22', '#6a430c')}</g>
    ${T(C, 672, 82, '#3a2304', 'فارس الشهر', FONT_T.ruqaa, 700)}
    ${T(C, 815, 64, '#fff', d.name, FONT_T.cairo, 900)}
    ${T(C, 868, 34, '#9fd3e0', `${d.halaqa}  •  ${d.month}`, FONT_T.cairo, 700)}
    ${stats(p, d.stats, 905, 'rgba(255,255,255,.06)', `url(#${p}goldT)`, '#cfe3ea', 'rgba(245,200,103,.35)')}`;
  },
  trophy(p, d) {
    return `
    <rect width="1080" height="1080" fill="#fbf8f2"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#cfe9e3" opacity=".25"/>
    <linearGradient id="${p}t1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fdccd"/><stop offset="1" stop-color="#2fa595"/></linearGradient>
    <linearGradient id="${p}t2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e6f66"/><stop offset="1" stop-color="#063f3b"/></linearGradient>
    <path d="M0 0H400C320 70 230 40 150 100S40 190 0 220Z" fill="url(#${p}t1)"/>
    <path d="M1080 0H680C760 80 850 50 930 110S1040 200 1080 230Z" fill="url(#${p}t1)" opacity=".85"/>
    <path d="M0 1080V880Q540 790 1080 880V1080Z" fill="url(#${p}t2)"/>
    <path d="M0 880Q540 790 1080 880" stroke="url(#${p}gold)" stroke-width="8" fill="none"/>
    ${sparkle(170, 300, 24, '#f2b630')}${sparkle(910, 320, 28, '#f2b630')}${sparkle(130, 700, 16, '#f2b630')}${sparkle(960, 720, 18, '#f2b630')}
    ${logo(C - 62, 22, 124)}
    <g filter="url(#${p}sh)"><rect x="310" y="168" width="460" height="92" rx="46" fill="url(#${p}t2)"/><rect x="320" y="178" width="440" height="72" rx="36" fill="none" stroke="url(#${p}gold)" stroke-width="3"/></g>
    ${T(C, 233, 60, '#fff', 'فارس الشهر', FONT_T.cairo, 900)}
    ${trophy(p, 52, 360, .78)}${trophy(p, 840, 360, .78)}
    ${photoCircle(p, C, 455, 160, d.img, `url(#${p}gold)`)}
    <g filter="url(#${p}shs)">${ribbon(C, 690, 600, 100, `url(#${p}goldV)`, '#c48a22', '#8a5a14')}</g>
    ${T(C, 712, 60, '#3f2a05', d.name, FONT_T.cairo, 900)}
    ${T(C, 800, 36, '#0b4a45', `${d.halaqa}  •  ${d.month}`, FONT_T.cairo, 800)}
    ${stats(p, d.stats, 912, 'rgba(255,255,255,.1)', '#fff', '#bfe9e2', 'rgba(242,182,48,.45)')}`;
  },
};

// ====================== كروت البنات (من غير صور) ======================
// محراب مدبب
function mihrab(x, y, w, h, ah) {
  const cx = x + w / 2, S = y + ah, B = y + h;
  return `M${x} ${B}V${S}C${x} ${S - ah * .55} ${cx - w * .14} ${y + ah * .22} ${cx} ${y}C${cx + w * .14} ${y + ah * .22} ${x + w} ${S - ah * .55} ${x + w} ${S}V${B}Z`;
}
// وردة بخمس بتلات
function blossom(p, x, y, r, rot = 0, c2 = '#e98ea3') {
  let s = `<g transform="translate(${x} ${y}) rotate(${rot})">`;
  for (let i = 0; i < 5; i++) s += `<ellipse cx="0" cy="${-r * .55}" rx="${r * .42}" ry="${r * .6}" transform="rotate(${i * 72})" fill="url(#${p}pet)" stroke="${c2}" stroke-width="1.2" stroke-opacity=".5"/>`;
  return s + `<circle r="${r * .22}" fill="#f2c14e"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="${Math.cos(a * Math.PI / 180) * r * .3}" cy="${Math.sin(a * Math.PI / 180) * r * .3}" r="${r * .05}" fill="#b8862e"/>`).join('')}</g>`;
}
const leafG = (x, y, L, rot, fill) => `<path transform="translate(${x} ${y}) rotate(${rot})" d="M0 0C${L * .3} ${-L * .28} ${L * .7} ${-L * .24} ${L} 0C${L * .7} ${L * .24} ${L * .3} ${L * .28} 0 0Z" fill="${fill}"/>`;
// باقة ورد في الركن
function bouquet(p, x, y, s, flip = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
    ${leafG(0, 0, 120, -150, '#6fa890')}${leafG(0, 0, 100, -110, '#4f8f78')}${leafG(0, 0, 110, -60, '#83bba3')}${leafG(0, 0, 90, -20, '#5c9a82')}
    <path d="M0 0Q-60 -60 -120 -150M0 0Q-20 -90 -40 -170" stroke="#5c8f74" stroke-width="3" fill="none"/>
    ${blossom(p, -70, -85, 44, 10)}${blossom(p, -5, -55, 34, 40)}${blossom(p, -125, -30, 30, 70)}
    <circle cx="-40" cy="-170" r="9" fill="#f7c6d0"/><circle cx="-120" cy="-150" r="8" fill="#f7c6d0"/><circle cx="-150" cy="-95" r="6" fill="#e98ea3"/></g>`;
}
// مصحف على رحل
function mushaf(p, cx, y, s) {
  return `<g transform="translate(${cx} ${y}) scale(${s})" filter="url(#${p}shs)">
    <path d="M-120 120L60 -10L80 8L-100 138Z" fill="url(#${p}wood)"/><path d="M120 120L-60 -10L-80 8L100 138Z" fill="url(#${p}wood)"/>
    <path d="M-150 22L0 70L0 -60L-150 -100Z" fill="#0f5b52"/><path d="M150 22L0 70L0 -60L150 -100Z" fill="#0d4f47"/>
    <path d="M-136 12L-12 52L-12 -48L-136 -84Z M136 12L12 52L12 -48L136 -84Z" fill="none" stroke="url(#${p}gold)" stroke-width="4"/>
    <ellipse cx="-74" cy="-17" rx="28" ry="34" transform="skewY(18) translate(0 24)" fill="none" stroke="url(#${p}gold)" stroke-width="4"/>
    <ellipse cx="74" cy="-17" rx="28" ry="34" transform="skewY(-18) translate(0 24)" fill="none" stroke="url(#${p}gold)" stroke-width="4"/>
    <path d="M0 -60V70" stroke="#e9c06a" stroke-width="5"/></g>`;
}
// نجمة دهبي كبيرة لامعة
function bigStar(p, x, y, r) {
  return `<circle cx="${x}" cy="${y}" r="${r * 1.5}" fill="#f5c867" opacity=".35" filter="url(#${p}glow)"/>
    <g filter="url(#${p}shs)">${star5(x, y, r, `url(#${p}goldV)`)}</g>
    <path d="M${x} ${y - r}L${x} ${y}L${x + r * .95} ${y - r * .31}Z" fill="#fff" opacity=".22"/>
    ${sparkle(x - r * 1.5, y - r * .5, r * .28, '#f2c14e')}${sparkle(x + r * 1.55, y - r * .2, r * .22, '#f2c14e')}${sparkle(x + r * 1.1, y - r * 1.2, r * .16, '#f2c14e')}`;
}
// الأسماء (1 لـ 3)
function names(list, y, color, opt = {}) {
  const n = list.length, size = opt.size || [96, 74, 62][n - 1], gap = [0, 108, 92][n - 1], start = y - (gap * (n - 1)) / 2;
  return list.map((nm, i) => (opt.pill ? `<rect x="${C - opt.pill / 2}" y="${start + i * gap - size * .95}" width="${opt.pill}" height="${size * 1.32}" rx="${size * .66}" fill="${opt.pillFill}" stroke="${opt.pillStroke || 'none'}" stroke-width="2.5"/>` : '') +
    T(C, start + i * gap, size, color, nm, FONT_T.cairo, 900)).join('');
}
const pickTitle = (n, one, many) => n > 1 ? many : one;
const gdefs = (p) => `
  <linearGradient id="${p}pet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde3e8"/><stop offset="1" stop-color="#ef9fb2"/></linearGradient>
  <linearGradient id="${p}wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c98a4b"/><stop offset="1" stop-color="#7a4a22"/></linearGradient>
  <linearGradient id="${p}tl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b8a7d"/><stop offset="1" stop-color="#0b5049"/></linearGradient>`;


const gStar = {
  // 1) محراب تركواز (زي الجروب، أفخم)
  mihrab(p, d) {
    const n = d.names.length;
    return `${gdefs(p)}
    <rect width="1080" height="1080" fill="url(#${p}tl)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#7fd1c4" opacity=".18"/>
    <radialGradient id="${p}cr" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#f3ead6"/></radialGradient>
    <path d="${mihrab(110, 60, 860, 1100, 300)}" fill="url(#${p}cr)" filter="url(#${p}sh)"/>
    <path d="${mihrab(130, 82, 820, 1100, 286)}" fill="none" stroke="url(#${p}gold)" stroke-width="5"/>
    <path d="${mihrab(146, 100, 788, 1100, 274)}" fill="none" stroke="#d9a441" stroke-width="1.5" stroke-dasharray="2 8"/>
    ${[[70, 0, 230], [1010, 0, 230]].map(([x, y, h]) => `<path d="M${x} ${y}V${h}" stroke="url(#${p}gold)" stroke-width="2.5"/>${star5(x, h + 22, 22, `url(#${p}goldV)`)}`).join('')}
    ${logo(C - 55, 120, 110)}
    ${bigStar(p, C, 330, 62)}
    ${T(C, 490, 110, '#0b5049', pickTitle(n, 'نجمة الحلقة', 'نجمات الحلقة'), FONT_T.ruqaa, 700)}
    ${names(d.names, n === 1 ? 640 : 655, '#123b36')}
    <g filter="url(#${p}shs)">${ribbon(C, 800, 560, 84, `url(#${p}tl)`, '#0a3f3a', '#062a26')}</g>
    ${T(C, 814, 40, '#fff', d.halaqa, FONT_T.cairo, 800)}
    ${mushaf(p, C, 950, .78)}
    ${bouquet(p, 250, 1050, 1.05, 1)}${bouquet(p, 830, 1050, 1.05, -1)}`;
  },
  // 2) وردي ناعم ودهبي
  blush(p, d) {
    const n = d.names.length;
    return `${gdefs(p)}
    <radialGradient id="${p}bg" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#fffafa"/><stop offset="1" stop-color="#f9e1e6"/></radialGradient>
    <rect width="1080" height="1080" fill="url(#${p}bg)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#efc3cd" opacity=".22"/>
    <path d="${mihrab(150, 70, 780, 940, 260)}" fill="#fff" fill-opacity=".55" stroke="url(#${p}gold)" stroke-width="4"/>
    <path d="${mihrab(170, 92, 740, 900, 246)}" fill="none" stroke="#d9a441" stroke-width="1.4" opacity=".7"/>
    ${bouquet(p, 140, 230, .9, -1).replace('scale(', 'rotate(180) scale(')}${bouquet(p, 940, 230, .9, 1).replace('scale(', 'rotate(180) scale(')}
    ${bouquet(p, 170, 1060, 1.05, 1)}${bouquet(p, 910, 1060, 1.05, -1)}
    ${logo(C - 52, 112, 104)}
    ${bigStar(p, C, 315, 56)}
    ${T(C, 470, 104, '#a24a63', pickTitle(n, 'نجمة الحلقة', 'نجمات الحلقة'), FONT_T.ruqaa, 700)}
    ${divider(C, 512, 380, '#d9a441')}
    ${names(d.names, n === 1 ? 650 : 665, '#5b2335', { pill: 620, pillFill: 'rgba(255,255,255,.85)', pillStroke: '#efc3cd', size: [88, 66, 56][n - 1] })}
    <rect x="300" y="808" width="480" height="76" rx="38" fill="#a24a63"/>
    ${T(C, 858, 38, '#fff', d.halaqa, FONT_T.cairo, 800)}
    ${T(C, 935, 30, '#a24a63', 'بارك الله فيها ونفع بها، وجعلها من أهل القرآن', FONT_T.cairo, 700)}`;
  },
  // 3) بنفسجي ليلي بالنجوم (روح بوستر نجمات الشهر)
  lilac(p, d) {
    const n = d.names.length;
    return `${gdefs(p)}
    <radialGradient id="${p}bg" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#7c5fb3"/><stop offset=".55" stop-color="#4b3482"/><stop offset="1" stop-color="#2a1c52"/></radialGradient>
    <rect width="1080" height="1080" fill="url(#${p}bg)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#d9a441" opacity=".08"/>
    ${[[110, 140, 9], [220, 70, 6], [330, 170, 5], [770, 80, 6], [960, 160, 8], [80, 480, 6], [1000, 470, 6], [140, 760, 7], [950, 760, 6]].map(([x, y, r]) => sparkle(x, y, r * 2.3, '#f8dc94', .9)).join('')}
    ${crescent(910, 160, 60, `url(#${p}gold)`)}
    <rect x="34" y="34" width="1012" height="1012" rx="40" fill="none" stroke="url(#${p}gold)" stroke-width="5"/>
    ${logo(84, 80, 104, true)}
    ${bigStar(p, C, 250, 72)}
    ${T(C, 440, 116, `url(#${p}goldT)`, pickTitle(n, 'نجمة الحلقة', 'نجمات الحلقة'), FONT_T.ruqaa, 700, `filter="url(#${p}shs)"`)}
    ${divider(C, 485, 420, '#e9c06a')}
    ${names(d.names, n === 1 ? 630 : 650, '#fff', { size: [100, 76, 64][n - 1] })}
    <g filter="url(#${p}shs)">${ribbon(C, 820, 580, 90, `url(#${p}goldV)`, '#b67f22', '#6a430c')}</g>
    ${T(C, 835, 42, '#3a2304', d.halaqa, FONT_T.cairo, 900)}
    ${T(C, 990, 30, '#e8d9ff', 'بارك الله فيها ونفع بها، وجعلها من أهل القرآن', FONT_T.cairo, 700)}`;
  },
};

// أوائل الحاضرات — صفوف بترتيب وميعاد
function rows(p, list, y0, o) {
  const n = list.length, k = Math.max(0, n - 3);
  const h = [128, 106, 90, 80][k], gap = [26, 18, 15, 13][k], fs = [60, 52, 46, 42][k], x0 = o.x0 || 140, w = o.w || 800;
  return list.map(([nm, t], i) => { const y = y0 + i * (h + gap), mr = h / 2 - 12, ch = Math.max(40, h - 56);
    return `<g filter="url(#${p}shs)"><rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${o.card}" stroke="${i === 0 ? `url(#${p}gold)` : o.line}" stroke-width="${i === 0 ? 5 : 2.5}"/></g>
      <circle cx="${x0 + w - h / 2}" cy="${y + h / 2}" r="${mr}" fill="${MEDAL[i]}" stroke="#fff" stroke-width="4"/>${T(x0 + w - h / 2, y + h / 2 + mr * .38, mr * 1.05, MEDAL_D[i], i + 1, FONT_T.cairo, 900)}
      ${T(t ? C + 30 : C - 20, y + h / 2 + fs * .36, fs, o.name, nm, FONT_T.cairo, 900, '', w - (t ? 330 : 200))}
      ${t ? `<rect x="${x0 + 28}" y="${y + (h - ch) / 2}" width="150" height="${ch}" rx="${ch / 2}" fill="${o.chip}"/>${T(x0 + 103, y + h / 2 + 11, 30, o.time, t, FONT_T.cairo, 800)}` : ''}`; }).join('');
}
const gFirst = {
  dawn(p, d) {
    return `${gdefs(p)}
    <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d3a78"/><stop offset=".35" stop-color="#9b78b8"/><stop offset=".6" stop-color="#f2a7a0"/><stop offset=".82" stop-color="#ffd9b0"/><stop offset="1" stop-color="#fff3e3"/></linearGradient>
    <rect width="1080" height="1080" fill="url(#${p}sky)"/>
    <circle cx="${C}" cy="960" r="240" fill="#ffe7c2" opacity=".8" filter="url(#${p}glow)"/>
    ${[[120, 90, 7], [260, 150, 5], [880, 100, 7], [980, 220, 5], [60, 260, 4]].map(([x, y, r]) => sparkle(x, y, r * 2.2, '#fff4cf', .9)).join('')}
    ${crescent(930, 120, 42, '#fff1c4')}
    ${logo(58, 52, 104, true)}
    ${T(C, 160, 104, '#fff', pickTitle(d.list.length, 'أولى الحاضرات', 'أوائل الحاضرات'), FONT_T.ruqaa, 700, `filter="url(#${p}shs)"`)}
    ${T(C, 222, 36, '#ffe3b5', 'السابقات إلى حلقة القرآن 🌸'.replace(' 🌸', ''), FONT_T.cairo, 700)}
    <g opacity=".95">${mosque(1010, '#3a2c5e')}</g>
    ${rows(p, d.list, 290, { card: 'rgba(255,255,255,.94)', line: 'rgba(255,255,255,.9)', name: '#3d2a5c', chip: '#f6e3ef', time: '#8a3f62' })}
    ${bouquet(p, 120, 1080, .9, 1)}${bouquet(p, 960, 1080, .9, -1)}
    ${T(C, 1050, 30, '#ffe3b5', `${d.halaqa}  •  ${d.date}`, FONT_T.cairo, 700)}`;
  },
  mihrab(p, d) {
    return `${gdefs(p)}
    <rect width="1080" height="1080" fill="url(#${p}tl)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#7fd1c4" opacity=".18"/>
    <radialGradient id="${p}cr" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#f3ead6"/></radialGradient>
    <path d="${mihrab(80, 50, 920, 1100, 260)}" fill="url(#${p}cr)" filter="url(#${p}sh)"/>
    <path d="${mihrab(100, 72, 880, 1100, 248)}" fill="none" stroke="url(#${p}gold)" stroke-width="5"/>
    ${logo(C - 50, 100, 100)}
    ${T(C, 300, 100, '#0b5049', pickTitle(d.list.length, 'أولى الحاضرات', 'أوائل الحاضرات'), FONT_T.ruqaa, 700)}
    <g filter="url(#${p}shs)">${ribbon(C, 350, d.list.length > 3 ? 720 : 500, 64, `url(#${p}goldV)`, '#b67f22', '#6a430c')}</g>
    ${T(C, 362, d.list.length > 3 ? 30 : 34, '#3a2304', d.list.length > 3 ? `${d.halaqa}  •  ${d.date}` : d.halaqa, FONT_T.cairo, 900)}
    ${rows(p, d.list, d.list.length > 3 ? 425 : 460, { card: '#fff', line: '#cfe3dd', name: '#123b36', chip: '#e3f3ef', time: '#0b5049', x0: d.list.length > 3 ? 170 : 140, w: d.list.length > 3 ? 740 : 800 })}
    ${d.list.length > 3 ? '' : T(C, 965, 30, '#5b6b65', d.date, FONT_T.cairo, 700)}
    ${d.list.length > 3 ? `${bouquet(p, 150, 1080, .6, 1)}${bouquet(p, 930, 1080, .6, -1)}` : `${bouquet(p, 210, 1070, .95, 1)}${bouquet(p, 870, 1070, .95, -1)}`}`;
  },
};

// نجمة الشهر
const gMonth = {
  lilac(p, d) {
    return `${gdefs(p)}
    <radialGradient id="${p}bg" cx=".5" cy=".3" r=".85"><stop offset="0" stop-color="#8366bd"/><stop offset=".5" stop-color="#4d3587"/><stop offset="1" stop-color="#25184b"/></radialGradient>
    <rect width="1080" height="1080" fill="url(#${p}bg)"/>
    ${Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return `<path d="M${C} 300L${C + Math.cos(a - .05) * 1100} ${300 + Math.sin(a - .05) * 1100}L${C + Math.cos(a + .05) * 1100} ${300 + Math.sin(a + .05) * 1100}Z" fill="#f5c867" opacity=".05"/>`; }).join('')}
    ${[[110, 170, 22], [980, 200, 26], [80, 560, 16], [1000, 600, 18], [230, 90, 12], [860, 90, 12]].map(([x, y, r]) => sparkle(x, y, r, '#f8dc94', .9)).join('')}
    ${logo(58, 52, 104, true)}
    <g transform="translate(${C - 70} 70)">${crown(p, 140)}</g>
    ${wreath(C, 420, 260, 150, `url(#${p}gold)`, '#5d3c0b', { n: 10, leaf: 52 })}
    ${bigStar(p, C, 300, 92)}
    <g filter="url(#${p}sh)">${ribbon(C, 500, 620, 112, `url(#${p}goldV)`, '#b67f22', '#6a430c')}</g>
    ${T(C, 531, 90, '#3a2304', 'نجمة الشهر', FONT_T.ruqaa, 700)}
    ${names(d.names, 700, '#fff', { size: 92 })}
    ${T(C, 775, 36, '#e3d6ff', `${d.halaqa}  •  ${d.month}`, FONT_T.cairo, 700)}
    ${stats(p, d.stats, 830, 'rgba(255,255,255,.07)', `url(#${p}goldT)`, '#e3d6ff', 'rgba(245,200,103,.4)')}
    ${T(C, 1030, 30, '#f3d48a', 'بارك الله فيها ونفع بها، وجعلها من أهل القرآن', FONT_T.cairo, 700)}`;
  },
  mihrab(p, d) {
    return `${gdefs(p)}
    <rect width="1080" height="1080" fill="url(#${p}tl)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#7fd1c4" opacity=".18"/>
    <radialGradient id="${p}cr" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#f3ead6"/></radialGradient>
    <path d="${mihrab(90, 50, 900, 1100, 280)}" fill="url(#${p}cr)" filter="url(#${p}sh)"/>
    <path d="${mihrab(110, 72, 860, 1100, 268)}" fill="none" stroke="url(#${p}gold)" stroke-width="5"/>
    ${logo(C - 50, 105, 100)}
    ${wreath(C, 420, 220, 120, `url(#${p}gold)`, '#6a430c', { n: 9, leaf: 46 })}
    ${bigStar(p, C, 300, 70)}
    ${T(C, 500, 104, '#0b5049', 'نجمة الشهر', FONT_T.ruqaa, 700)}
    ${divider(C, 540, 400, '#c4923a')}
    ${names(d.names, 645, '#123b36', { size: 88 })}
    <g filter="url(#${p}shs)">${ribbon(C, 720, 600, 78, `url(#${p}tl)`, '#0a3f3a', '#062a26')}</g>
    ${T(C, 733, 36, '#fff', `${d.halaqa}  •  ${d.month}`, FONT_T.cairo, 800)}
    ${stats(p, d.stats, 820, '#fff', '#0b5049', '#5b7d75', '#cfe3dd')}
    ${bouquet(p, 170, 1075, .85, 1)}${bouquet(p, 910, 1075, .85, -1)}`;
  },
};


// ====================== أبطال الفجر ======================
// شبكة أسماء (لحد 24): العمدة والحجم بيتظبطوا على العدد
function nameGrid(p, list, x0, y0, w, h, o) {
  const n = Math.max(1, list.length), cols = n <= 5 ? 1 : n <= 14 ? 2 : 3, rowsN = Math.ceil(n / cols);
  const gap = cols === 1 ? 22 : 16, ch = Math.min(cols === 1 ? 104 : 92, (h - gap * (rowsN - 1)) / rowsN), cw = (w - gap * (cols - 1)) / cols;
  const fs = Math.min(cols === 1 ? 54 : cols === 2 ? 44 : 34, ch * .5);
  return list.map((nm, i) => {
    const c = i % cols, r = Math.floor(i / cols), x = x0 + w - (c + 1) * cw - c * gap, y = y0 + r * (ch + gap), cy = y + ch / 2;
    const ic = cy, ix = x + cw - ch * .5;
    return `<g filter="url(#${p}shs)"><rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="${ch / 2}" fill="${o.card}" stroke="${o.line}" stroke-width="2.5"/></g>
      <circle cx="${ix}" cy="${ic}" r="${ch * .32}" fill="${o.dot}"/>${o.icon(ix, ic, ch * .2)}
      ${T(x + (cw - ch) / 2 + 8, cy + fs * .36, fs, o.name, nm, FONT_T.cairo, 900, '', cw - ch * 1.35)}`;
  }).join('');
}
const sunIcon = (x, y, r, c = '#fff') => `<circle cx="${x}" cy="${y + r * .25}" r="${r * .55}" fill="${c}"/>${[-60, -30, 0, 30, 60].map((a) => { const t = (a - 90) * Math.PI / 180; return `<path d="M${x + Math.cos(t) * r * .85} ${y + r * .25 + Math.sin(t) * r * .85}L${x + Math.cos(t) * r * 1.2} ${y + r * .25 + Math.sin(t) * r * 1.2}" stroke="${c}" stroke-width="${r * .18}" stroke-linecap="round"/>`; }).join('')}<path d="M${x - r * 1.2} ${y + r * .55}H${x + r * 1.2}" stroke="${c}" stroke-width="${r * .16}" stroke-linecap="round"/>`;
const starIcon = (x, y, r, c = '#fff') => star5(x, y, r * 1.05, c);
// خط فرشاة أصفر (روح قالب الجروب)
const brush = (cx, cy, w, h, fill) => `<path d="M${cx - w / 2} ${cy - h * .32}C${cx - w * .2} ${cy - h * .62} ${cx + w * .25} ${cy - h * .5} ${cx + w / 2} ${cy - h * .42}L${cx + w / 2 - 14} ${cy + h * .38}C${cx + w * .2} ${cy + h * .55} ${cx - w * .25} ${cy + h * .5} ${cx - w / 2 + 10} ${cy + h * .42}Z" fill="${fill}"/>`;
function skyline(y, fill, op = 1) {
  const b = (x, w, h) => `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${fill}"/>`;
  const dome = (cx, r) => `<path d="M${cx - r} ${y}C${cx - r} ${y - r * 1.3} ${cx - r * .2} ${y - r * 1.4} ${cx} ${y - r * 1.8}C${cx + r * .2} ${y - r * 1.4} ${cx + r} ${y - r * 1.3} ${cx + r} ${y}Z" fill="${fill}"/>`;
  const minaret = (cx, h) => `<rect x="${cx - 9}" y="${y - h}" width="18" height="${h}" fill="${fill}"/><rect x="${cx - 15}" y="${y - h * .65}" width="30" height="7" fill="${fill}"/><path d="M${cx - 9} ${y - h}L${cx} ${y - h - 34}L${cx + 9} ${y - h}Z" fill="${fill}"/>`;
  return `<g opacity="${op}">${b(0, 80, 60)}${b(70, 60, 95)}${b(140, 90, 70)}${b(240, 50, 120)}${dome(370, 70)}${minaret(470, 230)}${b(500, 80, 80)}${dome(640, 90)}${b(740, 60, 110)}${b(800, 90, 75)}${minaret(910, 190)}${b(930, 70, 100)}${b(1000, 80, 65)}<rect x="0" y="${y}" width="1080" height="${1080 - y}" fill="${fill}"/></g>`;
}
const fajrTitle = (n, girls) => (girls ? (n > 1 ? 'نجمات الفجر' : 'نجمة الفجر') : (n > 1 ? 'أبطال الفجر' : 'بطل الفجر'));
const fajr = {
  // 1) شروق كريمي زي قالب الجروب
  sunrise(p, d) {
    const n = d.list.length;
    return `
    <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf8ec"/><stop offset=".55" stop-color="#fbeccb"/><stop offset=".85" stop-color="#f7cf86"/><stop offset="1" stop-color="#f3b860"/></linearGradient>
    <rect width="1080" height="1080" fill="url(#${p}sky)"/>
    <circle cx="${C}" cy="1000" r="210" fill="#ffd36b" opacity=".6" filter="url(#${p}glow)"/>
    <circle cx="${C}" cy="1010" r="120" fill="#ffe7a6"/>
    <path d="M980 0A200 200 0 0 0 1080 170V0Z" fill="#2f8a8f" opacity=".85"/><path d="M1080 0H860A230 230 0 0 0 1080 120Z" fill="#f3c13a"/>
    ${skyline(1000, '#9db7b5', .55)}
    ${logo(C - 55, 40, 110)}
    <g transform="rotate(-2 ${C} 205)">${brush(C, 205, 560, 120, '#f6c945')}</g>
    ${T(C, 230, 84, '#0e4a54', fajrTitle(n, false), FONT_T.cairo, 900)}
    ${T(C, 300, 34, '#2f7d7e', `بارك الله فيكم يا ${n > 1 ? 'أبطال' : 'بطل'} • ${d.halaqa}`, FONT_T.cairo, 800)}
    ${nameGrid(p, d.list, 110, 345, 860, 560, { card: 'rgba(255,255,255,.92)', line: '#f1d48a', name: '#0e4a54', dot: '#2f8a8f', icon: (x, y, r) => sunIcon(x, y, r) })}
    ${T(C, 1050, 30, '#0e4a54', d.date, FONT_T.cairo, 800)}`;
  },
  // 2) ليل بيتحول فجر، دهبي وفانوس
  night(p, d) {
    const n = d.list.length;
    return `
    <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1d36"/><stop offset=".55" stop-color="#173a63"/><stop offset=".82" stop-color="#7a6a8e"/><stop offset="1" stop-color="#f1a56c"/></linearGradient>
    <rect width="1080" height="1080" fill="url(#${p}sky)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#d9a441" opacity=".05"/>
    ${[[120, 120, 7], [260, 70, 5], [400, 150, 4], [700, 90, 5], [830, 170, 6], [60, 330, 5], [1010, 330, 5]].map(([x, y, r]) => sparkle(x, y, r * 2.2, '#f8dc94', .9)).join('')}
    ${crescent(930, 120, 50, `url(#${p}gold)`)}
    ${lantern(p, 70, 40, .78)}
    ${logo(C - 45, 40, 92, true)}
    ${T(C, 272, 100, `url(#${p}goldT)`, fajrTitle(n, false), FONT_T.ruqaa, 700, `filter="url(#${p}shs)"`)}
    ${divider(C, 308, 420, '#e9c06a')}
    ${T(C, 355, 32, '#cfe3ea', `${d.halaqa}  •  ${d.date}`, FONT_T.cairo, 700)}
    ${skyline(1000, '#08182b')}
    ${nameGrid(p, d.list, 110, 395, 860, 560, { card: '#14365c', line: 'rgba(245,200,103,.55)', name: '#fff', dot: `url(#${p}gold)`, icon: (x, y, r) => sunIcon(x, y, r, '#3a2304') })}
    ${T(C, 1050, 30, '#f3d48a', '«ركعتا الفجر خير من الدنيا وما فيها»', FONT_T.cairo, 700)}`;
  },
};
const gFajr = {
  // 1) بنفسجي فجر بالنجوم
  lilac(p, d) {
    const n = d.list.length;
    return `${gdefs(p)}
    <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1c52"/><stop offset=".5" stop-color="#5b3f92"/><stop offset=".8" stop-color="#c48bb5"/><stop offset="1" stop-color="#ffd2b0"/></linearGradient>
    <rect width="1080" height="1080" fill="url(#${p}sky)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#d9a441" opacity=".07"/>
    ${[[110, 140, 8], [230, 70, 5], [800, 80, 6], [980, 200, 7], [70, 420, 5], [1010, 450, 5]].map(([x, y, r]) => sparkle(x, y, r * 2.3, '#f8dc94', .9)).join('')}
    ${crescent(910, 130, 52, `url(#${p}gold)`)}
    ${logo(70, 60, 100, true)}
    ${T(C, 230, 108, `url(#${p}goldT)`, fajrTitle(n, true), FONT_T.ruqaa, 700, `filter="url(#${p}shs)"`)}
    ${divider(C, 272, 420, '#e9c06a')}
    ${T(C, 322, 32, '#efe3ff', `${d.halaqa}  •  ${d.date}`, FONT_T.cairo, 700)}
    ${nameGrid(p, d.list, 110, 365, 860, 560, { card: 'rgba(255,255,255,.93)', line: '#f1d48a', name: '#3d2a5c', dot: '#8a5fb8', icon: (x, y, r) => starIcon(x, y, r) })}
    ${bouquet(p, 110, 1085, .7, 1)}${bouquet(p, 970, 1085, .7, -1)}
    ${T(C, 1035, 30, '#4b2f6b', 'بارك الله فيكنّ وثبّتكنّ على الطاعة', FONT_T.cairo, 800)}`;
  },
  // 2) محراب تركواز وكريمي
  mihrab(p, d) {
    const n = d.list.length;
    return `${gdefs(p)}
    <rect width="1080" height="1080" fill="url(#${p}tl)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#7fd1c4" opacity=".18"/>
    <radialGradient id="${p}cr" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#f3ead6"/></radialGradient>
    <path d="${mihrab(70, 40, 940, 1100, 250)}" fill="url(#${p}cr)" filter="url(#${p}sh)"/>
    <path d="${mihrab(90, 62, 900, 1100, 238)}" fill="none" stroke="url(#${p}gold)" stroke-width="5"/>
    ${logo(C - 44, 84, 88)}
    ${T(C, 300, 96, '#0b5049', fajrTitle(n, true), FONT_T.ruqaa, 700)}
    <g filter="url(#${p}shs)">${ribbon(C, 352, 640, 60, `url(#${p}goldV)`, '#b67f22', '#6a430c')}</g>
    ${T(C, 363, 30, '#3a2304', `${d.halaqa}  •  ${d.date}`, FONT_T.cairo, 900)}
    ${nameGrid(p, d.list, 150, 425, 780, 520, { card: '#fff', line: '#cfe3dd', name: '#123b36', dot: '#1b8a7d', icon: (x, y, r) => sunIcon(x, y, r) })}
    ${bouquet(p, 150, 1080, .6, 1)}${bouquet(p, 930, 1080, .6, -1)}
    ${T(C, 1010, 28, '#0b5049', 'بارك الله فيكنّ وثبّتكنّ على الطاعة', FONT_T.cairo, 800)}`;
  },
};

// ====================== ختم جزء / سورة ======================
// d: { name, halaqa, img, title (ختم جزء عمّ), date }
const khatm = {
  // 1) كريمي دهبي بالمصحف ونجمة الصورة
  gold(p, d) {
    return `${gdefs(p)}
    <radialGradient id="${p}bg" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#f1e4c6"/></radialGradient>
    <rect width="1080" height="1080" fill="url(#${p}bg)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#c9a35a" opacity=".14"/>
    <rect x="30" y="30" width="1020" height="1020" rx="34" fill="none" stroke="url(#${p}gold)" stroke-width="8"/>
    <rect x="50" y="50" width="980" height="980" rx="24" fill="none" stroke="#c9a35a" stroke-width="1.5"/>
    ${logo(C - 40, 62, 80)}
    ${T(C, 272, 86, '#0e4a54', 'مبارك الختم', FONT_T.ruqaa, 700)}
    ${wreath(C, 610, 300, 190, `url(#${p}gold)`, '#6a430c', { n: 11, leaf: 56 })}
    ${photoStar(p, C, 450, 140, d.img, `url(#${p}gold)`)}
    <g filter="url(#${p}sh)">${cartouche(C, 690, 640, 104, '#0e4a54', '#d9a441', 44)}</g>
    ${T(C, 712, 60, '#fff', d.name, FONT_T.cairo, 900, '', 600)}
    ${T(C, 805, 56, '#8a5a14', d.title, FONT_T.messiri, 700, '', 860)}
    ${divider(C, 840, 380, '#c4923a')}
    ${T(C, 895, 34, '#0e4a54', d.halaqa, FONT_T.cairo, 800)}
    ${d.date ? T(C, 960, 28, '#7b6a4c', d.date, FONT_T.cairo, 700) : ''}
    ${T(C, 1005, 28, '#8a5a14', '«خيركم من تعلّم القرآن وعلّمه»', FONT_T.cairo, 700)}`;
  },
  // 2) تركواز ليلي بقوس الصورة
  teal(p, d) {
    return `${gdefs(p)}
    <radialGradient id="${p}bg" cx=".5" cy=".35" r=".85"><stop offset="0" stop-color="#1b8a7d"/><stop offset="1" stop-color="#063a35"/></radialGradient>
    <rect width="1080" height="1080" fill="url(#${p}bg)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#f5c867" opacity=".07"/>
    ${Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return `<path d="M${C} 380L${C + Math.cos(a - .05) * 1100} ${380 + Math.sin(a - .05) * 1100}L${C + Math.cos(a + .05) * 1100} ${380 + Math.sin(a + .05) * 1100}Z" fill="#f5c867" opacity=".05"/>`; }).join('')}
    ${logo(58, 52, 100, true)}
    ${crescent(950, 110, 44, `url(#${p}gold)`)}
    ${photoArch(p, C - 160, 150, 320, 400, d.img, `url(#${p}gold)`)}
    <g filter="url(#${p}sh)">${ribbon(C, 600, 640, 110, `url(#${p}goldV)`, '#b67f22', '#6a430c')}</g>
    ${T(C, 628, 80, '#3a2304', 'مبارك الختم', FONT_T.ruqaa, 700)}
    ${T(C, 745, 66, '#fff', d.name, FONT_T.cairo, 900, '', 880)}
    ${T(C, 830, 50, `url(#${p}goldT)`, d.title, FONT_T.messiri, 700, '', 880)}
    ${T(C, 895, 32, '#cfeee8', `${d.halaqa}${d.date ? `  •  ${d.date}` : ''}`, FONT_T.cairo, 700)}
    ${T(C, 1010, 30, '#f3d48a', '«خيركم من تعلّم القرآن وعلّمه»', FONT_T.cairo, 700)}`;
  },
};
const gKhatm = {
  mihrab(p, d) {
    return `${gdefs(p)}
    <rect width="1080" height="1080" fill="url(#${p}tl)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#7fd1c4" opacity=".18"/>
    <radialGradient id="${p}cr" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#f3ead6"/></radialGradient>
    <path d="${mihrab(110, 60, 860, 1100, 300)}" fill="url(#${p}cr)" filter="url(#${p}sh)"/>
    <path d="${mihrab(130, 82, 820, 1100, 286)}" fill="none" stroke="url(#${p}gold)" stroke-width="5"/>
    ${logo(C - 52, 120, 104)}
    ${bigStar(p, C, 315, 56)}
    ${T(C, 460, 100, '#0b5049', 'مبارك الختم', FONT_T.ruqaa, 700)}
    ${T(C, 590, 88, '#123b36', d.name, FONT_T.cairo, 900, '', 740)}
    <g filter="url(#${p}shs)">${ribbon(C, 690, 620, 88, `url(#${p}goldV)`, '#b67f22', '#6a430c')}</g>
    ${T(C, 705, 44, '#3a2304', d.title, FONT_T.messiri, 700, '', 600)}
    ${T(C, 800, 34, '#0b5049', `${d.halaqa}${d.date ? `  •  ${d.date}` : ''}`, FONT_T.cairo, 800, '', 720)}
    ${mushaf(p, C, 925, .7)}
    ${bouquet(p, 250, 1050, 1.05, 1)}${bouquet(p, 830, 1050, 1.05, -1)}`;
  },
  blush(p, d) {
    return `${gdefs(p)}
    <radialGradient id="${p}bg" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#fffafa"/><stop offset="1" stop-color="#f9e1e6"/></radialGradient>
    <rect width="1080" height="1080" fill="url(#${p}bg)"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#efc3cd" opacity=".22"/>
    <rect x="40" y="40" width="1000" height="1000" rx="40" fill="none" stroke="url(#${p}gold)" stroke-width="5"/>
    ${bouquet(p, 140, 230, .9, -1).replace('scale(', 'rotate(180) scale(')}${bouquet(p, 940, 230, .9, 1).replace('scale(', 'rotate(180) scale(')}
    ${bouquet(p, 170, 1060, 1.05, 1)}${bouquet(p, 910, 1060, 1.05, -1)}
    ${logo(C - 52, 90, 104)}
    ${wreath(C, 470, 230, 130, `url(#${p}gold)`, '#6a430c', { n: 9, leaf: 46 })}
    ${mushaf(p, C, 380, .62)}
    ${T(C, 560, 100, '#a24a63', 'مبارك الختم', FONT_T.ruqaa, 700)}
    ${divider(C, 600, 380, '#d9a441')}
    <rect x="${C - 330}" y="630" width="660" height="110" rx="55" fill="rgba(255,255,255,.88)" stroke="#efc3cd" stroke-width="2.5"/>
    ${T(C, 707, 70, '#5b2335', d.name, FONT_T.cairo, 900, '', 600)}
    ${T(C, 810, 50, '#a24a63', d.title, FONT_T.messiri, 700, '', 760)}
    <rect x="300" y="845" width="480" height="70" rx="35" fill="#a24a63"/>
    ${T(C, 892, 34, '#fff', d.halaqa, FONT_T.cairo, 800, '', 440)}
    ${d.date ? T(C, 965, 28, '#a24a63', d.date, FONT_T.cairo, 700) : ''}`;
  },
};

// ====================== تقرير الحلقة (طول متغير) ======================
// d: { halaqa, date, teacher, present, recorded, rows: [{ name, parts: [[label, text, grade]] }], heroes: [] }
const GRADE_C = { excellent: '#1f8f5f', very_good: '#1f8f5f', good: '#1b7f86', weak: '#c07a12', repeat: '#c0392b' };
const REPORT_ROW = 112;
const reportHeight = (d) => Math.max(1080, 330 + (d.rows.length || 1) * (REPORT_ROW + 12) + (d.heroes?.length ? 170 : 0) + 120);
function reportCard(p, d, th) {
  const H = reportHeight(d), x0 = 50, w = 980, nameW = 250, colW = (w - nameW - 30) / 3;
  const heads = ['الجديد', 'القريبة', 'البعيدة'];
  const head = `<rect x="${x0}" y="300" width="${w}" height="62" rx="18" fill="${th.head}"/>
    ${T(x0 + w - nameW / 2, 342, 30, '#fff', 'الطالب', FONT_T.cairo, 800)}
    ${heads.map((h, i) => T(x0 + w - nameW - 10 - colW * (i + .5), 342, 30, '#fff', h, FONT_T.cairo, 800)).join('')}`;
  const body = d.rows.map((r, k) => {
    const y = 376 + k * (REPORT_ROW + 12);
    return `<rect x="${x0}" y="${y}" width="${w}" height="${REPORT_ROW}" rx="18" fill="${k % 2 ? th.rowAlt : th.row}" stroke="${th.line}" stroke-width="1.5"/>
      <circle cx="${x0 + w - 34}" cy="${y + REPORT_ROW / 2}" r="20" fill="${th.head}"/>${T(x0 + w - 34, y + REPORT_ROW / 2 + 8, 22, '#fff', k + 1, FONT_T.cairo, 900)}
      ${T(x0 + w - nameW / 2 - 24, y + REPORT_ROW / 2 + 12, 34, th.name, r.name, FONT_T.cairo, 900, '', nameW - 60)}
      ${r.parts.map(([, text, grade], i) => { const cx = x0 + w - nameW - 10 - colW * (i + .5);
        if (!text) return T(cx, y + REPORT_ROW / 2 + 10, 30, th.muted, '—', FONT_T.cairo, 700);
        return `${T(cx, y + (grade ? 48 : 66), 28, th.text, text, FONT_T.cairo, 700, '', colW - 20)}${grade ? `<rect x="${cx - 66}" y="${y + 62}" width="132" height="36" rx="18" fill="${GRADE_C[grade] || th.head}" opacity="${th.chipOp || .14}"/>${T(cx, y + 88, 23, th.chipText || GRADE_C[grade] || th.head, GRADE_TXT[grade] || '', FONT_T.cairo, 800)}` : ''}`; }).join('')}`;
  }).join('');
  const hy = 376 + d.rows.length * (REPORT_ROW + 12) + 20;
  const heroes = d.heroes?.length ? `<rect x="${x0}" y="${hy}" width="${w}" height="140" rx="24" fill="${th.fajrBg}" stroke="${th.fajrLine}" stroke-width="2"/>
    ${sunIcon(x0 + w - 60, hy + 46, 22, th.fajrText)}${T(C, hy + 58, 34, th.fajrText, d.girls ? 'نجمات الفجر النهارده' : 'أبطال الفجر النهارده', FONT_T.cairo, 900)}
    ${T(C, hy + 108, 28, th.text, d.heroes.join('، '), FONT_T.cairo, 700, '', w - 60)}` : '';
  return `<rect width="1080" height="${H}" fill="${th.bg}"/>
    <rect width="1080" height="${H}" fill="url(#${p}geo)" style="color:${th.geo}" opacity=".08"/>
    <rect width="1080" height="270" fill="${th.top}"/>
    <rect y="262" width="1080" height="8" fill="url(#${p}gold)"/>
    ${logo(60, 58, 112, true)}
    ${T(600, 130, 74, '#fff', `تقرير ${d.halaqa}`, FONT_T.messiri, 700, '', 700)}
    ${T(600, 190, 32, th.sub, `${d.date}${d.teacher ? `  •  ${d.teacher}` : ''}`, FONT_T.cairo, 700, '', 700)}
    <rect x="${600 - 170}" y="208" width="340" height="44" rx="22" fill="rgba(255,255,255,.14)"/>${T(600, 240, 26, '#fff', `حضر ${d.present} من ${d.recorded}`, FONT_T.cairo, 800)}
    ${head}${body}${heroes}
    ${T(C, H - 50, 28, th.muted, 'مركز واعد لتعليم القرآن الكريم • نبني جيلًا واعدًا', FONT_T.cairo, 700)}`;
}
const GRADE_TXT = { excellent: 'ممتاز', very_good: 'جيد جدًا', good: 'جيد', weak: 'ضعيف', repeat: 'يحتاج إعادة' };
const report = {
  teal: (p, d) => reportCard(p, d, { bg: '#f6f1e6', top: `url(#${p}rt)`, head: '#0e5f58', row: '#fff', rowAlt: '#fbf8f1', line: '#e5dcc8', name: '#0e3f3b', text: '#28433f', muted: '#8a8a7c', sub: '#cdeee8', geo: '#0e5f58', fajrBg: '#fff6dc', fajrLine: '#f1d48a', fajrText: '#8a5a14' }) + `<linearGradient id="${p}rt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b8a7d"/><stop offset="1" stop-color="#0a4a44"/></linearGradient>`,
  navy: (p, d) => reportCard(p, d, { bg: '#0c2238', top: `url(#${p}rt)`, head: '#c9963c', row: '#13304d', rowAlt: '#102a44', line: '#24476b', name: '#fff', text: '#dce8f2', muted: '#8fa6bb', sub: '#f3d48a', geo: '#d9a441', chipOp: .55, chipText: '#fff', fajrBg: '#1a3a5c', fajrLine: '#c9963c', fajrText: '#f3d48a' }) + `<linearGradient id="${p}rt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#17507a"/><stop offset="1" stop-color="#071d31"/></linearGradient>`,
};

// ====================== التقرير الشهري لولي الأمر ======================
// d: { name, halaqa, period, tiles: [[label, value, sub]], comment, girls }
function periodCard(p, d) {
  const tiles = (d.tiles || []).slice(0, 6);
  const tw = 300, th2 = 190, gx = 30, x0 = (1080 - (tw * 3 + gx * 2)) / 2, y0 = 330;
  const accent = d.girls ? '#7b4f9c' : '#0e5f58';
  const body = tiles.map(([label, value, sub], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 1080 - x0 - tw - col * (tw + gx), y = y0 + row * (th2 + 26);
    return `<rect x="${x}" y="${y}" width="${tw}" height="${th2}" rx="26" fill="#fff" stroke="#e5dcc8" stroke-width="2"/>
      <rect x="${x}" y="${y}" width="${tw}" height="10" rx="5" fill="${accent}" opacity=".85"/>
      ${T(x + tw / 2, y + 62, 28, '#8a8a7c', label, FONT_T.cairo, 700, '', tw - 30)}
      ${T(x + tw / 2, y + 122, 50, accent, value, FONT_T.cairo, 900, '', tw - 30)}
      ${sub ? T(x + tw / 2, y + 164, 22, '#8a8a7c', sub, FONT_T.cairo, 700, '', tw - 30) : ''}`;
  }).join('');
  const cy = y0 + Math.ceil(tiles.length / 3) * (th2 + 26) + 10;
  const comment = d.comment ? `<rect x="${x0}" y="${cy}" width="${1080 - x0 * 2}" height="${Math.min(250, 1000 - cy)}" rx="26" fill="#fffaf0" stroke="#f1d48a" stroke-width="2"/>
    ${T(1080 - x0 - 140, cy + 56, 30, '#8a5a14', 'كلمة المعلم', FONT_T.cairo, 900)}
    ${wrapLines(d.comment, 46).slice(0, Math.max(1, Math.floor((Math.min(250, 1000 - cy) - 80) / 46))).map((line, k) => T(C, cy + 106 + k * 46, 30, '#28433f', line, FONT_T.cairo, 700, '', 1080 - x0 * 2 - 60)).join('')}` : '';
  return `<rect width="1080" height="1080" fill="#f6f1e6"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:${accent}" opacity=".07"/>
    <linearGradient id="${p}pr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${d.girls ? '#9a6bbd' : '#1b8a7d'}"/><stop offset="1" stop-color="${d.girls ? '#5a3577' : '#0a4a44'}"/></linearGradient>
    <rect width="1080" height="280" fill="url(#${p}pr)"/><rect y="272" width="1080" height="8" fill="url(#${p}gold)"/>
    ${logo(60, 62, 112, true)}
    ${T(610, 112, 40, '#f3e3b8', d.title || 'تقرير الشهر', FONT_T.messiri, 700, '', 660)}
    ${T(610, 178, 64, '#fff', d.name, FONT_T.cairo, 900, '', 680)}
    ${T(610, 236, 30, '#e6f3f0', [d.halaqa, d.period].filter(Boolean).join('  •  '), FONT_T.cairo, 700, '', 680)}
    ${body}${comment}
    ${T(C, 1046, 26, '#8a8a7c', 'مركز واعد لتعليم القرآن الكريم • نبني جيلًا واعدًا', FONT_T.cairo, 700)}`;
}
// تقسيم نص طويل لسطور تقريبًا بعدد الحروف
function wrapLines(text, max) {
  const out = []; let line = '';
  String(text || '').replace(/\s+/g, ' ').trim().split(' ').forEach((w) => {
    if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
  });
  if (line) out.push(line);
  return out;
}

// ====================== إيصال الدفع ======================
// d: { no, student, date, amount, method, due, credit, period, voided }
// نص بمحاذاة يمين/شمال (في RTL: start = يمين، end = شمال)
const TA = (x, y, size, fill, text, weight, anchor, maxW) => `<text x="${x}" y="${y}" font-size="${fitSize(text, size, maxW, FONT_T.cairo)}" fill="${fill}" font-family="${FONT_T.cairo}" font-weight="${weight}" text-anchor="${anchor}" direction="rtl">${esc(text)}</text>`;
function receiptCard(p, d) {
  const rows = [['رقم الإيصال', d.no || '—'], ['الطالب', d.student], ['التاريخ', d.date], ['طريقة الدفع', d.method || '—'], ...(d.period ? [['عن', d.period]] : []), ['المتبقي بعد الدفعة', d.due], ...(d.credit ? [['رصيد مقدم', d.credit]] : [])];
  const y0 = 600, gap = rows.length > 6 ? 64 : 76;
  return `<rect width="1080" height="1080" fill="#f6f1e6"/>
    <rect width="1080" height="1080" fill="url(#${p}geo)" style="color:#0e5f58" opacity=".07"/>
    <rect width="1080" height="250" fill="url(#${p}rc)"/><rect y="242" width="1080" height="8" fill="url(#${p}gold)"/>
    <linearGradient id="${p}rc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b8a7d"/><stop offset="1" stop-color="#0a4a44"/></linearGradient>
    ${logo(60, 54, 112, true)}
    ${T(620, 132, 78, '#fff', 'إيصال دفع', FONT_T.messiri, 700, '', 640)}
    ${T(620, 192, 30, '#cdeee8', 'مركز واعد لتعليم القرآن الكريم', FONT_T.cairo, 700, '', 640)}
    <rect x="190" y="300" width="700" height="210" rx="32" fill="#fff" stroke="#e5dcc8" stroke-width="2"/>
    ${T(C, 368, 32, '#8a8a7c', 'المبلغ المدفوع', FONT_T.cairo, 800)}
    ${T(C, 462, 96, '#0e5f58', d.amount, FONT_T.cairo, 900, '', 640)}
    ${rows.map(([k, v], i) => { const y = y0 + i * gap; return `<path d="M120 ${y + 26}H960" stroke="#d9cdb3" stroke-width="2" stroke-dasharray="6 8"/>${TA(920, y, 33, '#8a8a7c', k, 700, 'start', 360)}${TA(160, y, 36, '#0e3f3b', v, 800, 'end', 520)}`; }).join('')}
    ${d.voided ? `<g transform="rotate(-18 540 640)"><rect x="250" y="580" width="580" height="120" rx="20" fill="none" stroke="#c0392b" stroke-width="10"/>${T(C, 662, 80, '#c0392b', 'إيصال ملغى', FONT_T.cairo, 900)}</g>` : ''}
    ${T(C, 1030, 26, '#8a8a7c', 'شكرًا لثقتكم • نبني جيلًا واعدًا', FONT_T.cairo, 700)}`;
}

// ====================== السجل ======================
// model: { halaqa, date, month, people: [{ name, time, img }], stats: [[label, value]] }
const one = (m) => m.people[0] || { name: '' };
export const CARD_KINDS = {
  halaqa_knight: { label: 'فارس الحلقة', photos: true, max: 1 },
  halaqa_knights: { label: 'فرسان الحلقة', photos: true, max: 5 },
  month_knight: { label: 'فارس الشهر', photos: true, max: 1 },
  first_attendees: { label: 'أوائل الحاضرين', photos: true, max: 6 },
  halaqa_star: { label: 'نجمة الحلقة', photos: false, max: 5 },
  month_star: { label: 'نجمة الشهر', photos: false, max: 1 },
  first_attendees_girls: { label: 'أوائل الحاضرات', photos: false, max: 6 },
  fajr_heroes: { label: 'أبطال الفجر', photos: false, max: 24 },
  fajr_heroes_girls: { label: 'نجمات الفجر', photos: false, max: 24 },
  khatm: { label: 'ختم جزء أو سورة', photos: true, max: 1 },
  khatm_girls: { label: 'ختم جزء أو سورة', photos: false, max: 1 },
  session_report: { label: 'تقرير الحلقة', photos: false, max: 40 },
  period_report: { label: 'تقرير الشهر', photos: false, max: 1, hidden: true },
  receipt: { label: 'إيصال دفع', photos: false, max: 1, hidden: true },
};
const knightData = (m) => ({ name: one(m).name, halaqa: m.halaqa, img: one(m).img });
const monthData = (m) => ({ name: one(m).name, halaqa: m.halaqa, month: m.month, img: one(m).img, stats: m.stats || [] });
const firstData = (m) => ({ halaqa: m.halaqa, date: m.date, list: m.people });
const starData = (m) => ({ names: m.people.map((x) => x.name), halaqa: m.halaqa });
const gFirstData = (m) => ({ halaqa: m.halaqa, date: m.date, list: m.people.map((x) => [x.name, x.time || '']) });
const fajrData = (m) => ({ halaqa: m.halaqa, date: m.date, list: m.people.map((x) => x.name) });
const khatmData = (m) => ({ name: one(m).name, halaqa: m.halaqa, img: one(m).img, title: m.title || 'ختم جزء', date: m.date });
const reportData = (m) => ({ halaqa: m.halaqa, date: m.date, teacher: m.teacher, present: m.present ?? 0, recorded: m.recorded ?? 0, rows: m.rows || [], heroes: m.heroes || [], girls: m.girls });
const gMonthData = (m) => ({ names: m.people.slice(0, 1).map((x) => x.name), halaqa: m.halaqa, month: m.month, stats: m.stats || [] });

// تصميمات واعد الطولية: بالصور ومن غيرها (البنات من غير صور لأن roomModel ما بيبعتش صورهم)
const FIRST_TEXT = { title: () => 'أول الحاضرين', footer: () => 'بارك الله في بكوركم' };
const GFIRST_TEXT = { title: () => 'أوائل الحاضرات', footer: () => 'بارك الله في بكوركن' };
const KNIGHT_TEXT = { title: () => 'فارس الحلقة', footer: () => 'ما شاء الله، زادك الله حرصًا' };
const KNIGHTS_TEXT = { title: () => 'فرسان الحلقة', footer: () => 'ما شاء الله، زادكم الله حرصًا', letters: true };
const STAR_TEXT = { title: (n) => (n > 1 ? 'نجمات الحلقة' : 'نجمة الحلقة'), footer: (n) => `ما شاء الله، ${n > 1 ? 'زادكن' : 'زادكِ'} الله حرصًا` };
const waed = [
  ['first_attendees', 'first', FIRST_TEXT, [['star', 'المحراب', waedDesigns.starFirst], ['ghars', 'الغرس', waedDesigns.gharsFirst], ['hanging', 'الصور المعلّقة', waedDesigns.hanging], ['poster', 'البوستر', waedDesigns.poster]]],
  ['first_attendees_girls', 'gfirst', GFIRST_TEXT, [['star', 'المحراب', waedDesigns.starFirst], ['ghars', 'الغرس', waedDesigns.gharsFirst]]],
  ['halaqa_knight', 'knight', KNIGHT_TEXT, [['star', 'المحراب', waedDesigns.starKnight], ['ghars', 'الغرس', waedDesigns.gharsKnight], ['shield', 'الدرع', waedDesigns.shield], ['medal', 'الوسام', waedDesigns.medal], ['poster', 'البوستر', waedDesigns.poster], ['hanging', 'الصور المعلّقة', waedDesigns.hanging]]],
  ['halaqa_knights', 'knights', KNIGHTS_TEXT, [['star', 'المحراب', waedDesigns.starFirst], ['ghars', 'الغرس', waedDesigns.gharsFirst], ['shield', 'الدرع', waedDesigns.shield], ['medal', 'الوسام', waedDesigns.medal], ['poster', 'البوستر', waedDesigns.poster], ['hanging', 'الصور المعلّقة', waedDesigns.hanging]]],
  ['halaqa_star', 'star', STAR_TEXT, [['star', 'المحراب', waedDesigns.starKnight], ['ghars', 'الغرس', waedDesigns.gharsKnight], ['medal', 'الوسام', waedDesigns.medal]]],
].flatMap(([kind, prefix, text, shapes]) => shapes.map(([id, label, draw]) => ({
  id: `${prefix}-${id}`, kind, label, height: () => 1440,
  data: (m) => ({ halaqa: m.halaqa, date: m.date, list: m.people, title: text.title(m.people.length), footer: text.footer(m.people.length), letters: text.letters }),
  fn: (p, d) => draw(p, d, ASSETS),
})));

// أول تصميم لكل نوع هو اللي بيترسم لوحده في الغرفة
export const DESIGNS = [
  ...waed,
  { id: 'report-star', kind: 'session_report', label: 'المحراب', fn: (p, d) => waedDesigns.starReport(p, d, ASSETS), data: reportData, height: (m) => starReportHeight(reportData(m)) },
  { id: 'knight-classic', kind: 'halaqa_knight', label: 'كلاسيكي واعد', fn: knight.classic, data: knightData },
  { id: 'knight-teal', kind: 'halaqa_knight', label: 'تركواز ودهبي', fn: knight.teal, data: knightData },
  { id: 'knight-night', kind: 'halaqa_knight', label: 'ليلي بالهلال', fn: knight.night, data: knightData },
  { id: 'knight-gold', kind: 'halaqa_knight', label: 'دهبي فاخر', fn: knight.gold, data: knightData },
  { id: 'first-dawn', kind: 'first_attendees', label: 'شروق الفجر', fn: first.dawn, data: firstData },
  { id: 'first-podium', kind: 'first_attendees', label: 'منصة التتويج', fn: first.podium, data: firstData },
  { id: 'month-royal', kind: 'month_knight', label: 'ملكي بالتاج', fn: month.royal, data: monthData },
  { id: 'month-trophy', kind: 'month_knight', label: 'تركواز بالكؤوس', fn: month.trophy, data: monthData },
  { id: 'star-mihrab', kind: 'halaqa_star', label: 'محراب تركواز', fn: gStar.mihrab, data: starData, most: 3 },
  { id: 'star-blush', kind: 'halaqa_star', label: 'وردي ودهبي', fn: gStar.blush, data: starData, most: 3 },
  { id: 'star-lilac', kind: 'halaqa_star', label: 'بنفسجي بالنجوم', fn: gStar.lilac, data: starData, most: 3 },
  { id: 'gfirst-dawn', kind: 'first_attendees_girls', label: 'شروق الفجر', fn: gFirst.dawn, data: gFirstData },
  { id: 'gfirst-mihrab', kind: 'first_attendees_girls', label: 'محراب تركواز', fn: gFirst.mihrab, data: gFirstData },
  { id: 'gmonth-lilac', kind: 'month_star', label: 'بنفسجي بالتاج', fn: gMonth.lilac, data: gMonthData },
  { id: 'gmonth-mihrab', kind: 'month_star', label: 'محراب تركواز', fn: gMonth.mihrab, data: gMonthData },
  { id: 'fajr-sunrise', kind: 'fajr_heroes', label: 'شروق كريمي', fn: fajr.sunrise, data: fajrData },
  { id: 'fajr-night', kind: 'fajr_heroes', label: 'ليل وفانوس', fn: fajr.night, data: fajrData },
  { id: 'gfajr-lilac', kind: 'fajr_heroes_girls', label: 'بنفسجي بالنجوم', fn: gFajr.lilac, data: fajrData },
  { id: 'gfajr-mihrab', kind: 'fajr_heroes_girls', label: 'محراب تركواز', fn: gFajr.mihrab, data: fajrData },
  { id: 'khatm-gold', kind: 'khatm', label: 'كريمي دهبي', fn: khatm.gold, data: khatmData },
  { id: 'khatm-teal', kind: 'khatm', label: 'تركواز ليلي', fn: khatm.teal, data: khatmData },
  { id: 'gkhatm-mihrab', kind: 'khatm_girls', label: 'محراب تركواز', fn: gKhatm.mihrab, data: khatmData },
  { id: 'gkhatm-blush', kind: 'khatm_girls', label: 'وردي ودهبي', fn: gKhatm.blush, data: khatmData },
  { id: 'report-teal', kind: 'session_report', label: 'تركواز فاتح', fn: report.teal, data: reportData, height: (m) => reportHeight(reportData(m)) },
  { id: 'period-cream', kind: 'period_report', label: 'تقرير الشهر', fn: periodCard, data: (m) => m.period || {} },
  { id: 'receipt-teal', kind: 'receipt', label: 'إيصال', fn: receiptCard, data: (m) => m.receipt || {} },
  { id: 'report-navy', kind: 'session_report', label: 'كحلي ودهبي', fn: report.navy, data: reportData, height: (m) => reportHeight(reportData(m)) },
];
// count: عدد الأسماء، عشان الأشكال اللي مساحتها ما تكفيش ما تظهرش
export const designsFor = (kind, count = 1) => DESIGNS.filter((d) => d.kind === kind && (!d.most || count <= d.most));
// الشكل المختار؛ ولو العدد اتغيّر بيفضل نفس الشكل («الدرع» لفارس ← «الدرع» للفرسان)، وإلا أول شكل
export function pickDesign(kind, id, count) {
  const list = designsFor(kind, count);
  const shape = String(id || '').split('-')[1];
  return (list.find((d) => d.id === id) || list.find((d) => shape && d.id.endsWith(`-${shape}`)) || list[0])?.id;
}

let uid = 0;
// يرجّع SVG كامل (من غير خطوط مضمّنة؛ render.js بيضيفها)
export function buildSvg(designId, model, fontCss = '') {
  const design = DESIGNS.find((d) => d.id === designId) || DESIGNS[0];
  const max = CARD_KINDS[design.kind].max;
  const safe = { ...model, people: (model.people || []).slice(0, max) };
  if (!safe.people.length) safe.people = [{ name: '' }];
  if (safe.rows) safe.rows = safe.rows.slice(0, max);
  const p = `w${(uid += 1)}_`;
  const H = design.height ? design.height(safe) : W;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 1080 ${H}"><defs>${fontCss ? `<style>${fontCss}</style>` : ''}${defs(p)}</defs>${design.fn(p, design.data(safe))}</svg>`;
}
