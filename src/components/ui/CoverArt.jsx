import { useId, useState } from 'react';
import { siteMediaUrl } from '../../services/siteApi.js';
import c from './CoverArt.module.css';

/*
 * غلاف زخرفي بهوية واعد للبرامج والمبادرات: نجمة ثمانية متكررة على تدرج هادئ.
 * image: صورة حقيقية رفعتها الإدارة (مسار من الخادم) تظهر بدل الزخرفة.
 * الزخرفة لا تمثل صورة حقيقية؛ اللون يُشتق ثابتًا من seed (معرّف أو نوع) حتى يبقى نفس الغلاف لنفس العنصر.
 */
const PALETTES = [
  ['#0c4d61', '#0f7986'],
  ['#0f5f55', '#2f8f6b'],
  ['#5a3e14', '#a8691a'],
  ['#1d3a5c', '#3c6e91'],
  ['#3f4d2a', '#6b8240'],
];

const hash = (s = '') => [...String(s)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

export default function CoverArt({ seed, icon: Icon, label, tone, image, height = 112, className = '' }) {
  const id = useId().replace(/:/g, '');
  const [a, b] = PALETTES[(tone ?? hash(seed)) % PALETTES.length];
  const [broken, setBroken] = useState('');
  if (image && broken !== image) {
    return (
      <div className={`${c.cover} ${c.photo} ${className}`} style={{ height }}>
        <img src={siteMediaUrl(image)} alt="" loading="lazy" onError={() => setBroken(image)} />
        {label && <span className={c.label}>{label}</span>}
      </div>
    );
  }
  return (
    <div className={`${c.cover} ${className}`} style={{ height, background: `linear-gradient(135deg, ${a}, ${b})` }} aria-hidden="true">
      <svg className={c.pattern} width="100%" height="100%">
        <defs>
          <pattern id={`p${id}`} width="56" height="56" patternUnits="userSpaceOnUse" patternTransform={`rotate(${hash(seed) % 2 ? 0 : 22.5})`}>
            <path d="M28 6l6.4 15.6L50 28l-15.6 6.4L28 50l-6.4-15.6L6 28l15.6-6.4z" fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="1.2" />
            <rect x="18" y="18" width="20" height="20" transform="rotate(45 28 28)" fill="none" stroke="#fff" strokeOpacity=".1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#p${id})`} />
      </svg>
      {Icon && <span className={c.icon}><Icon size={26} /></span>}
      {label && <span className={c.label}>{label}</span>}
    </div>
  );
}
