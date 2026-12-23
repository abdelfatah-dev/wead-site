import { useCallback, useEffect, useState } from 'react';
import { CircleDot, Hash, ListChecks, Star, ToggleLeft, Type } from 'lucide-react';
import { listHalaqas } from '../../../services/api.js';
import { surahName } from '../../../utils/quran.js';

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const ar = (n) => String(n ?? 0).replace(/\d/g, (d) => DIGITS[d]);
export const day = (d) => (d ? new Date(d).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export const PURPOSE = { pre_session: 'معايير قبل الحلقة', post_session: 'تقييم ذاتي بعد الحلقة', supervision: 'تقييم إشرافي', general: 'عام' };
export const FORM_STATUS = { draft: ['مسودة', 'neutral'], published: ['منشور', 'success'], archived: ['مؤرشف', 'warning'] };
export const AUDIENCE = { teacher: 'المعلمون', supervisor: 'المشرفون', halaqa: 'الحلقات', program: 'البرامج' };
export const FIELD_TYPES = {
  rating: { label: 'تقييم بالدرجات', hint: 'مقياس من ١ إلى ٥', icon: Star },
  boolean: { label: 'نعم / لا', hint: 'تحقق سريع من معيار', icon: ToggleLeft },
  choice: { label: 'اختيار واحد', hint: 'خيار واحد من قائمة', icon: CircleDot },
  checklist: { label: 'قائمة تحقق', hint: 'عدة بنود قابلة للتحديد', icon: ListChecks },
  number: { label: 'رقم', hint: 'قيمة بحد أدنى وأقصى', icon: Hash },
  text: { label: 'نص', hint: 'ملاحظة مكتوبة', icon: Type },
};

export const sectionsOf = (form, version) => form?.versions?.find((v) => v.version === (version ?? form.currentVersion))?.sections || [];
export const countFields = (sections) => sections.reduce((n, sec) => n + (sec.fields?.length || 0), 0);

// حلقات المستخدم ضمن صلاحيته (المشرف/المعلم: حلقاته فقط، الإدارة: الكل)
export function useHalaqas() {
  const [state, setState] = useState({ list: [], loading: true, error: '' });
  useEffect(() => {
    let alive = true;
    listHalaqas({ active: 'true' })
      .then((rows) => alive && setState({ list: Array.isArray(rows) ? rows : [], loading: false, error: '' }))
      .catch((e) => alive && setState({ list: [], loading: false, error: e.message || 'تعذر تحميل الحلقات' }));
    return () => { alive = false; };
  }, []);
  return state;
}

export const teacherNameFrom = (halaqas, teacherId) => halaqas.find((x) => String(x.teacher?._id || x.teacher) === String(teacherId))?.teacher?.name || '';
export const halaqaNameFrom = (halaqas, id) => halaqas.find((x) => String(x._id) === String(id))?.name || '';

// ===== إجابات النماذج =====
const filled = (field, a) => {
  if (!a) return false;
  if (a.na) return true;
  if (field.type === 'checklist') return Array.isArray(a.value) && a.value.length > 0;
  if (field.type === 'text') return typeof a.value === 'string' && a.value.trim() !== '';
  return a.value !== undefined && a.value !== '' && a.value !== null;
};
export const sorted = (list) => [...(list || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

export function validateAnswers(sections, answers) {
  const errors = {};
  for (const sec of sections) {
    for (const field of sec.fields || []) {
      const a = answers[field.key];
      if (field.required && !filled(field, a)) errors[field.key] = 'هذا الحقل مطلوب';
      else if (field.type === 'number' && a && !a.na && filled(field, a)) {
        const n = Number(a.value);
        if (!Number.isFinite(n)) errors[field.key] = 'اكتب رقمًا صحيحًا';
        else if (field.min != null && n < field.min) errors[field.key] = `أقل قيمة مسموحة ${ar(field.min)}`;
        else if (field.max != null && n > field.max) errors[field.key] = `أكبر قيمة مسموحة ${ar(field.max)}`;
      }
    }
  }
  return errors;
}

export const toPayload = (sections, answers) => sections.flatMap((sec) => (sec.fields || [])
  .filter((field) => filled(field, answers[field.key]))
  .map((field) => {
    const a = answers[field.key];
    return a.na ? { key: field.key, na: true } : { key: field.key, value: field.type === 'number' ? Number(a.value) : a.value };
  }));

export function progressOf(sections, answers) {
  const all = sections.flatMap((sec) => sec.fields || []);
  return { done: all.filter((field) => filled(field, answers[field.key])).length, total: all.length };
}


export const idOf = (x) => String(x?._id || x || '');
export const visitNames = (v, halaqas) => ({
  teacher: v.teacher?.name || teacherNameFrom(halaqas, idOf(v.teacher)) || 'معلم',
  halaqa: v.halaqa ? v.halaqa.name || halaqaNameFrom(halaqas, idOf(v.halaqa)) || 'حلقة' : '',
  supervisor: v.supervisor?.name || '',
});


// ===== القوائم المقسمة صفحات (Phase 07a) =====
// fetcher({ page, limit, ...params }) → { data, pagination }. «عرض المزيد» يضيف الصفحة التالية بدل تحميل الكل.
export function usePaged(fetcher, params = {}, { limit = 20 } = {}) {
  const key = JSON.stringify(params);
  const [state, setState] = useState({ items: [], pagination: null, loading: true, more: false, error: '' });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((x) => ({ ...x, loading: true, error: '' }));
    fetcher({ ...JSON.parse(key), page: 1, limit })
      .then((r) => alive && setState({ items: r.data, pagination: r.pagination, loading: false, more: false, error: '' }))
      .catch((e) => alive && setState({ items: [], pagination: null, loading: false, more: false, error: e.message || 'تعذر التحميل' }));
    return () => { alive = false; };
  }, [fetcher, key, limit, n]);
  const loadMore = useCallback(async () => {
    const page = (state.pagination?.page || 1) + 1;
    setState((x) => ({ ...x, more: true }));
    try {
      const r = await fetcher({ ...JSON.parse(key), page, limit });
      setState((x) => {
        const seen = new Set(x.items.map((i) => String(i._id)));
        return { ...x, items: [...x.items, ...r.data.filter((i) => !seen.has(String(i._id)))], pagination: r.pagination, more: false };
      });
    } catch (e) { setState((x) => ({ ...x, more: false, error: e.message || 'تعذر التحميل' })); }
  }, [fetcher, key, limit, state.pagination]);
  const replace = useCallback((item) => setState((x) => ({ ...x, items: x.items.map((i) => (String(i._id) === String(item._id) ? item : i)) })), []);
  const prepend = useCallback((rows) => setState((x) => ({ ...x, items: [...rows, ...x.items], pagination: x.pagination ? { ...x.pagination, total: x.pagination.total + rows.length } : x.pagination })), []);
  const hasMore = Boolean(state.pagination && state.pagination.page < state.pagination.pages);
  return { ...state, hasMore, loadMore, replace, prepend, reload: () => setN((x) => x + 1) };
}

// ===== واجبات الاستماع =====
export const LISTEN_STATE = {
  not_started: ['لم يبدأ', 'neutral'], in_progress: ['قيد الاستماع', 'info'], overdue: ['متأخر', 'danger'],
  completed: ['مكتمل', 'success'], cancelled: ['ملغى', 'neutral'],
};

// تشغيل الواجب في المشغل العام: يبدأ من الآية المستأنفة، والتكرارات المتبقية فقط
export function playAssignment(player, item) {
  const round = (item.completedRepeats || 0) + 1;
  const resume = item.currentAyah && item.currentAyah >= item.fromAyah && item.currentAyah <= item.toAyah ? item.currentAyah : item.fromAyah;
  return player?.play({
    edition: item.reciter, reciterName: item.reciterName, surah: item.surah, ayah: resume, fromAyah: item.fromAyah, toAyah: item.toAyah,
    repeats: Math.max(1, item.repeats - (item.completedRepeats || 0)),
    assignment: { id: item._id, round, title: `سورة ${surahName(item.surah)}` },
  });
}
