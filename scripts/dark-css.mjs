import postcss from 'postcss';

/*
 * في ملفات لوحة المتابعة والدخول ألوان ثابتة. وقت البناء كل لون ثابت يصبح متغيرًا
 * قيمته في الفاتح هي نفسها، وفي الداكن لون محسوب منه: الخلفية الفاتحة تغمق، والنص الغامق يفتح، والأبيض على لون الهوية يبقى.
 */
const HEX = /#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi;
const RGBA = /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+)(%?)\s*)?\)/gi;
const rgb = (hex) => { const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
function hsl([r, g, b]) {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z), min = Math.min(x, y, z), d = max - min, l = (max + min) / 2;
  const h = !d ? 0 : max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [Math.round(h * 60), d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
}
const grey = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) < 14;
const pct = (n) => `${Math.round(n * 100)}%`;

// لون واحد في الوضع الداكن، أو null لو يبقى كما هو. kind: bg | text | line
export function darken(kind, color, alpha = 1) {
  const [h, s, l] = hsl(color);
  if (kind === 'bg') {
    if (alpha < 0.55) return l < 0.35 && alpha <= 0.2 ? `rgba(140, 214, 226, ${alpha})` : null;
    if (l < 0.8) return null;
    if (alpha < 1) return `color-mix(in srgb, var(--color-surface) ${pct(alpha)}, transparent)`;
    if (l > 0.985) return 'var(--color-surface)';
    return grey(color) ? 'var(--color-field-bg)' : `hsl(${h} ${pct(Math.min(s, 0.34))} 17%)`;
  }
  if (alpha < 1) return null;
  if (kind === 'line') return l < 0.6 ? null : grey(color) ? 'var(--color-border)' : `hsl(${h} ${pct(Math.min(s, 0.4))} 32%)`;
  return l > 0.6 ? null : `hsl(${h} ${pct(Math.min(s, 0.62))} ${pct(Math.max(0.74, 0.9 - l * 0.4))})`;
}

const kindOf = (prop) => (/^background(-color|-image)?$/.test(prop) ? 'bg' : /^(color|fill|stroke)$/.test(prop) ? 'text' : /^(border|outline)/.test(prop) ? 'line' : '');
const KEEP = /(switch|track)[^,]*::after|slider-thumb|range-thumb|[lL]ogo/;
const BRAND = { '--color-teal': '--color-brand', '--color-teal-light': '--color-brand-light', '--color-teal-deep': '--color-brand-deep' };
// خلفية ملوّنة تبقى كما هي في الداكن، فالنص فوقها يبقى كما هو
const staysSolid = (value) => /--color-(yellow|brand)/.test(value) || [...value.matchAll(HEX)].some((m) => { const c = rgb(m[0]); return !darken('bg', c) && hsl(c)[2] > 0.3; });

export function darkCss(source, tokens) {
  const root = postcss.parse(source);
  const vars = new Map();
  const wrap = (kind, literal, dark) => {
    if (!dark) return literal;
    const name = `--dk-${kind}-${literal.toLowerCase().replace(/[^0-9a-z]+/g, '-').replace(/^-|-$/g, '')}`;
    vars.set(name, dark);
    return `var(${name}, ${literal})`;
  };
  root.walkRules((rule) => {
    if (rule.parent.type === 'atrule' && (/keyframes/.test(rule.parent.name) || /print/.test(rule.parent.params))) return;
    // مقابض التبديل والمنزلقات وخلفية الشعار بيضاء في الوضعين
    if (KEEP.test(rule.selector)) return;
    const bg = rule.nodes.filter((d) => d.type === 'decl' && kindOf(d.prop) === 'bg').map((d) => d.value).join(' ');
    const solid = staysSolid(bg);
    const white = rule.nodes.some((d) => d.prop === 'color' && /^(#fff(fff)?|white)$/i.test(d.value));
    rule.each((decl) => {
      const kind = decl.type === 'decl' && kindOf(decl.prop);
      if (!kind || /url\(/.test(decl.value)) return;
      // قيمة المتغيرات المعرّفة لا تُلمس (البديل بعد الفاصلة لا يُستخدم أصلًا)
      const kept = [];
      let value = decl.value.replace(/var\((--[\w-]+)(?:\s*,\s*(?:[^()]|\([^()]*\))*)?\)/g, (all, name) => {
        if (!tokens.has(name)) return all;
        let out = all;
        if (kind === 'bg' && BRAND[name] && !/color-mix/.test(decl.value)) out = `var(${BRAND[name]})`;
        else if (kind === 'bg' && white && /^--color-(success|danger|warning|error|ink)$/.test(name)) out = tokens.get(name);
        else if (kind === 'text' && solid && name === '--color-ink') out = 'var(--color-ink-fixed)';
        else if (kind === 'text' && solid && BRAND[name]) out = 'var(--color-ink-fixed)';
        kept.push(out);
        return `\ue000${kept.length - 1}\ue000`;
      });
      if (!(kind === 'text' && solid)) {
        value = value.replace(RGBA, (all, r, g, b, a = '1', unit) => wrap(kind, all, darken(kind, [r, g, b].map(Number), unit ? a / 100 : Number(a))))
          .replace(/(--dk-[\w-]+, )?(#(?:[0-9a-f]{6}|[0-9a-f]{3})\b)/gi, (all, done, hex) => (done ? all : wrap(kind, hex, darken(kind, rgb(hex)))));
      }
      decl.value = value.replace(/\ue000(\d+)\ue000/g, (_, i) => kept[i]);
    });
  });
  const css = root.toString();
  // الطباعة تبقى فاتحة
  return vars.size ? `${css}\n@media screen { :root[data-theme='dark'] { ${[...vars].map(([k, v]) => `${k}: ${v};`).join(' ')} } }\n` : css;
}

// أسماء متغيرات الموقع وقيمها الفاتحة
export const readTokens = (...files) => {
  const tokens = new Map();
  files.forEach((css) => postcss.parse(css).walkRules(':root', (rule) => rule.walkDecls(/^--/, (d) => { if (!tokens.has(d.prop)) tokens.set(d.prop, d.value); })));
  return tokens;
};
