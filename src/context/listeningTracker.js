// التحقق من استماع واجب (Phase 07a) — منطق نقي بدون واجهة أو شبكة.
// الدورة تُحتسب فقط إذا انتهت كل آيات المقطع بالترتيب بدون تخطٍّ للأمام.
// - إعادة آية سابقة أو الرجوع للخلف مسموح، وتغيير السرعة مسموح.
// - القفز للأمام (السحب على الشريط أو «التالي») يُبطل الدورة الحالية فقط، ويبدأ احتساب جديد من الدورة التالية.
// هذا تحقق داخل المتصفح وليس دليلًا قاطعًا على الانتباه؛ الخادم يضيف حدًا أدنى للزمن ويمنع الاحتساب المكرر.

export function startRound(assignment, round, fromAyah = assignment.fromAyah) {
  return { id: assignment.id, from: assignment.fromAyah, to: assignment.toAyah, round, expected: fromAyah, tainted: false, started: false };
}

// انتهت الآية ayah تشغيلًا طبيعيًا → { state, roundDone }
export function ayahEnded(state, ayah) {
  if (!state) return { state, roundDone: false };
  if (ayah > state.expected) return { state: { ...state, tainted: true }, roundDone: false };
  const expected = ayah === state.expected ? ayah + 1 : state.expected;
  const next = { ...state, expected };
  return { state: next, roundDone: ayah === state.to && expected > state.to && !state.tainted };
}

// الانتقال اليدوي إلى آية: الأمام يبطل الدورة، الخلف لا يضر
export function jumpedTo(state, ayah) {
  if (!state) return state;
  return ayah > state.expected ? { ...state, tainted: true } : state;
}

// السحب داخل الآية الحالية للأمام (موضع أكبر من الموضع المستمع إليه بأكثر من ثانيتين) يبطل الدورة
export function seekedWithin(state, ayah, from, to) {
  if (!state || ayah !== state.expected) return state;
  return to - from > 2 ? { ...state, tainted: true } : state;
}
