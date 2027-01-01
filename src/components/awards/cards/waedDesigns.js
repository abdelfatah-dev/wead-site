// تصميمات «المحراب» (النجمة التُمانية) و«الغرس» (الساق والورق): 1080×1440.
// بتشتغل بالصور ومن غيرها، وبلوجو كلمة «واعد» بس. الرسم كله بإحداثيات 720×960 متكبرة 1.5.
const TEAL = '#0b3f50', TEAL2 = '#0f7585', GOLD = '#d9a441', LEAF = '#f9b125', CREAM = '#f3cf85';
const AMIRI = "Amiri,serif", PLEX = "'IBM Plex Sans Arabic',sans-serif", LALEZAR = "Lalezar,sans-serif";
const NUM = ['١', '٢', '٣', '٤', '٥', '٦'];
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// anchor: 'middle' | 'start' (الحافة اليمين) | 'end' (الحافة الشمال). النص الطويل بيصغر عشان ما يخرجش
function tx(x, y, size, fill, text, { font = PLEX, weight = 500, anchor = 'middle', max = 600 } = {}) {
  const len = String(text ?? '').length;
  const fit = len * size * 0.5 > max ? Math.max(9, Math.floor(max / (len * 0.5))) : size;
  return `<text x="${x}" y="${y}" font-size="${fit}" fill="${fill}" font-family="${font}" font-weight="${weight}" text-anchor="${anchor}" direction="rtl">${esc(text)}</text>`;
}
const title = (x, y, size, fill, text, opt) => tx(x, y, size, fill, text, { font: AMIRI, weight: 700, ...opt });
const kufi = (x, y, size, fill, text, opt) => tx(x, y, size, fill, text, { font: LALEZAR, weight: 400, ...opt });
const wordLogo = (assets, x, y, w) => `<image href="${assets.word}" x="${x}" y="${y}" width="${w}" height="${w * 214 / 270}"/>`;

function starPoints(cx, cy, R) {
  const r = R * Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8);
  return Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8, rr = i % 2 ? r : R;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

// الصورة جوه نجمة؛ من غير صورة بيظهر رقم الترتيب أو أول حرف
function starFrame(p, key, cx, cy, R, img, mark) {
  const inner = R * 0.82;
  const content = img
    ? `<clipPath id="${p}${key}"><polygon points="${starPoints(cx, cy, inner)}"/></clipPath><image href="${img}" x="${cx - inner}" y="${cy - inner}" width="${inner * 2}" height="${inner * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${p}${key})"/>`
    : `<polygon points="${starPoints(cx, cy, inner)}" fill="#12526a"/>${title(cx, cy + R * 0.2, R * 0.62, CREAM, mark)}`;
  return `<polygon points="${starPoints(cx, cy, R)}" fill="none" stroke="${GOLD}" stroke-width="${R > 100 ? 2 : 1.3}"/>${content}
    <polygon points="${starPoints(cx, cy, inner)}" fill="none" stroke="${GOLD}" stroke-width="${R > 100 ? 4 : 2}"/>`;
}

const lattice = (p, h) => `<pattern id="${p}lat" width="90" height="90" patternUnits="userSpaceOnUse"><polygon points="${starPoints(45, 45, 30)}" fill="none" stroke="#fff"/><path d="M0 45H15M75 45H90M45 0V15M45 75V90" stroke="#fff"/></pattern>
  <rect width="720" height="${h}" fill="url(#${p}lat)" opacity=".06"/>`;
const tab = (assets, x) => `<path d="M${x} 0h96v47a48 48 0 0 1-96 0z" fill="#fff"/>${wordLogo(assets, x + 16, 28, 64)}`;
const scaled = (body) => `<g transform="scale(1.5)">${body}</g>`;
const night = (p, assets, body) => scaled(`<rect width="720" height="960" fill="${TEAL}"/>${lattice(p, 960)}
  <rect x="18" y="18" width="684" height="924" fill="none" stroke="${GOLD}" opacity=".6"/>${tab(assets, 312)}${body}`);

// مواضع أول الحاضرين: صف أو صفين في النص (الأول على اليمين)
function cells(n) {
  const perRow = n <= 3 ? n : n === 4 ? 2 : 3;
  const rows = Math.ceil(n / perRow);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / perRow), inRow = Math.min(perRow, n - row * perRow), col = i % perRow;
    return { x: 360 + ((inRow - 1) / 2 - col) * 206, y: (rows === 1 ? 530 : 420) + row * 246 };
  });
}

function starFirst(p, d, assets) {
  const list = d.list || [];
  const at = cells(list.length);
  return night(p, assets, `${title(360, 212, 62, CREAM, d.title)}${tx(360, 262, 21, '#cfe0e2', d.halaqa)}${tx(360, 296, 21, '#cfe0e2', d.date)}
    ${list.map((x, i) => `${starFrame(p, `f${i}`, at[i].x, at[i].y, 76, x.img, NUM[i])}
      ${tx(at[i].x, at[i].y + 112, 22, '#fff', x.name, { weight: 700, max: 190 })}
      ${x.time ? tx(at[i].x, at[i].y + 140, 17, GOLD, x.time) : ''}`).join('')}
    ${title(360, 906, 30, CREAM, d.girls ? 'بارك الله في بكوركن' : 'بارك الله في بكوركم')}`);
}

function starKnight(p, d, assets) {
  const list = d.list || [];
  const one = list.length < 2;
  return night(p, assets, `${title(360, 214, 66, CREAM, d.title)}${tx(360, 266, 21, '#cfe0e2', [d.halaqa, d.date].filter(Boolean).join('، '))}
    ${one
    ? `${starFrame(p, 'k', 360, 474, 150, list[0]?.img, String(list[0]?.name || '').charAt(0))}${title(360, 726, 62, '#fff', list[0]?.name || '', { max: 620 })}`
    : list.map((x, i) => `${title(360, 430 + i * 130, 58, '#fff', x.name, { max: 620 })}<path d="M270 ${462 + i * 130}H450" stroke="${GOLD}"/>`).join('')}
    ${title(360, 884, 32, CREAM, d.girls ? 'ما شاء الله، زادكن الله حرصًا' : 'ما شاء الله، زادك الله حرصًا')}`);
}

const leafPath = (x, y, s, right) => (right
  ? `M${x + s} ${y}A${s} ${s} 0 0 1 ${x} ${y + s}A${s} ${s} 0 0 1 ${x + s} ${y}Z`
  : `M${x} ${y}A${s} ${s} 0 0 1 ${x + s} ${y + s}A${s} ${s} 0 0 1 ${x} ${y}Z`);

function leafFrame(p, key, x, y, s, right, color, img, mark) {
  const path = leafPath(x, y, s, right);
  if (!img) return `<path d="${path}" fill="${color}"/>${kufi(x + s / 2, y + s / 2 + s * 0.13, s * 0.4, color === LEAF ? TEAL : '#fff', mark)}`;
  return `<clipPath id="${p}${key}"><path d="${path}"/></clipPath><image href="${img}" x="${x}" y="${y}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${p}${key})"/>
    <path d="${path}" fill="none" stroke="${color}" stroke-width="${s > 200 ? 12 : 5}"/>`;
}

const sheet = (assets, d, footer, body) => scaled(`<rect width="720" height="960" fill="#fff"/>
  ${kufi(668, 112, 66, TEAL, d.title, { anchor: 'start', max: 500 })}${tx(668, 156, 19, '#5b7880', [d.halaqa, d.date].filter(Boolean).join('، '), { anchor: 'start' })}
  ${wordLogo(assets, 52, 48, 78)}${body}<rect y="882" width="720" height="78" fill="${TEAL}"/>${kufi(360, 931, 28, '#fff', footer)}`);

function gharsFirst(p, d, assets) {
  const list = d.list || [];
  const rows = list.map((x, i) => {
    const right = i % 2 === 0, y = 196 + i * 108;
    const leafX = right ? 363 : 245;
    const textX = right ? 668 : 224;
    return `${leafFrame(p, `g${i}`, leafX, y, 112, right, right ? TEAL2 : LEAF, x.img, NUM[i])}
      ${kufi(textX, y + 52, 30, TEAL, x.name, { anchor: 'start', max: 180 })}
      ${x.time ? tx(textX, y + 82, 17, '#5b7880', x.time, { anchor: 'start' }) : ''}`;
  }).join('');
  return sheet(assets, d, d.girls ? 'بارك الله في بكوركن' : 'بارك الله في بكوركم', `<rect x="357" y="196" width="6" height="690" rx="3" fill="${TEAL2}"/>${rows}`);
}

function gharsKnight(p, d, assets) {
  const list = d.list || [];
  const footer = d.girls ? 'ما شاء الله، زادكن الله حرصًا' : 'ما شاء الله، زادك الله حرصًا';
  if (list.length > 1) {
    return sheet(assets, d, footer, list.map((x, i) => `${leafFrame(p, `g${i}`, 560, 240 + i * 180, 110, false, i % 2 ? LEAF : TEAL2, null, NUM[i])}
      ${kufi(530, 312 + i * 180, 54, TEAL, x.name, { anchor: 'start', max: 460 })}`).join(''));
  }
  const name = list[0]?.name || '';
  if (list[0]?.img) {
    return sheet(assets, d, footer, `${leafFrame(p, 'k', 150, 230, 420, true, LEAF, list[0].img, '')}${kufi(360, 760, 62, TEAL, name, { max: 620 })}`);
  }
  const words = name.split(/\s+/).filter(Boolean);
  const lines = words.length > 2 ? [words.slice(0, -1).join(' '), words.at(-1)] : words;
  return sheet(assets, d, footer, `<path d="${leafPath(88, 272, 500, true)}" fill="${LEAF}"/><path d="${leafPath(110, 250, 500, true)}" fill="${TEAL2}"/>
    ${lines.map((word, i) => kufi(360, 500 + (i - (lines.length - 1) / 2) * 125 + 30, 92, '#fff', word, { max: 330 })).join('')}`);
}

// التقرير: الارتفاع بيزيد مع عدد الطلاب
const GRADES = { excellent: ['ممتاز', '#1c7a4c'], very_good: ['جيد جدًا', '#0f7585'], good: ['جيد', '#8a6a14'], weak: ['ضعيف', '#a3342b'], repeat: ['يحتاج إعادة', '#a3342b'] };
const reportRows = (d) => Math.max(960, 450 + (d.rows?.length || 0) * 80 + (d.heroes?.length ? 90 : 0));
export const starReportHeight = (d) => reportRows(d) * 1.5;

function starReport(p, d, assets) {
  const H = reportRows(d);
  const columns = [430, 297, 130];
  const body = (d.rows || []).map((row, k) => {
    const y = 436 + k * 80;
    return `${tx(668, y + 48, 20, TEAL, row.name, { anchor: 'start', weight: 700, max: 150 })}
      ${row.parts.map(([, text, grade], i) => (text
    ? `${title(columns[i], y + 40, 22, TEAL, text, { max: 135 })}${GRADES[grade] ? tx(columns[i], y + 66, 13, GRADES[grade][1], GRADES[grade][0], { weight: 700 }) : ''}`
    : tx(columns[i], y + 46, 14, '#9aa8aa', 'لا يوجد'))).join('')}
      <path d="M52 ${y + 80}H668" stroke="#e1e8e8"/>`;
  }).join('');
  const heroes = d.heroes?.length ? `${title(360, H - 62, 26, '#8a6a14', `${d.girls ? 'نجمات الفجر' : 'أبطال الفجر'}: ${d.heroes.join('، ')}`, { max: 610 })}` : '';
  return scaled(`<rect width="720" height="${H}" fill="#fff"/><rect width="720" height="248" fill="${TEAL}"/>${lattice(p, 248)}<rect y="246" width="720" height="4" fill="${GOLD}"/>
    ${title(668, 122, 60, CREAM, 'تقرير الحلقة', { anchor: 'start' })}${tx(668, 176, 21, '#cfe0e2', [d.halaqa, d.date].filter(Boolean).join('، '), { anchor: 'start', max: 470 })}
    ${d.teacher ? tx(668, 212, 21, '#cfe0e2', `${d.girls ? 'المعلمة' : 'المعلم'}: ${d.teacher}`, { anchor: 'start', max: 470 }) : ''}${tab(assets, 52)}
    ${tx(668, 310, 22, TEAL, `الحضور ${d.present}`, { anchor: 'start', weight: 700 })}${tx(52, 310, 22, TEAL, `الغياب ${Math.max(0, d.recorded - d.present)}`, { anchor: 'end', weight: 700 })}
    <path d="M52 340H668" stroke="#d5dede"/>
    ${tx(668, 404, 17, '#9a7422', 'الطالب', { anchor: 'start', weight: 700 })}${['الجديد', 'الصغرى', 'الكبرى'].map((h, i) => tx(columns[i], 404, 17, '#9a7422', h, { weight: 700 })).join('')}
    <rect x="52" y="420" width="616" height="2" fill="${TEAL}"/>${body}${heroes}`);
}

export const waedDesigns = { starFirst, starKnight, starReport, gharsFirst, gharsKnight };
