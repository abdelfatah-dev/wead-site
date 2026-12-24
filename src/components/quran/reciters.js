import { riwayahInfo, riwayahOf } from '../../utils/riwayat.js';
import { useEffect, useState } from 'react';
import { getAyahTimings, getReciters } from '../../services/educationV2Api.js';

/*
 * القراء: قائمة واحدة لكل شاشات الاستماع.
 *   const reciters = useReciters();              // null أثناء التحميل
 *   currentReciter(reciters, savedId)            // يفهم المعرّفات القديمة المحفوظة على الأجهزة
 * قارئ «موقوت» (ar.mp3quran.*): ملف واحد للسورة مع بداية ونهاية كل آية.
 */
export const DEFAULT_RECITER = { id: 'ar.mp3quran.123', name: 'مشاري العفاسي', style: 'murattal', legacy: 'ar.alafasy' };
const STYLES = { mujawwad: 'المصحف المجود', muallim: 'المصحف المعلم' };

export const MUSHAF_TYPES = [{ value: 'murattal', label: 'مرتل' }, { value: 'mujawwad', label: 'مجود' }, { value: 'muallim', label: 'معلم' }];
// تغيير نوع المصحف: نفس القارئ لو له تسجيل من هذا النوع، وإلا أول قارئ فيه
export const reciterInType = (list, type, current) => sameName(list.filter((r) => r.style === type), current);
// تغيير الرواية: نفس القارئ لو له تسجيل بها، وإلا أول قارئ فيها
export const reciterInRiwayah = (list, riwayah, current) => sameName(list.filter((r) => riwayahOf(r.id) === riwayah), current);
const sameName = (rows, current) => rows.find((r) => r.name === current?.name) || rows[0] || null;

export const isTimed = (edition) => String(edition).startsWith('ar.mp3quran.');
export const reciterLabel = (r) => [r.name, riwayahOf(r.id) !== 'hafs' && `رواية ${riwayahInfo(riwayahOf(r.id)).short}`, STYLES[r.style], r.note].filter(Boolean).join(' · ');
export const hasSurah = (r, surah) => !r?.surahs || !surah || r.surahs.includes(Number(surah));
export const currentReciter = (list, id) => {
  const plain = String(id || '').replace(/-2$/, '');
  return (list || [DEFAULT_RECITER]).find((r) => r.id === plain || r.legacy === plain) || null;
};

let catalog = null;
const loadCatalog = () => {
  catalog ??= getReciters().catch((error) => { catalog = null; throw error; });
  return catalog;
};
export function useReciters() {
  const [list, setList] = useState(null);
  useEffect(() => {
    let alive = true;
    loadCatalog().then((x) => alive && setList(x?.length ? x : [DEFAULT_RECITER]), () => alive && setList([DEFAULT_RECITER]));
    return () => { alive = false; };
  }, []);
  return list;
}

// قارئ صفحة المصحف: يحدد الرواية المعروضة. بدء تلاوة برواية أخرى (من واجب أو من المشغل) يفتح مصحفها.
// pinned: الصفحة مفتوحة على موضع محدد بترقيم حفص، فلا تنقلها تلاوة كانت شغالة قبلها.
export function useMushafEdition(initial, track, pinned = false) {
  const [edition, setEdition] = useState(initial);
  const [seen, setSeen] = useState(pinned ? track?.session : null);
  if (track && track.session !== seen) {
    setSeen(track.session);
    if (riwayahOf(track.edition) !== riwayahOf(edition)) setEdition(track.edition);
  }
  return [edition, setEdition];
}

// توقيت الآيات بالثواني: { url, ayahs: [[start, end], …] } — مرة واحدة لكل سورة وقارئ في الجلسة
const loaded = new Map();
const pending = new Map();
const keyOf = (edition, surah) => `${edition}|${surah}`;
export const cachedTimings = (edition, surah) => loaded.get(keyOf(edition, surah)) || null;
export function loadTimings(edition, surah) {
  const key = keyOf(edition, surah);
  if (loaded.has(key)) return Promise.resolve(loaded.get(key));
  if (!pending.has(key)) {
    pending.set(key, getAyahTimings(edition, surah).then((data) => {
      const value = { url: data.url, ayahs: data.ayahs.map(([start, end]) => [start / 1000, end / 1000]) };
      loaded.set(key, value);
      return value;
    }).finally(() => pending.delete(key)));
  }
  return pending.get(key);
}
