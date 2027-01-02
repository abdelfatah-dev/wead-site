// تصميمات واعد 1080×1440: «المحراب» و«الغرس» و«البوستر» و«الصور المعلّقة» و«الوسام» و«الدرع».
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

// أول الحاضرين: كل ما العدد يقل الصورة تكبر. مقاسات ومواضع حسب العدد (الأول على اليمين)
function cells(n) {
  if (n <= 1) return { R: 178, name: 52, at: [{ x: 360, y: 540 }] };
  if (n === 2) return { R: 130, name: 32, at: [{ x: 528, y: 520 }, { x: 192, y: 520 }] };
  if (n === 3) return { R: 100, name: 26, at: [578, 360, 142].map((x) => ({ x, y: 530 })) };
  if (n === 4) return { R: 88, name: 26, at: [[510, 422], [210, 422], [510, 690], [210, 690]].map(([x, y]) => ({ x, y })) };
  const perRow = 3;
  return {
    R: 76,
    name: 22,
    at: Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / perRow), inRow = Math.min(perRow, n - row * perRow);
      return { x: 360 + ((inRow - 1) / 2 - (i % perRow)) * 206, y: 420 + row * 246 };
    }),
  };
}

function starFirst(p, d, assets) {
  const list = d.list || [];
  const { R, name, at } = cells(list.length);
  return night(p, assets, `${title(360, 212, 62, CREAM, d.title)}${tx(360, 262, 21, '#cfe0e2', d.halaqa)}${tx(360, 296, 21, '#cfe0e2', d.date)}
    ${list.map((x, i) => `${starFrame(p, `f${i}`, at[i].x, at[i].y, R, x.img, NUM[i])}
      ${tx(at[i].x, at[i].y + R + 14 + name, name, '#fff', x.name, { weight: 700, max: list.length === 1 ? 620 : Math.max(190, R * 2.3) })}
      ${x.time ? tx(at[i].x, at[i].y + R + 22 + name * 2, Math.round(name * 0.75), GOLD, x.time) : ''}`).join('')}
    ${title(360, 906, 30, CREAM, d.footer)}`);
}

function starKnight(p, d, assets) {
  const list = d.list || [];
  const one = list.length < 2;
  return night(p, assets, `${title(360, 214, 66, CREAM, d.title)}${tx(360, 266, 21, '#cfe0e2', [d.halaqa, d.date].filter(Boolean).join('، '))}
    ${one
    ? `${starFrame(p, 'k', 360, 474, 150, list[0]?.img, String(list[0]?.name || '').charAt(0))}${title(360, 726, 62, '#fff', list[0]?.name || '', { max: 620 })}`
    : list.map((x, i) => `${title(360, 430 + i * 130, 58, '#fff', x.name, { max: 620 })}<path d="M270 ${462 + i * 130}H450" stroke="${GOLD}"/>`).join('')}
    ${title(360, 884, 32, CREAM, d.footer)}`);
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

const sheet = (assets, d, body) => scaled(`<rect width="720" height="960" fill="#fff"/>
  ${kufi(668, 112, 66, TEAL, d.title, { anchor: 'start', max: 500 })}${tx(668, 156, 19, '#5b7880', [d.halaqa, d.date].filter(Boolean).join('، '), { anchor: 'start' })}
  ${wordLogo(assets, 52, 48, 78)}${body}<rect y="882" width="720" height="78" fill="${TEAL}"/>${kufi(360, 931, 28, '#fff', d.footer)}`);

function gharsFirst(p, d, assets) {
  const list = d.list || [];
  // طالب واحد: ورقة كبيرة في النص
  if (list.length === 1) {
    const [x] = list;
    return sheet(assets, d, `${leafFrame(p, 'g0', 140, 210, 440, true, TEAL2, x.img, NUM[0])}
      ${kufi(360, 760, 62, TEAL, x.name, { max: 620 })}${x.time ? tx(360, 812, 28, '#5b7880', x.time) : ''}`);
  }
  // من 2 لـ4: أوراق أكبر على الساق، والاسم في الناحية التانية
  if (list.length <= 4) {
    const { size, top, step } = { 2: { size: 270, top: 204, step: 320 }, 3: { size: 204, top: 196, step: 226 }, 4: { size: 164, top: 196, step: 170 } }[list.length] || {};
    const big = list.map((x, i) => {
      const right = i % 2 === 0, y = top + i * step;
      const side = right ? { x: 330, anchor: 'start' } : { x: 390, anchor: 'end' };
      return `${leafFrame(p, `g${i}`, right ? 363 : 357 - size, y, size, right, right ? TEAL2 : LEAF, x.img, NUM[i])}
        ${kufi(side.x, y + size / 2, list.length === 2 ? 40 : 34, TEAL, x.name, { anchor: side.anchor, max: 280 })}
        ${x.time ? tx(side.x, y + size / 2 + 34, 19, '#5b7880', x.time, { anchor: side.anchor }) : ''}`;
    }).join('');
    return sheet(assets, d, `<rect x="357" y="196" width="6" height="690" rx="3" fill="${TEAL2}"/>${big}`);
  }
  const rows = list.map((x, i) => {
    const right = i % 2 === 0, y = 196 + i * 108;
    const leafX = right ? 363 : 245;
    const textX = right ? 668 : 224;
    return `${leafFrame(p, `g${i}`, leafX, y, 112, right, right ? TEAL2 : LEAF, x.img, NUM[i])}
      ${kufi(textX, y + 52, 30, TEAL, x.name, { anchor: 'start', max: 180 })}
      ${x.time ? tx(textX, y + 82, 17, '#5b7880', x.time, { anchor: 'start' }) : ''}`;
  }).join('');
  return sheet(assets, d, `<rect x="357" y="196" width="6" height="690" rx="3" fill="${TEAL2}"/>${rows}`);
}

function gharsKnight(p, d, assets) {
  const list = d.list || [];
  if (list.length > 1) {
    return sheet(assets, d, list.map((x, i) => `${leafFrame(p, `g${i}`, 560, 240 + i * 180, 110, false, i % 2 ? LEAF : TEAL2, null, NUM[i])}
      ${kufi(530, 312 + i * 180, 54, TEAL, x.name, { anchor: 'start', max: 460 })}`).join(''));
  }
  const name = list[0]?.name || '';
  if (list[0]?.img) {
    return sheet(assets, d, `${leafFrame(p, 'k', 150, 230, 420, true, LEAF, list[0].img, '')}${kufi(360, 760, 62, TEAL, name, { max: 620 })}`);
  }
  const words = name.split(/\s+/).filter(Boolean);
  const lines = words.length > 2 ? [words.slice(0, -1).join(' '), words.at(-1)] : words;
  return sheet(assets, d, `<path d="${leafPath(88, 272, 500, true)}" fill="${LEAF}"/><path d="${leafPath(110, 250, 500, true)}" fill="${TEAL2}"/>
    ${lines.map((word, i) => kufi(360, 500 + (i - (lines.length - 1) / 2) * 125 + 30, 92, '#fff', word, { max: 330 })).join('')}`);
}

// ===== «البوستر» و«الصور المعلّقة» و«الوسام» و«الدرع» =====
const TINTS = [['#8fb8c2', TEAL], ['#f3cf85', TEAL], ['#a9c4a0', TEAL], ['#0f7585', '#fff'], ['#d9c49a', TEAL], ['#c9d8da', TEAL]];
const subtitle = (d) => [d.halaqa, d.date].filter(Boolean).join('، ');
const plate = (assets, x, y) => `<rect x="${x}" y="${y}" width="94" height="72" rx="16" fill="#fff"/>${wordLogo(assets, x + 14, y + 10, 66)}`;

// صورة في مستطيل؛ من غير صورة: لون وأول حرف من الاسم
function tile(p, key, x, y, w, h, person, i, strip = 0) {
  const [bg, ink] = TINTS[i % TINTS.length];
  if (!person.img) return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bg}"/>${kufi(x + w / 2, y + (h - strip) / 2 + Math.min(w, h) * 0.14, Math.min(w, h) * 0.5, ink, String(person.name || '').charAt(0))}`;
  return `<clipPath id="${p}${key}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><image href="${person.img}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${p}${key})"/>`;
}

// مربعات البوستر [x, y, w, h] حسب العدد، الأول على اليمين
const MOSAIC = {
  2: [[364, 0, 356, 600], [0, 0, 356, 600]],
  3: [[290, 0, 430, 720], [0, 0, 282, 356], [0, 364, 282, 356]],
  4: [[364, 0, 356, 396], [0, 0, 356, 396], [364, 404, 356, 396], [0, 404, 356, 396]],
  5: [[364, 0, 356, 396], [0, 0, 356, 396], [486, 404, 234, 396], [243, 404, 235, 396], [0, 404, 235, 396]],
  6: [[486, 0, 234, 396], [243, 0, 235, 396], [0, 0, 235, 396], [486, 404, 234, 396], [243, 404, 235, 396], [0, 404, 235, 396]],
};

function poster(p, d, assets) {
  const list = d.list || [];
  if (list.length <= 1) {
    const [x = { name: '' }] = list;
    const top = x.img
      ? `${tile(p, 't0', 0, 0, 720, 720, x, 0)}<linearGradient id="${p}fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TEAL}" stop-opacity="0"/><stop offset="1" stop-color="${TEAL}"/></linearGradient><rect y="440" width="720" height="281" fill="url(#${p}fade)"/>`
      : `${lattice(p, 960)}${[300, 240, 180].map((r, i) => `<polygon points="${starPoints(360, 350, r)}" fill="${i === 2 ? LEAF : 'none'}" stroke="${LEAF}" stroke-width="3"/>`).join('')}${kufi(360, 410, 170, TEAL, String(x.name).charAt(0))}`;
    return scaled(`<rect width="720" height="960" fill="${TEAL}"/>${top}${plate(assets, 28, 28)}
      ${kufi(672, 742, 50, LEAF, d.title, { anchor: 'start' })}${kufi(672, 846, 100, '#fff', x.name, { anchor: 'start', max: 620 })}
      ${tx(672, 908, 23, '#cfe0e2', [subtitle(d), x.time].filter(Boolean).join('، '), { anchor: 'start', max: 620 })}`);
  }
  const boxes = MOSAIC[list.length] || MOSAIC[6];
  const end = Math.max(...boxes.map(([, y, , h]) => y + h));
  const mid = (end + 960) / 2;
  return scaled(`<rect width="720" height="960" fill="${TEAL}"/>${list.map((x, i) => {
    const [bx, by, bw, bh] = boxes[i];
    return `${tile(p, `t${i}`, bx, by, bw, bh, x, i, 54)}<rect x="${bx}" y="${by + bh - 54}" width="${bw}" height="54" fill="${LEAF}"/>${kufi(bx + bw / 2, by + bh - 16, 32, TEAL, x.name, { max: bw - 20 })}`;
  }).join('')}
    ${kufi(672, mid + 6, 66, LEAF, d.title, { anchor: 'start', max: 480 })}${tx(672, mid + 48, 20, '#cfe0e2', subtitle(d), { anchor: 'start', max: 480 })}${plate(assets, 44, mid - 36)}`);
}

// مقاسات الصور المعلّقة: s ضلع الصورة، at [نص العرض، البداية]
const HANG = {
  1: { s: 430, m: 20, cap: 114, name: 62, at: [[360, 236]] },
  2: { s: 270, m: 14, cap: 84, name: 42, at: [[525, 330], [195, 330]] },
  3: { s: 205, m: 12, cap: 72, name: 34, at: [[520, 216], [200, 216], [360, 546]] },
  4: { s: 205, m: 12, cap: 72, name: 34, at: [[520, 216], [200, 216], [520, 546], [200, 546]] },
  5: { s: 176, m: 10, cap: 64, name: 28, at: [[582, 250], [360, 250], [138, 250], [471, 560], [249, 560]] },
  6: { s: 176, m: 10, cap: 64, name: 28, at: [[582, 250], [360, 250], [138, 250], [582, 560], [360, 560], [138, 560]] },
};
const TILT = [2.5, -3, -2, 2.5, -2.5, 2];

function hanging(p, d, assets) {
  const list = d.list?.length ? d.list : [{ name: '' }];
  const { s, m, cap, name, at } = HANG[list.length] || HANG[6];
  const w = s + m * 2, h = s + m + cap;
  return scaled(`<rect width="720" height="960" fill="#f6efe0"/>${plate(assets, 28, 28)}
    ${kufi(360, 122, 74, TEAL, d.title, { max: 440 })}${tx(360, 166, 21, TEAL, subtitle(d))}
    ${list.map((x, i) => {
    const [cx, top] = at[i], left = cx - w / 2;
    return `<g transform="rotate(${TILT[i]} ${cx} ${top + h / 2})"><rect x="${left + 4}" y="${top + 10}" width="${w}" height="${h}" fill="${TEAL}" opacity=".13"/><rect x="${left}" y="${top}" width="${w}" height="${h}" fill="#fff"/>
      ${tile(p, `h${i}`, left + m, top + m, s, s, x, i)}
      ${kufi(cx, top + m + s + name * 1.02, name, TEAL, x.name, { max: w - 16 })}${x.time ? tx(cx, top + h - 9, Math.max(14, name * 0.42), '#5b7880', x.time) : ''}
      <rect x="${cx - s * 0.16}" y="${top - 13}" width="${s * 0.32}" height="27" fill="${LEAF}" opacity=".9" transform="rotate(-4 ${cx} ${top})"/></g>`;
  }).join('')}
    <rect y="888" width="720" height="72" fill="${TEAL}"/>${kufi(360, 934, 30, '#fff', d.footer)}`);
}

// أسماء تحت الوسام (واحد كبير، أو لحد 3 تحت بعض)
const nameStack = (list, y, fill) => (list.length > 1
  ? list.map((x, i) => kufi(360, y - 2 + i * 62, 52, fill, x.name, { max: 600 })).join('')
  : kufi(360, y + 20, 84, fill, list[0]?.name || '', { max: 620 }));

function medal(p, d, assets) {
  const list = d.list || [];
  const cx = 360, cy = 430, img = list.length === 1 && list[0].img;
  const petals = Array.from({ length: 24 }, (_, i) => {
    const a = (i * Math.PI) / 12;
    return `<circle cx="${(cx + 186 * Math.cos(a)).toFixed(1)}" cy="${(cy + 186 * Math.sin(a)).toFixed(1)}" r="27"/>`;
  }).join('');
  const face = img
    ? `<clipPath id="${p}md"><circle cx="${cx}" cy="${cy}" r="150"/></clipPath><image href="${img}" x="${cx - 150}" y="${cy - 150}" width="300" height="300" preserveAspectRatio="xMidYMid slice" clip-path="url(#${p}md)"/>`
    : `<circle cx="${cx}" cy="${cy}" r="150" fill="${TEAL2}"/><polygon points="${starPoints(cx, cy, 104)}" fill="${LEAF}"/><polygon points="${starPoints(cx, cy, 62)}" fill="${TEAL2}"/>`;
  return scaled(`<rect width="720" height="960" fill="${LEAF}"/>${plate(assets, 28, 28)}
    ${kufi(360, 122, 78, TEAL, d.title, { max: 440 })}${tx(360, 168, 21, TEAL, subtitle(d), { weight: 700 })}
    <path d="M262 540L196 716l62-16 36 52 62-178zM458 540l66 176-62-16-36 52-62-178z" fill="${TEAL2}"/>
    <g fill="${TEAL}">${petals}<circle cx="${cx}" cy="${cy}" r="188"/></g><circle cx="${cx}" cy="${cy}" r="166" fill="#fff"/>${face}
    ${nameStack(list, 806, TEAL)}${list.length > 1 ? '' : tx(360, 900, 25, TEAL, d.footer, { weight: 700 })}`);
}

const SHIELD = 'M360 0C300 44 214 62 130 62V262C130 404 226 500 360 560C494 500 590 404 590 262V62C506 62 420 44 360 0Z';
function shield(p, d, assets) {
  const list = d.list || [];
  const img = list[0]?.img;
  const at = (k) => `translate(${360 - 360 * k} ${206 + 280 * (1 - k)}) scale(${k})`;
  const rays = Array.from({ length: 18 }, (_, i) => {
    const a = (i * Math.PI) / 9, b = a + Math.PI / 18;
    return `M360 480L${(360 + 900 * Math.cos(a)).toFixed(0)} ${(480 + 900 * Math.sin(a)).toFixed(0)}L${(360 + 900 * Math.cos(b)).toFixed(0)} ${(480 + 900 * Math.sin(b)).toFixed(0)}Z`;
  }).join('');
  const face = img
    ? `<clipPath id="${p}shc"><path d="${SHIELD}" transform="${at(0.88)}"/></clipPath><image href="${img}" x="100" y="220" width="520" height="520" preserveAspectRatio="xMidYMid slice" clip-path="url(#${p}shc)"/>`
    : `<path d="${SHIELD}" transform="${at(0.88)}" fill="${TEAL}"/><polygon points="${starPoints(360, 440, 130)}" fill="${LEAF}"/><polygon points="${starPoints(360, 440, 78)}" fill="${TEAL}"/>`;
  return scaled(`<rect width="720" height="960" fill="${TEAL2}"/><path d="${rays}" fill="#fff" opacity=".07"/>${plate(assets, 28, 28)}
    ${kufi(360, 122, 78, '#fff', d.title, { max: 440 })}${tx(360, 168, 21, '#d8ecee', subtitle(d))}
    <path d="${SHIELD}" transform="${at(1)}" fill="${LEAF}"/><path d="${SHIELD}" transform="${at(0.93)}" fill="#fff"/>${face}
    <path d="M20 704h70v104H20l30-52zM700 704h-70v104h70l-30-52z" fill="#c98a0c"/><rect x="62" y="680" width="596" height="112" fill="${LEAF}"/>
    ${kufi(360, 760, 74, TEAL, list[0]?.name || '', { max: 560 })}${kufi(360, 888, 32, '#fff', d.footer)}`);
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

export const waedDesigns = { starFirst, starKnight, starReport, gharsFirst, gharsKnight, poster, hanging, medal, shield };
