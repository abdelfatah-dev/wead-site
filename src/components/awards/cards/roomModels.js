// تحويل بطاقات غرفة الحلقة (payload من السيرفر) لبيانات كارت
import { formatPortion } from '../../../utils/quran.js';
import { dayLabel, halaqaLabel, shortName } from './render.js';

const avgStats = (avg) => (typeof avg === 'number' ? [['متوسط التقييم', `${Math.round(avg * 10) / 10}/50`]] : []);

// أنواع الكروت لكل وضع
export function roomKind(mode, data, item) {
  const girls = Boolean(data.girls);
  if (mode === 'first') return girls ? 'first_attendees_girls' : 'first_attendees';
  if (mode === 'month') return girls ? 'month_star' : 'month_knight';
  if (mode === 'knight') return girls ? 'halaqa_star' : 'halaqa_knight';
  if (mode === 'fajr') return girls ? 'fajr_heroes_girls' : 'fajr_heroes';
  if (mode === 'report') return 'session_report';
  if (mode === 'khatm') return (item?.gender === 'female' || (!item?.gender && girls)) ? 'khatm_girls' : 'khatm';
  return null;
}

export const roomTitle = (mode, data, item) => ({
  first: data.girls ? 'أوائل الحاضرات' : 'أوائل الحاضرين',
  month: data.girls ? 'نجمة الشهر' : 'فارس الشهر',
  knight: data.title || (data.girls ? 'نجمة الحلقة' : 'فارس الحلقة'),
  fajr: data.girls ? 'نجمات الفجر' : 'أبطال الفجر',
  report: `تقرير ${halaqaLabel(data.halaqa)}`,
  khatm: item?.title || 'مبارك الختم',
}[mode]);

// photos: { [studentId]: dataUrl } — البنات من غير صور دايمًا
export function roomModel(mode, data, { photos = {}, student = null, item = null } = {}) {
  const girls = Boolean(data.girls);
  const img = (id) => (girls ? null : photos[id] || null);
  const halaqa = halaqaLabel(data.halaqa);
  if (mode === 'first') {
    return { halaqa, date: dayLabel(data.day), people: (data.students || []).slice(0, 6).map((st) => ({ name: shortName(st.name, 2), time: st.time || '', img: img(st.id) })) };
  }
  if (mode === 'month') {
    const st = student || data.students?.[0];
    return { halaqa, month: data.month || '', people: st ? [{ name: shortName(st.name, 3), img: img(st.id) }] : [], stats: avgStats(st?.average) };
  }
  if (mode === 'knight') {
    // الولاد: كارت لكل فارس بصورته؛ البنات: كارت واحد بالأسماء (لحد 3) من غير صور
    const list = girls ? (data.students || []).slice(0, 3) : [student || data.students?.[0]].filter(Boolean);
    return { halaqa, date: dayLabel(data.day), people: list.map((st) => ({ name: shortName(st.name, girls ? 2 : 3), img: img(st.id) })) };
  }
  if (mode === 'fajr') {
    return { halaqa, date: dayLabel(data.day), people: (data.heroes || []).map((name) => ({ name: shortName(name, 2) })) };
  }
  if (mode === 'report') {
    const part = (p) => (p?.surah ? [formatPortion(p), p.grade || null] : ['', null]);
    return {
      halaqa, date: dayLabel(data.day), teacher: data.teacher || '', girls,
      present: data.attendance?.present ?? 0, recorded: data.attendance?.recorded ?? 0,
      heroes: (data.fajrHeroes || []).map((n) => shortName(n, 2)),
      people: [{ name: '' }],
      rows: (data.students || []).map((row) => ({ name: shortName(row.name, 2), parts: [['الجديد', ...part(row.memorization)], ['القريبة', ...part(row.review)], ['البعيدة', ...part(row.farReview)]] })),
    };
  }
  if (mode === 'khatm') {
    const female = item?.gender === 'female' || (!item?.gender && girls);
    return { halaqa, date: dayLabel(data.day), title: item?.title || '', people: [{ name: shortName(item?.name, 3), img: female ? null : photos[item?.student] || null }] };
  }
  return { people: [] };
}

// الطلاب اللي محتاجين صور (ولاد بس)
export function roomPhotoTargets(mode, data, item) {
  if (mode === 'first' || mode === 'month' || mode === 'knight') return data.girls ? [] : (data.students || []).map((st) => [st.id, st.photoVersion]);
  if (mode === 'khatm' && item && item.gender !== 'female' && !(item.gender == null && data.girls)) return [[item.student, item.photoVersion]];
  return [];
}
